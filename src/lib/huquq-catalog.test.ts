import { describe, it, expect } from "vitest";
import { CATALOG, publicCatalog } from "./huquq-catalog";

describe("publicCatalog", () => {
  it("faqat tekshirilgan yozuvlar chiqadi, source maydoni yashirin", () => {
    const pub = publicCatalog();
    expect(pub.organs.length).toBe(CATALOG.filter(o => o.verifiedAt).length);
    for (const o of pub.organs) {
      expect(o.verifiedAt).not.toBe("");
      expect("source" in o).toBe(false);
    }
    expect(pub.organs.map(o => o.id)).toEqual(expect.arrayContaining(["pm", "my"]));
  });
  it("my.gov.uz MyGov ilovasida ochiladi (Play Store'da tasdiqlangan paket)", () => {
    expect(CATALOG.find(o => o.id === "my")?.androidPackage).toBe("uz.uzinfocom.mygov");
  });
  it("id'lar takrorlanmaydi", () => {
    const ids = CATALOG.map(o => o.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("tekshirilmagan yozuvlarda aloqa manzili yo'q (o'ylab topilmaydi)", () => {
    for (const o of CATALOG.filter(o => !o.verifiedAt)) {
      expect(o.email ?? o.telegram ?? o.url).toBeUndefined();
    }
  });
});
