import PageHero from "@/components/PageHero";
import Reveal from "@/components/Reveal";
import { getDictionary } from "@/locales";
import { pageMetadata } from "@/i18n/metadata";

export async function generateMetadata({ params }) {
  const { lang } = await params;
  const { privacy } = getDictionary(lang);
  return pageMetadata(lang, "/privacy-policy", privacy.meta);
}

// Text: src/locales/<lang>/privacy.js
export default async function PrivacyPage({ params }) {
  const { lang } = await params;
  const { privacy } = getDictionary(lang);
  const { hero, sections, signature } = privacy;

  return (
    <>
      <PageHero eyebrow={hero.eyebrow} title={hero.title} highlight={hero.highlight} text={hero.text} />
      <section className="px-5 py-20 sm:px-8">
        <div className="mx-auto max-w-3xl space-y-10">
          {sections.map((s) => (
            <Reveal key={s.title}>
              <h2 className="font-display text-2xl text-ink-900">{s.title}</h2>
              {s.text && <p className="mt-3 text-lg leading-relaxed text-ink-700/80">{s.text}</p>}
              {s.list?.length > 0 && (
                <ul className="mt-3 list-disc space-y-1.5 pl-6 text-lg leading-relaxed text-ink-700/80 marker:text-brand-400">
                  {s.list.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
              {s.after && <p className="mt-3 text-lg leading-relaxed text-ink-700/80">{s.after}</p>}
            </Reveal>
          ))}

          {signature?.length > 0 && (
            <Reveal>
              <address className="border-t border-brand-100 pt-8 not-italic leading-relaxed text-ink-700/80">
                {signature.map((line) =>
                  /^https?:\/\//.test(line) ? (
                    <a key={line} href={line} className="block text-brand-600 underline-offset-4 hover:underline">
                      {line}
                    </a>
                  ) : (
                    <span key={line} className="block">
                      {line}
                    </span>
                  )
                )}
              </address>
            </Reveal>
          )}
        </div>
      </section>
    </>
  );
}
