// Zayler Mini App — alohida root layout: super-app Header/Footer/AuthBarrier'siz, yengil.
import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "leaflet/dist/leaflet.css";
import "./zayler.css";

export const metadata: Metadata = {
    metadataBase: new URL(process.env.ZAYLER_APP_URL || "https://www.forhumo.uz/zayler"),
    title: "Zayler — avtoehtiyot qismlar",
    description: "Original avtoehtiyot qismlar. Telegram'da buyurtma bering yoki Uzum Market'dan oling.",
    icons: { icon: "/zayler/icon.png", apple: "/zayler/icon.png" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f5f5f6" };

export default function ZaylerLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="uz" suppressHydrationWarning>
            <body>
                <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
                {children}
            </body>
        </html>
    );
}
