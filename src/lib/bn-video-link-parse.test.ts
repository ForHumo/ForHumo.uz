import { describe, it, expect } from "vitest";
import { formatTime, isPreviewBot, parseCode, parseTime, parseVideoMessage, parseYouTubeUrl, youtubeTarget } from "./bn-video-link-parse";

const ID = "dQw4w9WgXcQ";

describe("parseYouTubeUrl", () => {
    it("barcha YouTube ko'rinishlarini taniydi", () => {
        for (const u of [`https://youtu.be/${ID}?si=abc`, `https://www.youtube.com/watch?v=${ID}`, `https://m.youtube.com/watch?app=x&v=${ID}`, `https://youtube.com/shorts/${ID}`, `https://youtube.com/live/${ID}`])
            expect(parseYouTubeUrl(u)?.videoId).toBe(ID);
    });
    it("?t= vaqtini o'qiydi", () => {
        expect(parseYouTubeUrl(`https://youtu.be/${ID}?t=754`)?.seconds).toBe(754);
        expect(parseYouTubeUrl(`https://youtu.be/${ID}?t=12m34s`)?.seconds).toBe(754);
    });
    it("begona yoki buzuq havolani rad etadi", () => {
        for (const u of [`https://youtube.com.evil.uz/watch?v=${ID}`, `https://evil.uz/?u=youtu.be/${ID}`, "https://youtu.be/qisqa", "javascript:alert(1)", "salom"])
            expect(parseYouTubeUrl(u)).toBeNull();
    });
});

describe("vaqt", () => {
    it("o'qiydi va yozadi", () => {
        expect(parseTime("12:34")).toBe(754);
        expect(parseTime("1:02:03")).toBe(3723);
        expect(parseTime("12:75")).toBeNull();
        expect(formatTime(754)).toBe("12:34");
        expect(formatTime(3723)).toBe("1:02:03");
    });
});

describe("parseVideoMessage", () => {
    it("bo'limlar ro'yxati", () => {
        const r = parseVideoMessage(`https://youtu.be/${ID}\n00:00 Kirish\n12:34 - GM injektor\n1:02:03 Narxlar`);
        expect(r?.moments).toEqual([{ seconds: 0, title: "Kirish" }, { seconds: 754, title: "GM injektor" }, { seconds: 3723, title: "Narxlar" }]);
    });
    it("bitta qatorda", () => {
        expect(parseVideoMessage(`https://youtu.be/${ID} 12:34 Injektor`)?.moments).toEqual([{ seconds: 754, title: "Injektor" }]);
    });
    it("vaqtsiz havola", () => {
        expect(parseVideoMessage(`https://youtu.be/${ID}?t=90 Termostat`)?.moments).toEqual([{ seconds: 90, title: "Termostat" }]);
    });
    it("Instagram havolasi yoki oddiy matn — null", () => {
        expect(parseVideoMessage("https://instagram.com/reel/abc")).toBeNull();
        expect(parseVideoMessage("narxni 230 ming qil")).toBeNull();
    });
});

describe("boshqa", () => {
    it("kod", () => {
        expect(parseCode("12")).toBe(12);
        for (const s of ["0", "012", "1234567", "1a", ""]) expect(parseCode(s)).toBeNull();
    });
    it("manzil va botlar", () => {
        expect(youtubeTarget(ID, 754)).toBe(`https://www.youtube.com/watch?v=${ID}&t=754s`);
        expect(isPreviewBot("TelegramBot (like TwitterBot)")).toBe(true);
        expect(isPreviewBot("Mozilla/5.0 (iPhone) Instagram 400.0")).toBe(false);
    });
});
