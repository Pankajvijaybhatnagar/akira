"use client";

import { ArrowLeft } from "lucide-react";
import Link from "@/components/LocaleLink";
import { useT } from "@/i18n/LocaleProvider";

// 404 inside /ja or /en: shown with the site navbar/footer from [lang]/layout.js, in that language.
export default function NotFound() {
  const t = useT().notFound;
  return (
    <section className="relative grid min-h-[80vh] place-items-center overflow-hidden bg-gradient-to-b from-brand-50 to-white px-5 pt-32 text-center grid-cols-1">
      <div className="grid-pattern-light absolute inset-0" />
      <div className="relative">
        <p className="font-display text-8xl text-gradient-brand sm:text-9xl">404</p>
        <h1 className="mt-4 font-display text-3xl text-ink-900">{t.title}</h1>
        <p className="mt-3 text-ink-700/70">{t.text}</p>
        <Link
          href="/"
          className="mt-8 inline-flex items-center gap-2 rounded-full bg-brand-600 px-7 py-3.5 font-semibold text-white hover:bg-brand-700"
        >
          <ArrowLeft className="h-4 w-4" /> {t.back}
        </Link>
      </div>
    </section>
  );
}
