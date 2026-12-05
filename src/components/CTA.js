"use client";

import { ArrowRight } from "lucide-react";
import Link from "./LocaleLink";
import Reveal from "./Reveal";
import AnimatedText from "./motion/AnimatedText";
import Aurora from "./motion/Aurora";
import Magnetic from "./motion/Magnetic";
import { useT } from "@/i18n/LocaleProvider";

export default function CTA() {
  const t = useT().cta;
  return (
    <section className="px-5 py-20 sm:px-8 sm:py-24">
      <Reveal variant="scale" duration={1} className="on-dark relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-ink-800 px-6 py-16 text-center sm:px-16 sm:py-24">
        <div className="grid-pattern absolute inset-0" />
        <Aurora dark />
        <div className="relative">
          <p className="mb-5 text-xs font-bold uppercase tracking-[0.28em] text-brand-300">{t.eyebrow}</p>
          <AnimatedText
            as="h2"
            onView
            text={t.title}
            highlight={t.highlight}
            className="mx-auto max-w-3xl font-display text-4xl font-medium leading-tight tracking-tight text-white sm:text-6xl"
          />
          <Reveal delay={300}>
            <p className="mx-auto mt-6 max-w-xl text-lg text-white/70">
              {t.text}
            </p>
          </Reveal>
          <Reveal delay={450} className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Magnetic>
              <Link
                href="/contact"
                className="group inline-flex items-center gap-2 rounded-full bg-white px-8 py-4 font-semibold text-brand-600 transition-colors hover:bg-brand-100"
              >
                {t.contact}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </Magnetic>
            <Magnetic>
              <Link
                href="/hr-consulting"
                className="inline-flex items-center gap-2 rounded-full border border-white/25 px-8 py-4 font-semibold text-white transition-colors hover:border-white/60 hover:bg-white/5"
              >
                {t.hire}
              </Link>
            </Magnetic>
          </Reveal>
        </div>
      </Reveal>
    </section>
  );
}
