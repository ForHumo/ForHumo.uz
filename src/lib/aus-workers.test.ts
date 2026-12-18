import { describe, test, expect } from "vitest";
import { buildWorkerCard } from "./aus-workers";

describe("buildWorkerCard", () => {
  test("to'liq profil", () => {
    expect(
      buildWorkerCard(
        { id: "u1", username: "aziz", role: "dealer", humoId: "UZ1234567" },
        { name: "Aziz Valiyev", firstName: null, lastName: null, username: "aziz", image: "/a.jpg" },
      ),
    ).toEqual({
      uid: "u1",
      username: "aziz",
      displayName: "Aziz Valiyev",
      image: "/a.jpg",
      humoId: "UZ1234567",
      role: "dealer",
    });
  });

  test("profil null → @username fallback", () => {
    expect(
      buildWorkerCard({ id: "u1", username: "aziz", role: "dealer", humoId: "UZ1234567" }, null),
    ).toMatchObject({ displayName: "@aziz", image: null });
  });

  test("ism yo'q, first+last bor", () => {
    expect(
      buildWorkerCard(
        { id: "u1", username: "aziz", role: "dealer", humoId: "UZ1234567" },
        { name: null, firstName: "Aziz", lastName: "Valiyev", username: "aziz", image: null },
      ).displayName,
    ).toBe("Aziz Valiyev");
  });
});
