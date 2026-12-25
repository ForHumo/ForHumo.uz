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

function csvCell(v: string | number): string {
  // Matn = + - @ bilan boshlansa Excel uni formula deb bajaradi — oldiga ' qo'yiladi.
  const s = typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: ReportCsvRow[]): string {
  return [
    HEADER,
    ...rows.map((r) => [r.displayName, r.username, r.role, r.sends, r.calls, r.salesCount, r.commissionUzs, r.commissionUsd, r.bonusUzs]),
  ]
    .map((cells) => cells.map(csvCell).join(","))
    .join("\r\n");
}
