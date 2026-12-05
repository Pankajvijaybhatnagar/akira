"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Send, Check, Info, Loader2 } from "lucide-react";
import { useT } from "@/i18n/LocaleProvider";
import { subscribeNewsletter } from "@/lib/admin-api";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Footer sign-up box -> POST /v1/newsletter-subscribe. Messages come from src/locales/<lang>/ui.js (newsletter). */
export default function NewsletterForm() {
  const t = useT().newsletter;
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null); // { kind: "done" | "info", text }
  const [error, setError] = useState("");

  const onSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const value = email.trim();
    if (!EMAIL.test(value) || value.length > 150) return setError(t.invalidEmail);
    setError("");
    setBusy(true);
    try {
      const res = await subscribeNewsletter(value);
      // 201 = new, 200 "reactivated" = had unsubscribed before
      setResult({ kind: "done", text: /reactivat/i.test(res?.message || "") ? t.welcomeBack : t.thanks });
      setEmail("");
    } catch (err) {
      if (err.status === 409) setResult({ kind: "info", text: t.alreadySubscribed });
      else if (err.status === 400) setError(t.invalidEmail);
      else setError(t.error);
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    const Icon = result.kind === "done" ? Check : Info;
    return (
      <div className="flex flex-col items-start gap-2 md:items-end" role="status">
        <motion.p
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center gap-2 rounded-full bg-white/10 px-5 py-3 text-sm font-semibold text-white"
        >
          <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${result.kind === "done" ? "bg-emerald-500" : "bg-[#f07e1a]"}`}>
            <Icon className="h-3.5 w-3.5" />
          </span>
          {result.text}
        </motion.p>
        <button type="button" onClick={() => setResult(null)} className="px-2 text-xs font-semibold text-white/60 underline-offset-4 hover:text-white hover:underline">
          {t.another}
        </button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md md:w-auto md:min-w-[420px]">
      <form onSubmit={onSubmit} noValidate className={`flex overflow-hidden rounded-full bg-white p-1 ring-2 transition-shadow ${error ? "ring-red-400" : "ring-transparent"}`}>
        <label htmlFor="newsletter" className="sr-only">{t.label}</label>
        <input
          id="newsletter"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          maxLength={150}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError("");
          }}
          placeholder={t.placeholder}
          aria-invalid={!!error}
          aria-describedby={error ? "newsletter-error" : undefined}
          className="min-w-0 flex-1 bg-transparent px-4 py-2.5 text-base text-ink-900 sm:px-5 placeholder:text-ink-700/50 focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-brand-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-70 sm:px-5"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          {busy ? t.sending : t.submit}
        </button>
      </form>
      <AnimatePresence>
        {error && (
          <motion.p
            id="newsletter-error"
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden px-5 pt-2 text-sm font-medium text-red-300"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
