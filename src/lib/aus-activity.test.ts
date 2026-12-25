import { describe, test, expect, vi, beforeEach } from "vitest";

const { create } = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { ausActivity: { create } } }));

import { aggregateActivity, activityByDay, logActivity, type ActivityRow } from "./aus-activity";

const d = (s: string) => new Date(s);

describe("aggregateActivity", () => {
  test("ishchi bo'yicha sends/calls/oxirgi vaqt", () => {
    const rows: ActivityRow[] = [
      { ausUserId: "a", type: "SEND", createdAt: d("2026-12-01T10:00:00Z") },
      { ausUserId: "a", type: "SEND", createdAt: d("2026-12-03T10:00:00Z") },
      { ausUserId: "b", type: "SEND", createdAt: d("2026-12-02T10:00:00Z") },
    ];
    const out = aggregateActivity(rows);
    expect(out.a).toEqual({ sends: 2, calls: 0, lastAt: d("2026-12-03T10:00:00Z") });
    expect(out.b).toEqual({ sends: 1, calls: 0, lastAt: d("2026-12-02T10:00:00Z") });
  });
  test("bo'sh ro'yxat → bo'sh obyekt", () => {
    expect(aggregateActivity([])).toEqual({});
  });
});

describe("activityByDay", () => {
  test("oraliqdagi har kun chiqadi, bo'sh kun 0", () => {
    const rows: ActivityRow[] = [
      { ausUserId: "a", type: "SEND", createdAt: d("2026-12-01T09:00:00Z") },
      { ausUserId: "a", type: "SEND", createdAt: d("2026-12-01T18:00:00Z") },
    ];
    const out = activityByDay(rows, d("2026-12-01T00:00:00Z"), d("2026-12-03T00:00:00Z"));
    expect(out).toEqual([
      { day: "2026-12-01", count: 2 },
      { day: "2026-12-02", count: 0 },
      { day: "2026-12-03", count: 0 },
    ]);
  });
  test("tungi amal Toshkent kuniga yoziladi (UTC+5)", () => {
    const out = activityByDay([{ ausUserId: "a", type: "SEND", createdAt: d("2026-12-01T21:00:00Z") }], d("2026-12-01T00:00:00Z"), d("2026-12-02T00:00:00Z"));
    expect(out.map((x) => x.count)).toEqual([0, 1]);
  });
});

describe("logActivity", () => {
  beforeEach(() => { create.mockReset(); }); // qavssiz: vitest qaytgan mockni teardown deb chaqiradi

  test("DB xatosi tashqariga chiqmaydi (yuborish javobini buzmaydi)", async () => {
    create.mockRejectedValue(new Error("db down"));
    await expect(logActivity({ ausUserId: "a", type: "SEND" })).resolves.toBeUndefined();
    expect(create).toHaveBeenCalledTimes(1);
  });
  test("amal egasi, uy va nima yuborilgani yoziladi", async () => {
    create.mockResolvedValue({});
    await logActivity({ ausUserId: "a", type: "SEND", listingId: "l1", buyerId: "b1", recipientKind: "BUYER", recipientRef: "b1", meta: { photos: true } });
    expect(create.mock.calls[0][0].data).toMatchObject({ ausUserId: "a", type: "SEND", listingId: "l1", buyerId: "b1", meta: { photos: true } });
  });
});
