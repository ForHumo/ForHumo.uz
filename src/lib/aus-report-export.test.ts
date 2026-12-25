import { describe, test, expect } from "vitest";
import { toCsv, type ReportCsvRow } from "./aus-report-export";

const row: ReportCsvRow = { displayName: "Ali, V.", username: "ali", role: "dealer", sends: 5, calls: 0, salesCount: 2, commissionUzs: 0, commissionUsd: 300, bonusUzs: 1000000 };

describe("toCsv", () => {
  test("sarlavha + qator, vergulli matn qo'shtirnoqlanadi", () => {
    const lines = toCsv([row]).split("\r\n");
    expect(lines[0]).toBe("Ism,Login,Rol,Yuborishlar,Qo'ng'iroqlar,Sotuvlar,Komissiya (so'm),Komissiya ($),Bonus (so'm)");
    expect(lines[1]).toBe('"Ali, V.",ali,dealer,5,0,2,0,300,1000000');
  });
  test("bo'sh ro'yxat → faqat sarlavha", () => {
    expect(toCsv([]).split("\r\n").length).toBe(1);
  });
  test("nuqtali vergul rejimi (ru/uz Excel): kasr vergul bilan, ichidagi ; qo'shtirnoqda", () => {
    const line = toCsv([{ ...row, displayName: "Ali; V.", commissionUsd: 12.5 }], ";").split("\r\n")[1];
    expect(line).toBe('"Ali; V.";ali;dealer;5;0;2;0;12,5;1000000');
  });
  test("ichki qo'shtirnoq ikkilanadi", () => {
    expect(toCsv([{ ...row, displayName: 'Ali "Aka"' }])).toContain('"Ali ""Aka"""');
  });
  test("formula bilan boshlangan ism Excel'da formula bo'lib ishlamaydi", () => {
    expect(toCsv([{ ...row, displayName: "=HYPERLINK(1)" }]).split("\r\n")[1]).toMatch(/^'=HYPERLINK/);
    expect(toCsv([{ ...row, displayName: "@ali" }]).split("\r\n")[1]).toMatch(/^'@ali/);
  });
});
