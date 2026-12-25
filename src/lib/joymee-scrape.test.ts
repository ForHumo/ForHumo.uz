import { describe, it, expect } from "vitest";
import {
    propTypeLabel,
    floorLabel,
    sellerName,
    listingUrl,
    joymeeToRow,
    toCsv,
    JOYMEE_CSV_HEADER,
    type JoymeeDetail,
} from "./joymee-scrape";
import { parseCsv } from "./realtor-bot";

const SAMPLE: JoymeeDetail = {
    id: 654908,
    deal_type: 3,
    property_type: 1,
    category: 8,
    description: "Yaxshi kvartira, metro yaqin",
    address_line: "город Ташкент, Яккасарайский район",
    phone_number: "+998977053305",
    location: { latitude: 41.277270324754554, longitude: 69.25985388266145 },
    district: { id: 3, name: "Яккасарайский район" },
    region: { id: 59, name: "город Ташкент" },
    pricing: { currency: 2, price: "120000.00", currency_display: "y.e" },
    seller: { first_name: "Тимур", last_name: "TOPDOM", username: "topdom", agency: null },
    detail: { area_m2: "66.00", repair: 4, room_quantity: 2, floor_number: 10, floors_count: 16 },
    ads_at: "2026-12-11T14:19:38.514776+05:00",
    media: [
        { file: { url: "https://cdn.joymeemedia.uz/a/1.jpg" } },
        { file: { url: "https://cdn.joymeemedia.uz/a/2.jpg" } },
    ],
};

describe("propTypeLabel", () => {
    it("maps joymee property_type ids to our labels", () => {
        expect(propTypeLabel(1)).toBe("kvartira");
        expect(propTypeLabel(2)).toBe("uy");
        expect(propTypeLabel(4)).toBe("tijorat");
    });
    it("returns empty string for unknown/null", () => {
        expect(propTypeLabel(null)).toBe("");
        expect(propTypeLabel(999)).toBe("");
    });
});

describe("floorLabel", () => {
    it("formats floor/total as '10/16'", () => {
        expect(floorLabel(10, 16)).toBe("10/16");
    });
    it("uses just the floor when total missing", () => {
        expect(floorLabel(10, null)).toBe("10");
    });
    it("is empty when no floor", () => {
        expect(floorLabel(null, null)).toBe("");
        expect(floorLabel(null, 16)).toBe("");
    });
});

describe("sellerName", () => {
    it("joins first and last name", () => {
        expect(sellerName({ first_name: "Тимур", last_name: "TOPDOM" })).toBe("Тимур TOPDOM");
    });
    it("falls back to username", () => {
        expect(sellerName({ username: "topdom" })).toBe("topdom");
    });
    it("is empty when nothing", () => {
        expect(sellerName(null)).toBe("");
        expect(sellerName({})).toBe("");
    });
});

describe("listingUrl", () => {
    it("builds the joymee announcement url", () => {
        expect(listingUrl(654908)).toBe("https://joymee.uz/announcements/654908");
    });
});

describe("joymeeToRow", () => {
    const row = joymeeToRow(SAMPLE);
    it("maps structured fields", () => {
        expect(row.link).toBe("https://joymee.uz/announcements/654908");
        expect(row.mulk_turi).toBe("kvartira");
        expect(row.narx).toBe("120000.00");
        expect(row.valyuta).toBe("y.e");
        expect(row.xonalar).toBe("2");
        expect(row.maydon_m2).toBe("66.00");
        expect(row.qavat).toBe("10/16");
        expect(row.tuman).toBe("Яккасарайский район");
        expect(row.manzil_matn).toBe("город Ташкент, Яккасарайский район");
        expect(row.lat).toBe("41.277270324754554");
        expect(row.lng).toBe("69.25985388266145");
        expect(row.tavsif).toBe("Yaxshi kvartira, metro yaqin");
        expect(row.sotuvchi_ismi).toBe("Тимур TOPDOM");
        expect(row.telefon).toBe("+998977053305");
    });
    it("joins photo urls with spaces", () => {
        expect(row.rasmlar).toBe("https://cdn.joymeemedia.uz/a/1.jpg https://cdn.joymeemedia.uz/a/2.jpg");
    });
    it("leaves missing fields as empty strings (never undefined)", () => {
        const bare = joymeeToRow({ id: 1 });
        for (const key of JOYMEE_CSV_HEADER) expect(typeof bare[key]).toBe("string");
        expect(bare.lat).toBe("");
        expect(bare.narx).toBe("");
    });
});

describe("toCsv + parseCsv round-trip (ingest compatibility)", () => {
    const csv = toCsv([joymeeToRow(SAMPLE)]);

    it("header hits the native sale path (has mulk_turi + narx, no title/address)", () => {
        const header = JOYMEE_CSV_HEADER.map((h) => h.toLowerCase());
        expect(header).toContain("mulk_turi");
        expect(header).toContain("narx");
        expect(header).not.toContain("title");
        expect(header).not.toContain("address");
    });

    it("round-trips through parseCsv with values intact", () => {
        const rows = parseCsv(csv);
        expect(rows.length).toBe(2); // header + 1 data row
        const h: Record<string, number> = {};
        rows[0].forEach((name, i) => { h[name.trim().toLowerCase()] = i; });
        const get = (r: string[], key: string) => (h[key] != null ? (r[h[key]] ?? "").trim() : "");
        const r = rows[1];
        expect(get(r, "lat")).toBe("41.277270324754554");
        expect(get(r, "lng")).toBe("69.25985388266145");
        expect(get(r, "xonalar")).toBe("2");
        expect(get(r, "qavat")).toBe("10/16");
        expect(get(r, "tuman")).toBe("Яккасарайский район");
    });

    it("escapes fields containing commas, quotes, and newlines", () => {
        const tricky = joymeeToRow({
            ...SAMPLE,
            description: 'Tavsif, "qo\'shtirnoq" bilan\nva yangi qator',
        });
        const rows = parseCsv(toCsv([tricky]));
        const h: Record<string, number> = {};
        rows[0].forEach((name, i) => { h[name.trim().toLowerCase()] = i; });
        const desc = rows[1][h["tavsif"]];
        expect(desc).toBe('Tavsif, "qo\'shtirnoq" bilan\nva yangi qator');
    });
});

describe("e'lon sanasi", () => {
    it("carries ads_at into the CSV so an import keeps the publish date", () => {
        expect(joymeeToRow(SAMPLE).sana).toBe("2026-12-11T14:19:38.514776+05:00");
        expect(JOYMEE_CSV_HEADER).toContain("sana");
        expect(joymeeToRow({ ...SAMPLE, ads_at: null }).sana).toBe("");
    });
});
