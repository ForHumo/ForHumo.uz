import { describe, it, expect } from "vitest";
import { parseAskBody } from "./huquq-validate";

describe("parseAskBody", () => {
  it("oxirgi 10 xabarni oladi va har birini 4000 belgida kesadi", () => {
    const msgs = Array.from({ length: 14 }, (_, i) => ({ role: i % 2 ? "model" : "user", text: "x".repeat(5000) }));
    msgs[13].role = "user";
    const r = parseAskBody({ messages: msgs });
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.messages).toHaveLength(10); expect(r.messages[0].text.length).toBe(4000); }
  });
  it("oxirgi xabar foydalanuvchiniki bo'lmasa yoki bo'sh bo'lsa rad etadi", () => {
    expect(parseAskBody({ messages: [{ role: "model", text: "a" }] }).ok).toBe(false);
    expect(parseAskBody({ messages: [{ role: "user", text: "   " }] }).ok).toBe(false);
    expect(parseAskBody({}).ok).toBe(false);
    expect(parseAskBody(null).ok).toBe(false);
  });
  it("boshidagi model xabarlarini tashlaydi (Gemini suhbati user bilan boshlanishi kerak)", () => {
    const r = parseAskBody({ messages: [{ role: "model", text: "salom" }, { role: "user", text: "savol" }] });
    expect(r.ok && r.messages.map(m => m.role)).toEqual(["user"]);
  });
});

describe("parseAskBody bo'sh xabarlar", () => {
  it("bo'sh matnli oraliq xabarlarni tashlaydi (Gemini bo'sh qismni rad etadi)", () => {
    const r = parseAskBody({ messages: [{ role: "user", text: "a" }, { role: "model", text: "" }, { role: "user", text: "b" }] });
    expect(r.ok && r.messages.map(m => m.text)).toEqual(["a", "b"]);
  });
});
