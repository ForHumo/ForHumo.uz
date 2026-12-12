import { expect, test } from "vitest";
import { batchKb, cardKb, code, isPrivateChat, memberListText, menuKb, parseAction, publicReply } from "./ui";

const datas = (kb: { inline_keyboard: { callback_data: string }[][] }) => kb.inline_keyboard.flat().map((b) => b.callback_data);

test("code wraps ids as HTML monospace and escapes", () => {
    expect(code("1817061199")).toBe("<code>1817061199</code>");
    expect(code("a<b")).toBe("<code>a&lt;b</code>");
});

test("owner menu has members button; member menu does not", () => {
    expect(datas(menuKb(true).reply_markup)).toEqual(["a:yangi", "a:shablon", "a:xato", "u:list"]);
    expect(datas(menuKb(false).reply_markup)).toEqual(["a:yangi", "a:shablon", "a:xato"]);
});

test("batch keyboard: next, finish, cancel", () => {
    expect(datas(batchKb().reply_markup)).toEqual(["a:keyingi", "a:tugadi", "a:bekor"]);
});

test("card keyboard carries item id", () => {
    expect(datas(cardKb("abc").reply_markup)).toEqual(["ok:abc", "ed:abc"]);
});

test("member list shows ids in monospace with a remove button each", () => {
    const r = memberListText([{ tgId: "1817061199", name: "Jaloliddin" }]);
    expect(r.text).toContain("<code>8090445018</code>");
    expect(r.text).toContain("<code>1817061199</code>");
    expect(datas(r.extra.reply_markup)).toEqual(["u:rm:1817061199"]);
});

test("empty member list says so and has no buttons", () => {
    const r = memberListText([]);
    expect(r.text).toContain("Boshqa a'zo yo'q");
    expect(r.extra.reply_markup.inline_keyboard).toEqual([]);
});

test("public reply shows the stranger's own id to copy", () => {
    expect(publicReply(555666777)).toContain("<code>555666777</code>");
});

test("parseAction splits callback data; rejects unknown", () => {
    expect(parseAction("a:yangi")).toEqual({ kind: "a", arg: "yangi", arg2: undefined });
    expect(parseAction("u:rm:1817061199")).toEqual({ kind: "u", arg: "rm", arg2: "1817061199" });
    expect(parseAction("a:evil")).toBeNull();
    expect(parseAction("u:rm:abc")).toBeNull();
    expect(parseAction("")).toBeNull();
});

test("only private chats are served", () => {
    expect(isPrivateChat({ id: 1, type: "private" })).toBe(true);
    expect(isPrivateChat({ id: -100, type: "supergroup" })).toBe(false);
    expect(isPrivateChat({ id: -5, type: "group" })).toBe(false);
    expect(isPrivateChat({ id: 1 })).toBe(false);
});
