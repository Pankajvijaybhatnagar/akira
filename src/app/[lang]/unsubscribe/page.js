import { Suspense } from "react";
import UnsubscribeCard from "@/components/UnsubscribeCard";
import { getDictionary } from "@/locales";
import { pageMetadata } from "@/i18n/metadata";

export async function generateMetadata({ params }) {
  const { lang } = await params;
  const { unsubscribe } = getDictionary(lang).ui;
  return {
    ...pageMetadata(lang, "/unsubscribe", { title: unsubscribe.metaTitle, description: unsubscribe.metaDescription }),
    robots: { index: false, follow: false },
  };
}

// Link in every newsletter: /unsubscribe?email=<urlencoded email>&token=<token>
export default function UnsubscribePage() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-brand-50 to-white px-5 pb-24 pt-32 sm:pt-40">
      <div className="grid-pattern-light pointer-events-none absolute inset-0" />
      <div className="relative mx-auto max-w-lg">
        <Suspense fallback={<div className="h-80 animate-pulse rounded-[2rem] bg-white/70" />}>
          <UnsubscribeCard />
        </Suspense>
      </div>
    </section>
  );
}
