"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { MailX, CheckCircle2, Info, AlertTriangle, ArrowLeft, Loader2 } from "lucide-react";
import Link from "@/components/LocaleLink";
import { useT } from "@/i18n/LocaleProvider";
import { fmt } from "@/i18n/format";
import { unsubscribeNewsletter } from "@/lib/admin-api";

const EASE = [0.22, 1, 0.36, 1];

/*
 * Never unsubscribes on page load (mail scanners open every link): the visitor confirms first.
 * API messages are English, so the result shown is chosen from the response and translated here.
 */
export default function UnsubscribeCard() {
  const t = useT().unsubscribe;
  const params = useSearchParams();
  const email = (params.get("email") || "").trim();
  const token = (params.get("token") || "").trim();
  const [state, setState] = useState(email && token ? "confirm" : "invalid"); // confirm | done | already | notFound | invalid
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const onConfirm = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await unsubscribeNewsletter(email, token);
      setState(/already/i.test(res?.message || "") ? "already" : "done");
    } catch (e) {
      if (e.status === 404) setState("notFound");
      else if (e.status === 400) setState("invalid");
      else setError(t.error);
    } finally {
      setBusy(false);
    }
  };

  const views = {
    done: { icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-600", title: t.doneTitle, text: fmt(t.doneText, { email }) },
    already: { icon: Info, tone: "bg-brand-50 text-brand-600", title: t.alreadyTitle, text: fmt(t.alreadyText, { email }) },
    notFound: { icon: Info, tone: "bg-brand-50 text-brand-600", title: t.notFoundTitle, text: fmt(t.notFoundText, { email }) },
    invalid: { icon: AlertTriangle, tone: "bg-amber-50 text-amber-600", title: t.invalidTitle, text: t.invalidText, contact: true },
  };
  const view = views[state];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: EASE }}
      className="rounded-[2rem] border border-brand-100 bg-white p-7 text-center shadow-2xl shadow-brand-900/10 sm:p-10"
    >
      <AnimatePresence mode="wait">
        {state === "confirm" ? (
          <motion.div key="confirm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-brand-600">
              <MailX className="h-8 w-8" />
            </span>
            <p className="mt-6 text-xs font-bold uppercase tracking-[0.2em] text-[#f07e1a]">{t.eyebrow}</p>
            <h1 className="mt-2 break-words font-display text-2xl leading-snug text-ink-900 sm:text-3xl">{fmt(t.title, { email })}</h1>
            <p className="mt-3 text-ink-700/70">{t.text}</p>
            {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
            <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-center">
              <Link href="/" className="inline-flex h-12 items-center justify-center rounded-full border border-brand-200 px-6 text-sm font-semibold text-ink-800 transition-colors hover:bg-brand-50">
                {t.keep}
              </Link>
              <button
                type="button"
                onClick={onConfirm}
                disabled={busy}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand-600 px-6 text-sm font-semibold text-white shadow-lg shadow-brand-600/25 transition-colors hover:bg-brand-700 disabled:opacity-70"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {busy ? t.working : t.confirm}
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div key={state} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} role="status">
            <span className={`mx-auto grid h-16 w-16 place-items-center rounded-2xl ${view.tone}`}>
              <view.icon className="h-8 w-8" />
            </span>
            <h1 className="mt-6 font-display text-2xl text-ink-900 sm:text-3xl">{view.title}</h1>
            <p className="mt-3 break-words text-ink-700/70">{view.text}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Link href="/" className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-700">
                <ArrowLeft className="h-4 w-4" /> {t.backHome}
              </Link>
              {view.contact && (
                <Link href="/contact" className="inline-flex h-12 items-center justify-center rounded-full border border-brand-200 px-6 text-sm font-semibold text-ink-800 transition-colors hover:bg-brand-50">
                  {t.contact}
                </Link>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
