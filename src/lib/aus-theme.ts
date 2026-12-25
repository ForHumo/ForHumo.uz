// AUS Realtor ichki web — premium "Estate desk" dizayn tokenlari (founder qarori: alohida brend).
// Konsepsiya: to'q zumrad (evergreen) ground + mis/oltin (brass) YAGONA accent — accent logoning
// o'zidan olingan (aus-logo.png mis-oltin gradient). Qiymatlar globals.css'dagi `--aus-*`
// o'zgaruvchilarda: standart to'q, `.aus-scope[data-aus-theme="light"]` yorug' (Sozlamalar → Rejim).
// Saytning umumiy light/dark temasiga bog'liq EMAS. ⚠️ Tokenga hex qo'shib yozmang (`${AUS.sale}1a` ishlamaydi) —
// `saleSoft` kabi tayyor token yoki color-mix ishlating. CSS o'zgaruvchini tushunmaydigan joyga (Google Maps) hex bering.
export const AUS = {
    paper: "var(--aus-paper)",         // ilova foni — to'q zumrad-qora
    surface: "var(--aus-surface)",       // karta / panel
    surface2: "var(--aus-surface2)",      // input / ikkilamchi yuza
    elevated: "var(--aus-elevated)",      // hover / ko'tarilgan yuza (faol segment)
    ink: "var(--aus-ink)",           // asosiy matn (iliq oq)
    ink2: "var(--aus-ink2)",          // ikkilamchi matn
    muted: "var(--aus-muted)",         // xira matn
    bronze: "var(--aus-bronze)",        // YAGONA accent — mis/oltin (brass), logodan
    bronzeDark: "var(--aus-bronze-dark)",    // accent matn — qorong'u yuzada yorqin shampan
    bronzeSoft: "var(--aus-bronze-soft)", // accent yumshoq fon (faol pill / badge)
    onBronze: "var(--aus-on-bronze)",      // brass tugma USTidagi to'q matn (yuqori kontrast)
    border: "var(--aus-border)",     // hairline chegara
    borderStrong: "var(--aus-border-strong)",
    borderBrass: "var(--aus-border-brass)", // accent kontur
    sale: "var(--aus-sale)",          // sotuv (zumrad)
    rent: "var(--aus-rent)",          // ijara (po'lat ko'k)
    ok: "var(--aus-ok)",
    warn: "var(--aus-warn)",
    danger: "var(--aus-danger)",
    dangerSoft: "var(--aus-danger-soft)",
    saleSoft: "var(--aus-sale-soft)",
    rentSoft: "var(--aus-rent-soft)",
    warnSoft: "var(--aus-warn-soft)",
    hover: "var(--aus-hover)",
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
