import { Mail, Phone, MapPin } from "lucide-react";
import Link from "@/components/LocaleLink";
import PageHero from "@/components/PageHero";
import Reveal from "@/components/Reveal";
import ContactForm from "@/components/ContactForm";
import SpotlightCard from "@/components/motion/SpotlightCard";
import { getDictionary, fmt } from "@/locales";
import { pageMetadata } from "@/i18n/metadata";
import { icon } from "@/lib/icons";

export async function generateMetadata({ params }) {
  const { lang } = await params;
  const { contact } = getDictionary(lang);
  return pageMetadata(lang, "/contact", contact.meta);
}

const LinkedInIcon = (props) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
    <path d="M4.5 9h3.8v12H4.5V9Zm1.9-6a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4ZM10.6 9h3.6v1.7c.5-.9 1.8-2 3.7-2 4 0 4.6 2.6 4.6 6V21h-3.8v-5.6c0-1.3 0-3-1.9-3s-2.2 1.5-2.2 2.9V21h-3.8V9h-.2Z" />
  </svg>
);

export default async function ContactPage({ params }) {
  const { lang } = await params;
  const { contact, site } = getDictionary(lang);
  const { hero, labels } = contact;
  const linkedin = /^https?:/.test(site.social?.linkedin || "") ? site.social.linkedin : null;

  const details = [
    site.email && { icon: Mail, label: labels.email, value: site.email, href: `mailto:${site.email}` },
    site.phone && { icon: Phone, label: labels.phone, value: site.phone, href: `tel:${site.phone.replace(/\s/g, "")}` },
    ...site.addresses.map((address, i) => ({ icon: MapPin, label: fmt(labels.office, { n: i + 1 }), value: address })),
    linkedin && { icon: LinkedInIcon, label: labels.linkedin, value: linkedin.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""), href: linkedin, external: true },
  ].filter(Boolean);

  return (
    <>
      <PageHero eyebrow={hero.eyebrow} title={hero.title} highlight={hero.highlight} text={hero.text} />

      <section className="px-5 py-20 sm:px-8 sm:py-24">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-5 grid-cols-1">
          <div className="space-y-4 lg:col-span-2">
            <Reveal>
              <h2 className="font-display text-3xl text-ink-900">{contact.helpTitle}</h2>
            </Reveal>
            {contact.topics.map((t, i) => {
              const Icon = icon(t.icon);
              return (
              <Reveal key={t.title} delay={i * 80} variant="left">
                <SpotlightCard tilt={false} className="rounded-3xl">
                <Link href={t.href} className="group flex gap-5 rounded-3xl border border-brand-100 bg-white/80 p-6 transition-all hover:border-brand-600 hover:shadow-xl hover:shadow-brand-900/5">
                  <span className="grid grid-cols-1 h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-lg font-bold text-ink-900">{t.title}</p>
                    <p className="mt-1 text-ink-700/70">{t.text}</p>
                  </div>
                </Link>
                </SpotlightCard>
              </Reveal>
              );
            })}
            {details.map((d, i) => (
              <Reveal key={d.label} delay={(i + 2) * 80} variant="left">
                <div className="flex gap-5 rounded-3xl bg-brand-50 p-6">
                  <span className="grid grid-cols-1 h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-600 text-white">
                    <d.icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold uppercase tracking-wider text-ink-700/50">{d.label}</p>
                    {d.href ? (
                      <a
                        href={d.href}
                        {...(d.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                        className="mt-1 block break-all text-lg font-semibold text-ink-900 hover:text-brand-600"
                      >
                        {d.value}
                      </a>
                    ) : (
                      <p className="mt-1 break-words text-lg font-semibold text-ink-900">{d.value}</p>
                    )}
                  </div>
                </div>
              </Reveal>
            ))}
          </div>

          <Reveal delay={150} variant="right" className="lg:col-span-3">
            <ContactForm />
          </Reveal>
        </div>
      </section>
    </>
  );
}
