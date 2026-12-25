// Zayler maxsus ikonkalari (24x24 chiziqli sprite). Emoji ishlatilmaydi.
export const Icon = ({ n, size, className = "" }: { n: string; size?: number; className?: string }) => (
    <svg className={`i ${className}`} style={size ? { width: size, height: size } : undefined} aria-hidden="true"><use href={`#i-${n}`} /></svg>
);

/** Brend logotipi (public/zayler/brands). Nomi yonida yoziladi, shuning uchun alt bo'sh. */
export const BrandLogo = ({ b }: { b: string }) => <img className="brand" src={`/zayler/brands/${b === "Mercedes" ? "mercedes-benz" : b.toLowerCase().replace(/\s+/g, "-")}.webp`} alt="" loading="lazy" />;
/** Uzum Market'ning o'z belgisi (uzum.uz saytidan). */
export const UzumLogo = ({ size = 28 }: { size?: number }) => <img src="/zayler/uzum.svg" alt="" width={size} height={size} style={{ flex: "none" }} />;

export const Sprite = () => (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true"><defs>
    <symbol id="i-aim" viewBox="0 0 24 24"><circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="1.500"/><path d="M12 2v3.500M12 18.500V22M2 12h3.500M18.500 12H22"/></symbol><symbol id="i-back" viewBox="0 0 24 24"><path d="M14.5 4 7 12l7.5 8"/></symbol><symbol id="i-down" viewBox="0 0 24 24"><path d="m4 8 8 8 8-8" strokeWidth="2.2"/></symbol>
    <symbol id="i-find" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.2 15.2 5.8 5.8"/></symbol>
    <symbol id="i-car" viewBox="0 0 24 24"><path d="M3.9 16.300H2.300c-.7-.2-1-.7-1-1.400 0-1.600.7-2.500 2.200-2.900C6.200 9.100 8.900 7.300 12.300 7.300c2.700 0 4.900 1.300 6.900 3.400 2 .3 3.500 1.200 3.500 3.100v1.300c0 .8-.5 1.200-1.300 1.200h-.8M15.900 16.300H8.600M6.300 11.700h9.900l1.500-1.300M11.700 7.400v4.300"/><circle cx="6.250" cy="16.200" r="2.350"/><circle cx="18.250" cy="16.200" r="2.350"/></symbol>
    <symbol id="i-heart" viewBox="0 0 24 24"><path d="M12 20.500 4.200 12.700a5 5 0 0 1 0-7.100 5 5 0 0 1 7.100 0l.7.700.7-.700a5 5 0 0 1 7.100 0 5 5 0 0 1 0 7.100z"/></symbol>
    <symbol id="i-pad" viewBox="0 0 24 24"><path d="M2 9.5h2.2C6.500 6.300 9 5.500 12 5.500s5.500.8 7.800 4H22v4h-2.200L18 18.500c-3.500-2-8.500-2-12 0L4.200 13.500H2zM12 5.500v11.500"/></symbol>
    <symbol id="i-filter" viewBox="0 0 24 24"><path d="M6 6.500h12V19l-2 2H8l-2-2zM8.500 6.500V3h7v3.500M9.500 10v7.500M12 10v7.500M14.500 10v7.500"/></symbol>
    <symbol id="i-plug" viewBox="0 0 24 24"><path d="M10 2h4v5h-4zM8 7h8v4l-1.500 1.500v5h-5v-5L8 11zM9.500 15h5M12 17.500V20M12 22h3v-3"/></symbol>
    <symbol id="i-shock" viewBox="0 0 24 24"><circle cx="12" cy="3.800" r="1.800"/><circle cx="12" cy="20.200" r="1.800"/><path d="M12 5.600V7M12 17v1.400M7 7h10M7 17h10M7.500 7l9 3.300-9 3.400 9 3.300"/></symbol>
    <symbol id="i-bat" viewBox="0 0 24 24"><path d="M2.500 7h19v12h-19zM5 7V4.500h3.500V7M15.500 7V4.500H19V7M5.500 13h4M14.500 13h4M16.500 11v4"/></symbol>
    <symbol id="i-bear" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.500"/><circle cx="12" cy="12" r="3.600"/><circle cx="12" cy="5.500" r="1.500"/><circle cx="12" cy="18.500" r="1.500"/><circle cx="5.500" cy="12" r="1.500"/><circle cx="18.500" cy="12" r="1.500"/></symbol>
    <symbol id="i-disc" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.500"/><circle cx="12" cy="12" r="4"/><path d="M12 4.500v1.800M12 17.700v1.800M4.500 12h1.800M17.700 12h1.800M6.700 6.700 8 8M16 16l1.300 1.300M17.300 6.700 16 8M8 16l-1.300 1.300"/></symbol>
    <symbol id="i-shop" viewBox="0 0 24 24"><path d="M4 10.500V20h16v-9.500M5.500 4h13L21 9.500H3zM9.500 20v-5.500h5V20"/></symbol>
    <symbol id="i-bag" viewBox="0 0 24 24"><path d="M5 8h14l1.500 12.500h-17zM8.500 10.500V6.800a3.500 3.500 0 0 1 7 0v3.700"/></symbol>
    <symbol id="i-box" viewBox="0 0 24 24"><path d="m12 2.500 8.500 4.700v9.600L12 21.500l-8.500-4.700V7.200zM3.500 7.200 12 12l8.500-4.800M12 12v9.500M7.700 4.900l8.500 4.700"/></symbol>
    <symbol id="i-truck" viewBox="0 0 24 24"><path d="M4.500 17H2V5.500h12V17H9.500M14 9h4.500L22 13v4h-2.500M14.500 17H14"/><circle cx="7" cy="17.300" r="2.300"/><circle cx="17" cy="17.300" r="2.300"/></symbol>
    <symbol id="i-pin" viewBox="0 0 24 24"><path d="M12 22 5.500 13.500a7.700 7.700 0 1 1 13 0z"/><circle cx="12" cy="9.300" r="2.600"/></symbol>
    <symbol id="i-phone" viewBox="0 0 24 24"><path d="M6.500 2.500h11v19h-11zM10 18.500h4"/></symbol>
    <symbol id="i-copy" viewBox="0 0 24 24"><path d="M8.500 8.500H20V21H8.500zM15.500 5.500V3H4v12.500h2"/></symbol><symbol id="i-ok" viewBox="0 0 24 24"><path d="m4 12.500 5.500 5.500L20.500 6" strokeWidth="2.200"/></symbol>
    <symbol id="i-up" viewBox="0 0 24 24"><path d="M5 2.500h14V21l-2.300-1.600L14.300 21 12 19.400 9.700 21l-2.400-1.600L5 21zM12 15.500V7M8.500 10.200 12 6.700l3.500 3.500"/></symbol>
    <symbol id="i-minus" viewBox="0 0 24 24"><path d="M5 12h14"/></symbol><symbol id="i-plus" viewBox="0 0 24 24"><path d="M5 12h14M12 5v14"/></symbol><symbol id="i-out" viewBox="0 0 24 24"><path d="M9 5H4v15h15v-5M13 4h7v7M20 4l-9.500 9.500"/></symbol>
    <symbol id="i-home" viewBox="0 0 24 24"><path d="M3 11.500 12 3.500l9 8M5.500 9.500V20.500h13V9.500M10 20.500v-6h4v6"/></symbol><symbol id="i-grid" viewBox="0 0 24 24"><path d="M3.500 3.500h7v7h-7zM13.500 3.500h7v7h-7zM3.500 13.500h7v7h-7zM13.500 13.500h7v7h-7z"/></symbol>
    <symbol id="i-user" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4.500"/><path d="M3.500 21c.6-4.500 4-6.500 8.500-6.500s7.900 2 8.500 6.500"/></symbol><symbol id="i-trash" viewBox="0 0 24 24"><path d="M4 6.500h16M9 6.500V3.500h6v3M6 6.500 7 20.500h10l1-14M10 10.500v6M14 10.500v6"/></symbol>
    <symbol id="i-file" viewBox="0 0 24 24"><path d="M5 2.500h9l5 5v14H5zM14 2.500v5h5M8.500 12.500l7 5.500M15.500 12.500l-7 5.500"/></symbol><symbol id="i-sync" viewBox="0 0 24 24"><path d="M20 11A8 8 0 0 0 5.500 7L4 8.500M4 3.500v5h5M4 13a8 8 0 0 0 14.500 4l1.500-1.500M20 20.500v-5h-5"/></symbol>
    <symbol id="i-edit" viewBox="0 0 24 24"><path d="M4 20l1-4.500L16.500 4 20 7.500 8.500 19zM14 6.500l3.500 3.500"/></symbol><symbol id="i-image" viewBox="0 0 24 24"><path d="M3 4.500h18v15H3zM3 16l5-5 4.500 4.500 3-3L21 17"/><circle cx="15.500" cy="8.800" r="1.500"/></symbol>
    <symbol id="i-gear" viewBox="0 0 24 24"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.200"/><circle cx="9" cy="17" r="2.200"/></symbol><symbol id="i-sort" viewBox="0 0 24 24"><path d="M7 4v16M3.500 16.500 7 20l3.500-3.500M13.500 6h7M13.500 12h5M13.500 18h3"/></symbol>
  </defs></svg>
);
