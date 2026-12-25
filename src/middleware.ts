import { NextResponse, type NextRequest } from 'next/server';
import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

const intlMiddleware = createMiddleware(routing);

// Muqobil domainlar — Host header ga qarab yashirin path prefix qo'shamiz.
// URL foydalanuvchi ko'zida o'zgarmaydi (rewrite, redirect emas).
// Bir kodbaza + bir Vercel deploy'dan bir necha brend domain xizmat qiladi.
const DOMAIN_PREFIXES: Record<string, string> = {
    "bozornarxida.uz": "/bn",
    "www.bozornarxida.uz": "/bn",
    "belis.uz": "/belis",
    "www.belis.uz": "/belis",
    // Kelajakda user rejasi bo'yicha (barcha bir deploy'dan):
    // "humoai.uz": "/ai",
    // "nexus.uz": "/nexus",
    // "humoesport.uz": "/esport",
    // "humomarket.uz": "/market",
};

const ZAYLER_HOSTS = new Set(["zayler.vercel.app"]);

const LOCALES = ["uz", "ru", "en"] as const;
const DEFAULT_LOCALE = "uz";

function stripPort(host: string): string {
    return host.split(":")[0].toLowerCase();
}

export default function middleware(req: NextRequest) {
    const host = stripPort(req.headers.get("host") || "");
    const prefix = DOMAIN_PREFIXES[host];

    // Zayler Mini App: alohida root layout (src/app/zayler), locale prefiksi yo'q.
    if (ZAYLER_HOSTS.has(host)) {
        const url = req.nextUrl.clone();
        if (!/^\/zayler(\/|$)/.test(url.pathname)) url.pathname = `/zayler${url.pathname === "/" ? "" : url.pathname}`;
        return NextResponse.rewrite(url);
    }
    if (/^\/zayler\/?$/.test(req.nextUrl.pathname)) return NextResponse.next();

    if (prefix) {
        const url = req.nextUrl.clone();
        const path = url.pathname;

        // bozornarxida.uz/12 — videodagi QR/qisqa havola → YouTube (api/bn/v/[code])
        const code = prefix === "/bn" ? path.match(/^\/([1-9]\d{0,5})\/?$/)?.[1] : undefined;
        if (code) {
            url.pathname = `/api/bn/v/${code}`;
            return NextResponse.rewrite(url);
        }

        // Path allaqachon locale bilanmi?
        const localeMatch = path.match(/^\/(uz|ru|en)(\/.*)?$/);
        if (localeMatch) {
            const locale = localeMatch[1];
            const rest = localeMatch[2] || "";
            // Ikki marta prefix qo'shilmasin
            if (!rest.startsWith(prefix)) {
                url.pathname = `/${locale}${prefix}${rest}`;
            }
        } else {
            // Locale yo'q — default locale + prefix qo'shamiz
            url.pathname = `/${DEFAULT_LOCALE}${prefix}${path === "/" ? "" : path}`;
        }
        return NextResponse.rewrite(url);
    }

    // Asosiy domen — ilk kirishda qurilma tiliga qarab locale tanlaymiz.
    // Qoida: qurilma rus → ru, o'zbek → uz, boshqa tillar (xitoy/yapon/arab/ispan...) → en.
    // Faqat locale prefiks YO'Q va NEXT_LOCALE cookie YO'Q bo'lsa (ya'ni haqiqatan ilk kirish).
    const path = req.nextUrl.pathname;
    const hasLocale = /^\/(uz|ru|en)(\/|$)/.test(path);
    const hasCookie = req.cookies.has("NEXT_LOCALE");
    if (!hasLocale && !hasCookie) {
        const al = (req.headers.get("accept-language") || "").toLowerCase();
        const primary = (al.split(",")[0] || "").trim().split("-")[0];   // "ru-RU,.." → "ru"
        const target = primary === "ru" ? "ru" : (primary === "uz" || primary === "") ? "uz" : "en";
        const url = req.nextUrl.clone();
        url.pathname = `/${target}${path === "/" ? "" : path}`;
        return NextResponse.redirect(url);
    }

    // Standart next-intl rewrite (cookie/prefiks bor holatlar)
    return intlMiddleware(req);
}

export const config = {
    // API, next-static, favicon va fayllar (rasm/kss) middleware'dan tashqarida
    matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
