// AUS Realtor — foydalanuvchi yaratish (birinchi admin seed shu bilan).
// Ishga tushirish:
//   npx tsx scripts/aus-create-user.mts <username> <humoId> <role> [parol] [telegramId]
//   parol berilmasa — avtomatik yaratiladi va .aus-admin-credentials.txt (git-ignored) ga yoziladi.
//   role: manager | dealer | admin
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

// .env.local'dan DATABASE_URL va boshqalarni yuklash (Prisma .env'ni o'qiydi, loyiha .env.local ishlatadi)
if (existsSync(".env.local")) {
    for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
        const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
        if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
    }
}

const { PrismaClient } = await import("@prisma/client");
const { hashPassword, normalizeUsername } = await import("../src/lib/aus-auth");

const argv = process.argv.slice(2);
const [rawUser, humoId, roleArg, passArg, telegramId] = argv;
if (!rawUser || !humoId || !roleArg) {
    console.error("Foydalanish: npx tsx scripts/aus-create-user.mts <username> <humoId> <role> [parol] [telegramId]");
    process.exit(1);
}
const username = normalizeUsername(rawUser);
if (!username) { console.error(`Yaroqsiz username: ${rawUser}`); process.exit(1); }
const role = roleArg.toLowerCase();
if (!["manager", "dealer", "admin"].includes(role)) { console.error(`Yaroqsiz role: ${roleArg} (manager|dealer|admin)`); process.exit(1); }

const generated = !passArg;
const password = passArg || randomBytes(12).toString("base64url"); // ~16 belgi
const passwordHash = hashPassword(password);

const prisma = new PrismaClient();
try {
    const existing = await prisma.ausUser.findUnique({ where: { username } });
    const user = await prisma.ausUser.upsert({
        where: { username },
        update: { passwordHash, role, humoId, telegramId: telegramId || null, active: true },
        create: { username, passwordHash, role, humoId, telegramId: telegramId || null, active: true, createdBy: "seed" },
    });
    console.log(`${existing ? "Yangilandi" : "Yaratildi"}: @${user.username} (role=${user.role}, humoId=${user.humoId})`);

    if (generated) {
        const file = ".aus-admin-credentials.txt";
        const body = [
            "AUS Realtor — foydalanuvchi maxfiy ma'lumotlari (git'ga KIRMAYDI)",
            "",
            `username:  ${user.username}`,
            `parol:     ${password}`,
            `humoId:    ${user.humoId}`,
            `role:      ${user.role}`,
            `yaratilgan: ${new Date().toISOString()}`,
            "",
            "Kirish: https://forhumo.uz/uz/aus/login",
            "  1-qulf: shu username + parol",
            `  2-qulf: Google bilan kirib, Humo ID ${user.humoId} bo'lishi shart`,
        ].join("\n");
        writeFileSync(file, body, "utf8");
        console.log(`Parol avtomatik yaratildi — ${file} ga yozildi (stdout'ga chiqarilmadi).`);
    }
} finally {
    await prisma.$disconnect();
}
