import { Fraunces, Manrope, Noto_Sans_JP, Noto_Serif_JP } from "next/font/google";
import { INTRO_SCRIPT } from "@/components/motion/Preloader";
import { TIMEZONE_SCRIPT } from "@/i18n/config";
import "./globals.css";

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  display: "swap",
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

// Japanese glyphs. Google splits these fonts into small unicode-range files, so a browser only
// downloads the characters a page actually uses (English pages download none of them).
const notoSansJP = Noto_Sans_JP({
  variable: "--font-noto-sans-jp",
  display: "swap",
  preload: false,
});

const notoSerifJP = Noto_Serif_JP({
  variable: "--font-noto-serif-jp",
  display: "swap",
  preload: false,
});

export const metadata = {
  // absolute URLs for canonical / hreflang / Open Graph links (set NEXT_PUBLIC_SITE_URL to the live domain)
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://akiraconsulting.jp"),
  title: {
    default: "Akira Consulting — Business & HR Consulting in Japan",
    template: "%s | Akira Consulting",
  },
  description:
    "Akira Consulting bridges India and Japan: Japan market entry and business consulting, IT talent hiring and bilingual staffing with 15+ years of IT industry experience.",
  applicationName: "Akira Consulting",
  appleWebApp: { capable: true, title: "Akira Consulting", statusBarStyle: "default" },
  formatDetection: { telephone: false, email: false, address: false },
};

// Mobile viewport: respect notches / home indicator (viewport-fit=cover) and tint browser UI.
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

// Shared shell only. The public site's navbar/footer/intro live in [lang]/layout.js
// (which also sets <html lang> to "ja" or "en"),
// the admin panel's chrome in admin/(panel)/layout.js.
export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* first: may switch a visitor in Japan to the Japanese page before anything is shown */}
        <script dangerouslySetInnerHTML={{ __html: TIMEZONE_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
      </head>
      <body id="top" className={`${fraunces.variable} ${manrope.variable} ${notoSansJP.variable} ${notoSerifJP.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
