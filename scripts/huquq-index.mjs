// Huquqim — HuquqLawChunk.embedding uchun HNSW indeks (idempotent).
// Ishga tushirish: DATABASE_URL="..." node scripts/huquq-index.mjs
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
try {
    await prisma.$executeRawUnsafe(
        `CREATE INDEX IF NOT EXISTS huquq_law_chunk_embedding_hnsw ON "HuquqLawChunk" USING hnsw (embedding vector_cosine_ops)`,
    );
    console.log("HuquqLawChunk HNSW indeksi tayyor");
} catch (e) {
    console.error("XATO:", e.message);
    process.exitCode = 1;
} finally {
    await prisma.$disconnect();
}
