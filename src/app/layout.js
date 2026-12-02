import { Fraunces, Manrope } from "next/font/google";
import { INTRO_SCRIPT } from "@/components/motion/Preloader";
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

export const metadata = {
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

// Shared shell only. The public site's navbar/footer/intro live in (site)/layout.js,
// the admin panel's chrome in admin/(panel)/layout.js.
export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
      </head>
      <body id="top" className={`${fraunces.variable} ${manrope.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
