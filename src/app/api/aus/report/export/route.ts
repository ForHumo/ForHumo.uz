// AUS Realtor — hisobotni CSV qilib yuklash (Excel ochadi). HAMMAGA ochiq (requireAusAuth).
import { NextResponse } from "next/server";
import { tashkentDay } from "@/lib/aus-date";
import { requireAusAuth } from "@/lib/aus-session";
import { loadReport } from "@/lib/aus-report-data";
import { toCsv } from "@/lib/aus-report-export";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
    const auth = await requireAusAuth();
    if (auth instanceof NextResponse) return auth;

    const { range, rows } = await loadReport(new URL(req.url).searchParams.get("period") ?? "month");
    const csv = toCsv(
        rows.map((r) => ({
            displayName: r.displayName,
            username: r.username,
            role: r.role,
            sends: r.sends,
            calls: r.callsCount,
            salesCount: r.salesCount,
            commissionUzs: Math.round(r.commission.uzs),
            commissionUsd: Math.round(r.commission.usd * 100) / 100,
            bonusUzs: r.bonusUzs,
        })),
        ";", // ru/uz Windows'da Excel ajratkichi nuqtali vergul — vergul bo'lsa hammasi bitta ustunga tushadi
    );
    // Excel UTF-8'ni BOM orqali taniydi. range.key tekshirilgan qiymat — fayl nomiga xavfsiz.
    return new NextResponse("\ufeff" + csv, {
        headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="aus-hisobot-${range.key}-${tashkentDay()}.csv"`,
            "Cache-Control": "no-store",
        },
    });
}
