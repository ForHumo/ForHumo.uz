// Huquqim — tekshirilgan murojaat qabul qiluvchilar katalogi (ochiq, shaxsiy ma'lumot yo'q).
import { NextResponse } from "next/server";
import { publicCatalog } from "@/lib/huquq-catalog";

export function GET() {
  return NextResponse.json(publicCatalog(), { headers: { "Cache-Control": "public, max-age=3600" } });
}
