// AUS Realtor ichki web — premium "Estate desk" dizayn tokenlari (founder qarori: alohida brend).
// Konsepsiya: to'q zumrad (evergreen) ground + mis/oltin (brass) YAGONA accent — accent logoning
// o'zidan olingan (aus-logo.png mis-oltin gradient). AUS modul shelli DOIMO o'z qorong'u
// palitrasida ishlaydi (saytning light/dark temasiga bog'liq EMAS): tokenlar inline `style` bilan
// qo'llanadi, Tailwind `dark:` variantiga tayanmaydi — shuning uchun @custom-variant ham shart emas.
export const AUS = {
    paper: "#0E1613",         // ilova foni — to'q zumrad-qora
    surface: "#16211C",       // karta / panel
    surface2: "#1E2B24",      // input / ikkilamchi yuza
    elevated: "#2A382F",      // hover / ko'tarilgan yuza (faol segment)
    ink: "#EEF3EF",           // asosiy matn (iliq oq)
    ink2: "#B6C3BB",          // ikkilamchi matn
    muted: "#7F8E85",         // xira matn
    bronze: "#C9A15E",        // YAGONA accent — mis/oltin (brass), logodan
    bronzeDark: "#E6CA8E",    // accent matn — qorong'u yuzada yorqin shampan
    bronzeSoft: "rgba(201,161,94,0.14)", // accent yumshoq fon (faol pill / badge)
    onBronze: "#13211B",      // brass tugma USTidagi to'q matn (yuqori kontrast)
    border: "rgba(223,236,230,0.10)",     // hairline chegara
    borderStrong: "rgba(223,236,230,0.20)",
    borderBrass: "rgba(201,161,94,0.34)", // accent kontur
    sale: "#3CB37E",          // sotuv (zumrad)
    rent: "#6FA8CE",          // ijara (po'lat ko'k)
    ok: "#3CB37E",
    warn: "#D9A441",
    danger: "#E8795B",
    dangerSoft: "rgba(232,121,91,0.14)",
} as const;

// Shriftlar <link> bilan yuklanadi (next/font deploy gotcha'dan qochish uchun).
// Display = Fraunces (editorial serif — premium estate hissi); Body/data = Inter.
export const AUS_FONTS_HREF =
    "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&family=Inter:wght@400;500;600;700&display=swap";
export const AUS_FONT_DISPLAY = "'Fraunces', Georgia, 'Times New Roman', serif";
export const AUS_FONT_BODY = "'Inter', ui-sans-serif, system-ui, sans-serif";
export const AUS_LOGO_SRC = "/realtor/aus-logo.png";
// Humo AI logosi — och/oq fonda QORA, to'q fonda OQ ko'rinadi.
export const AUS_AI_LOGO_WHITE = "/aus/humo-ai-white.png";
export const AUS_AI_LOGO_DARK = "/aus/humo-ai-dark.png";
// Telegram logosi — xuddi shunday (to'q fon=oq, och/tilla fon=qora).
export const AUS_TG_LOGO_WHITE = "/aus/telegram.png";
export const AUS_TG_LOGO_DARK = "/aus/telegram-dark.png";
