// AUS Realtor ichki web — dizayn tokenlari (vizual dizaynda tasdiqlangan).
// "Agency desk": bronza accent (AUS logosidan), siyoh matn, iliq qog'oz fon, hairline chegara.
export const AUS = {
    paper: "#F3F2ED",       // iliq neytral fon
    surface: "#ffffff",     // karta/panel
    surface2: "#faf9f5",    // ikkilamchi yuza
    ink: "#17181C",         // asosiy matn
    ink2: "#3a3d44",        // ikkilamchi matn
    muted: "#6b6f76",       // xira matn
    bronze: "#B07D3C",      // accent
    bronzeDark: "#8f6530",  // accent bosilgan
    bronzeSoft: "#f2e7d6",  // accent yumshoq fon
    border: "rgba(23,24,28,0.12)",
    borderStrong: "rgba(23,24,28,0.22)",
    sale: "#2f8f5b",        // sotuv (yashil)
    rent: "#2d6cdf",        // ijara (ko'k)
    danger: "#c0492f",
} as const;

// Shriftlar <link> bilan yuklanadi (next/font deploy gotcha'dan qochish uchun).
export const AUS_FONTS_HREF =
    "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&display=swap";
export const AUS_FONT_DISPLAY = "'Space Grotesk', ui-sans-serif, system-ui, sans-serif";
export const AUS_FONT_BODY = "'Inter', ui-sans-serif, system-ui, sans-serif";
export const AUS_LOGO_SRC = "/realtor/aus-logo.png";
