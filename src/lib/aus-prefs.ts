// AUS Realtor — shaxsiy ko'rinish sozlamalari. Cookie'da: server birinchi chizishdayoq to'g'ri temani beradi (miltillamaydi).
export interface AusPrefs { theme: "dark" | "light"; rail: "open" | "mini"; motion: "on" | "off" }

const ALLOWED: { [K in keyof AusPrefs]: readonly [AusPrefs[K], AusPrefs[K]] } = {
    theme: ["dark", "light"], // birinchisi — standart
    rail: ["open", "mini"],
    motion: ["on", "off"],
};

function pick<K extends keyof AusPrefs>(key: K, v: string | undefined): AusPrefs[K] {
    return ALLOWED[key].find((x) => x === v) ?? ALLOWED[key][0];
}

export function parseAusPrefs(get: (cookie: string) => string | undefined): AusPrefs {
    return { theme: pick("theme", get("aus-theme")), rail: pick("rail", get("aus-rail")), motion: pick("motion", get("aus-motion")) };
}

export function prefCookie<K extends keyof AusPrefs>(key: K, value: AusPrefs[K]): string {
    return `aus-${key}=${value}; path=/; max-age=31536000; samesite=lax`;
}
