// AUS Realtor — hisobot CSV eksporti (sof, RFC 4180). BOM'ni route qo'shadi.
export interface ReportCsvRow {
  displayName: string;
  username: string;
  role: string;
  sends: number;
  calls: number;
  salesCount: number;
  commissionUzs: number;
  commissionUsd: number;
  bonusUzs: number;
}

const HEADER = ["Ism", "Login", "Rol", "Yuborishlar", "Qo'ng'iroqlar", "Sotuvlar", "Komissiya (so'm)", "Komissiya ($)", "Bonus (so'm)"];

type Delimiter = "," | ";";

export function csvCell(v: string | number, sep: Delimiter): string {
  // Matn = + - @ bilan boshlansa Excel uni formula deb bajaradi — oldiga ' qo'yiladi.
  const safe = typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
  // ";" ajratkichli Excel (ru/uz) kasrni vergul bilan kutadi — "12.5" ni sana deb o'qib yuboradi.
  const s = typeof v === "number" && sep === ";" ? safe.replace(".", ",") : safe;
  return s.includes(sep) || /["\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** sep: standart "," ; ru/uz sozlamali Excel uchun ";". */
export function toCsv(rows: ReportCsvRow[], sep: Delimiter = ","): string {
  return [
    HEADER,
    ...rows.map((r) => [r.displayName, r.username, r.role, r.sends, r.calls, r.salesCount, r.commissionUzs, r.commissionUsd, r.bonusUzs]),
  ]
    .map((cells) => cells.map((c) => csvCell(c, sep)).join(sep))
    .join("\r\n");
}
