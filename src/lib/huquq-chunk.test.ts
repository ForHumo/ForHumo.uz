import { describe, it, expect } from "vitest";
import { splitArticles } from "./huquq-chunk";

const doc = { code: "MK", title: "Mehnat kodeksi", edition: "2022-10-28", url: "https://lex.uz/docs/0" };
const text = "1-modda. Maqsad\nBirinchi matn.\n2-modda. Tushunchalar\nIkkinchi matn.\nDavomi.\n125-modda. Ish haqi\nUchinchi.";

describe("splitArticles", () => {
  it("har bir moddani alohida bo'lakka ajratadi", () => {
    const r = splitArticles(text, doc);
    expect(r.map(c => c.article)).toEqual(["1", "2", "125"]);
    expect(r[1].text).toBe("2-modda. Tushunchalar\nIkkinchi matn.\nDavomi.");
    expect(r[2].id).toBe("MK-125");
    expect(r[0].docTitle).toBe("Mehnat kodeksi");
  });
  it("3500 belgidan uzun moddani qismlarga bo'ladi, raqamni saqlab", () => {
    const long = "7-modda. Uzun\n" + "a".repeat(8000);
    const r = splitArticles(long, doc);
    expect(r.length).toBe(3);
    expect(r.every(c => c.article === "7")).toBe(true);
    expect(r.map(c => c.id)).toEqual(["MK-7", "MK-7.2", "MK-7.3"]);
  });
  it("modda topilmasa bo'sh ro'yxat", () => {
    expect(splitArticles("Kirish so'zi", doc)).toEqual([]);
  });
});
