// Huquqim — qonun bo'laklari bo'yicha semantik qidiruv (pgvector cosine).
import { prisma } from "@/lib/prisma";
import { aiEmbed } from "@/lib/ai";
import type { LawChunk } from "@/lib/huquq-chunk";

export async function searchLaw(query: string, k = 8): Promise<LawChunk[]> {
  const vec = await aiEmbed(query);
  if (!vec) return [];
  return prisma.$queryRawUnsafe<LawChunk[]>(
    `SELECT id, "docCode", "docTitle", article, edition, url, text
     FROM "HuquqLawChunk" WHERE embedding IS NOT NULL
     ORDER BY embedding <=> $1::vector LIMIT $2`,
    `[${vec.join(",")}]`,
    k,
  );
}
