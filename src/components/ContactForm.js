"use client";

import { useState } from "react";
import { ArrowRight, CheckCircle2, ChevronDown } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import Aurora from "./motion/Aurora";
import { contactInterests } from "@/data/contact-interests";
import { submitContact } from "@/lib/admin-api";
import { useT } from "@/i18n/LocaleProvider";

const field =
  "w-full rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-base text-white placeholder:text-white/40 transition-colors focus:border-white/50 focus:bg-white/10 focus:outline-none";

export default function ContactForm() {
  const t = useT().contactForm;
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  // POST /v1/contact (see src/lib/admin-api.js)
  const onSubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    setSending(true);
    setError("");
    try {
      await submitContact(Object.fromEntries(new FormData(form)));
      form.reset();
      setSent(true);
    } catch (err) {
      setError(err.message || t.error);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="on-dark relative overflow-hidden rounded-[2rem] bg-ink-800 p-8 sm:p-12">
      <div className="grid-pattern absolute inset-0" />
      <Aurora dark />

      <AnimatePresence mode="wait">
      {sent ? (
        <motion.div
          key="sent"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          className="relative flex min-h-[480px] flex-col items-center justify-center text-center"
        >
          <motion.span initial={{ scale: 0, rotate: -120 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 220, damping: 14, delay: 0.1 }}>
            <CheckCircle2 className="h-16 w-16 text-white" />
          </motion.span>
          <h2 className="mt-6 font-display text-4xl text-white">{t.thanksTitle}</h2>
          <p className="mt-3 max-w-sm text-white/65">{t.thanksText}</p>
          <button onClick={() => setSent(false)} className="mt-8 text-sm font-semibold text-brand-200 hover:text-white">
            {t.sendAnother}
          </button>
        </motion.div>
      ) : (
        <motion.form
          key="form"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, y: -10 }}
          onSubmit={onSubmit}
          className="relative space-y-5"
        >
          <h2 className="font-display text-3xl text-white sm:text-4xl">{t.title}</h2>
          <p className="text-white/60">{t.text}</p>

          <div className="grid grid-cols-1 gap-5 pt-3 sm:grid-cols-2">
            <input required minLength={2} maxLength={100} name="full_name" autoComplete="name" placeholder={t.fullNamePlaceholder} className={field} aria-label={t.fullName} />
            <input required maxLength={150} type="email" name="email" inputMode="email" autoComplete="email" placeholder={t.emailPlaceholder} className={field} aria-label={t.email} />
            <input maxLength={150} name="company" autoComplete="organization" placeholder={t.company} className={field} aria-label={t.company} />
            <input name="phone" type="tel" pattern="[0-9 +.\-\(\)]{6,30}" title={t.phoneTitle} inputMode="tel" autoComplete="tel" placeholder={t.phone} className={field} aria-label={t.phone} />
          </div>
          <div className="relative">
          <select name="interested_in" defaultValue="" className={`${field} appearance-none pr-12`} aria-label={t.interestedIn}>
            <option value="" disabled className="text-ink-900">{t.interestedInPlaceholder}</option>
            {/* the saved value stays the same in every language (the admin panel filters on it) */}
            {contactInterests.map((s) => (
              <option key={s} value={s} className="text-ink-900">{t.interests?.[s] || s}</option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/60" />
          </div>
          {/* spam trap: hidden from people, bots fill it and the API discards the message */}
          <div aria-hidden="true" style={{ position: "absolute", left: "-9999px" }}>
            <label htmlFor="website">Website</label>
            <input id="website" name="website" tabIndex={-1} autoComplete="off" />
          </div>
          <textarea required minLength={10} maxLength={5000} name="message" rows={5} placeholder={t.messagePlaceholder} className={`${field} resize-none`} aria-label={t.message} />
          {error && (
            <p role="alert" className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-100">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={sending}
            className="group inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-8 py-4 font-semibold text-brand-600 transition-all hover:bg-brand-100 disabled:opacity-60 sm:w-auto"
          >
            {sending ? t.sending : t.send}
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </button>
        </motion.form>
      )}
      </AnimatePresence>
    </div>
  );
}
