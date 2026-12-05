import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ScrollProgress from "@/components/motion/ScrollProgress";
import BackToTop from "@/components/motion/BackToTop";
import Preloader from "@/components/motion/Preloader";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { htmlLang, isLocale, locales, ogLocale } from "@/i18n/config";
import { alternates } from "@/i18n/metadata";
import { getDictionary } from "@/locales";

// Both languages are built ahead of time; any other first segment is a 404.
export const dynamicParams = false;
export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }) {
  const { lang } = await params;
  const { meta, site } = getDictionary(lang);
  return {
    // absolute: don't add the root layout's English "| Akira Consulting" to the Japanese title
    title: { absolute: meta.title, template: meta.titleTemplate },
    description: meta.description,
    applicationName: site.name,
    appleWebApp: { capable: true, title: site.name, statusBarStyle: "default" },
    openGraph: { siteName: site.name, locale: ogLocale[lang], type: "website" },
    alternates: alternates(lang, ""),
  };
}

// Public website chrome (not used by the admin panel), in the visitor's language.
export default async function SiteLayout({ children, params }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { ui, site } = getDictionary(lang);

  return (
    <LocaleProvider lang={lang} t={ui}>
      {/* set <html lang> before first paint (the root layout is shared with the admin panel) */}
      <script dangerouslySetInnerHTML={{ __html: `document.documentElement.lang=${JSON.stringify(htmlLang[lang])}` }} />
      <Preloader />
      <ScrollProgress />
      <Navbar />
      <main>{children}</main>
      <Footer ui={ui} site={site} />
      <BackToTop />
    </LocaleProvider>
  );
}
