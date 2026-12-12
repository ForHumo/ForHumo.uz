import { expect, test } from "vitest";
import { MEMBER_COMMANDS, OWNER_COMMANDS, OWNER_ID, commandsFor, isOwner, parseAccessCommand } from "./access";

test("owner is 8090445018 only", () => {
    expect(OWNER_ID).toBe("8090445018");
    expect(isOwner(8090445018)).toBe(true);
    expect(isOwner(1817061199)).toBe(false);
});

test("parses /qosh with id and optional name", () => {
    expect(parseAccessCommand("/qosh 1817061199 Jaloliddin")).toEqual({ op: "add", id: "1817061199", name: "Jaloliddin" });
    expect(parseAccessCommand("/qosh@zaylerbot 123456")).toEqual({ op: "add", id: "123456", name: null });
});

test("parses /ochir and /ruxsat", () => {
    expect(parseAccessCommand("/ochir 123456")).toEqual({ op: "del", id: "123456", name: null });
    expect(parseAccessCommand("/ruxsat")).toEqual({ op: "list", id: null, name: null });
});

test("access command without a valid id is flagged bad", () => {
    expect(parseAccessCommand("/qosh")).toEqual({ op: "bad", id: null, name: null });
    expect(parseAccessCommand("/qosh @Jaloliddin")).toEqual({ op: "bad", id: null, name: null });
    expect(parseAccessCommand("/ochir 12")).toEqual({ op: "bad", id: null, name: null });
});

test("other commands are not access commands", () => {
    expect(parseAccessCommand("/yangi")).toBeNull();
    expect(parseAccessCommand("qosh 123456")).toBeNull();
});

test("owner menu adds the access commands; members do not get them", () => {
    const names = (c: { command: string }[]) => c.map((x) => x.command);
    expect(names(commandsFor(true))).toEqual(names(OWNER_COMMANDS));
    expect(names(commandsFor(false))).toEqual(names(MEMBER_COMMANDS));
    expect(names(OWNER_COMMANDS)).toEqual(expect.arrayContaining(["qosh", "ochir", "ruxsat", "yangi"]));
    expect(names(MEMBER_COMMANDS)).not.toContain("qosh");
});
