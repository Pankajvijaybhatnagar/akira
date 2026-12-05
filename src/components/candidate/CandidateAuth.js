"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "@/components/LocaleLink";
import { AnimatePresence, motion } from "motion/react";
import { Mail, Lock, User, Eye, EyeOff, ArrowRight, ArrowLeft, CheckCircle2, KeyRound, FileText, Briefcase, Globe2, MailCheck } from "lucide-react";
import GoogleSignInButton from "@/components/admin/GoogleSignInButton";
import { Button } from "@/components/admin/ui";
import { forgotPassword, hasSession, isUnverified, login, loginWithGoogle, register, resetPassword, sendOtp, verifyOtp } from "@/lib/candidate-api";
import { useLocale, useLocalePath, useT } from "@/i18n/LocaleProvider";
import { fmt } from "@/i18n/format";

const EASE = [0.22, 1, 0.36, 1];
const slide = { initial: { opacity: 0, x: 16 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -16 }, transition: { duration: 0.3 } };

/** Candidate sign in / sign up. `initialMode`: "login" | "register". */
export default function CandidateAuth({ initialMode = "login" }) {
  const router = useRouter();
  const t = useT().candidate.auth;
  const lang = useLocale();
  const href = useLocalePath();
  const dashboard = href("/candidate");
  const [mode, setMode] = useState(initialMode); // login | register | verify | forgot | reset | done
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    if (hasSession()) router.replace(dashboard);
  }, [router, dashboard]);

  const go = (m) => {
    setError("");
    setOtp("");
    setMode(m);
  };

  const attempt = async (key, fn) => {
    setError("");
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  const finishLogin = async () => {
    await login(email, password);
    router.replace(dashboard);
  };

  const onLogin = (e) => {
    e.preventDefault();
    attempt("login", async () => {
      try {
        await finishLogin();
      } catch (err) {
        if (!isUnverified(err)) throw err;
        // registered earlier but never entered the code: send a fresh one
        const res = await sendOtp(email).catch(() => null);
        setInfo(res?.message || fmt(t.codeSent, { email }));
        go("verify");
      }
    });
  };

  const onRegister = (e) => {
    e.preventDefault();
    if (password.length < 8) return setError(t.passwordTooShort);
    if (password !== confirm) return setError(t.passwordsDontMatch);
    attempt("register", async () => {
      await register({ name, email, password });
      const res = await sendOtp(email);
      setInfo(res?.message || fmt(t.codeSent, { email }));
      go("verify");
    });
  };

  const onVerify = (e) => {
    e.preventDefault();
    attempt("verify", async () => {
      await verifyOtp(email, otp);
      if (password) await finishLogin();
      else go("login");
    });
  };

  const onResend = () =>
    attempt("resend", async () => {
      const res = await sendOtp(email);
      setInfo(res?.message || t.newCodeSent);
    });

  const onForgot = (e) => {
    e?.preventDefault();
    attempt("forgot", async () => {
      const res = await forgotPassword(email);
      setInfo(res?.message || fmt(t.codeSentShort, { email }));
      go("reset");
    });
  };

  const onReset = (e) => {
    e.preventDefault();
    if (newPassword.length < 8) return setError(t.newPasswordTooShort);
    attempt("reset", async () => {
      await resetPassword(email, otp, newPassword);
      setPassword("");
      setNewPassword("");
      go("done");
    });
  };

  const onGoogle = (credential) =>
    attempt("google", async () => {
      await loginWithGoogle(credential);
      router.replace(dashboard);
    });

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-brand-50 to-white px-5 pb-20 pt-32 sm:pt-36">
      <div className="grid-pattern-light pointer-events-none absolute inset-0" />
      <div className="relative mx-auto grid max-w-5xl items-center gap-10 lg:grid-cols-[1fr_440px]">
        {/* pitch */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="hidden lg:block">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#f07e1a]">{t.eyebrow}</p>
          <h1 className="mt-3 font-display text-5xl leading-tight text-ink-900">
            {t.titleStart} <span className="text-gradient-brand">{t.titleHighlight}</span>
          </h1>
          <p className="mt-4 max-w-md text-lg text-ink-700/70">{t.text}</p>
          <ul className="mt-8 space-y-4">
            {[FileText, Briefcase, Globe2].map((Icon, i) => [Icon, t.perks[i]?.title, t.perks[i]?.text]).map(([Icon, title, text]) => (
              <li key={title} className="flex gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-brand-100"><Icon className="h-5 w-5" /></span>
                <span>
                  <span className="block font-semibold text-ink-900">{title}</span>
                  <span className="block text-sm text-ink-700/65">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </motion.div>

        {/* card */}
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE, delay: 0.1 }} className="rounded-[2rem] border border-brand-100 bg-white p-7 shadow-2xl shadow-brand-900/10 sm:p-9">
          <AnimatePresence mode="wait">
            {(mode === "login" || mode === "register") && (
              <motion.div key={mode} {...slide}>
                <div className="mb-6 grid grid-cols-2 rounded-xl bg-brand-50 p-1 text-sm font-semibold">
                  {["login", "register"].map((m) => (
                    <button key={m} type="button" onClick={() => go(m)} className={`relative rounded-lg py-2 transition-colors ${mode === m ? "text-white" : "text-ink-700/70 hover:text-ink-900"}`}>
                      {mode === m && <motion.span layoutId="cand-tab" className="absolute inset-0 rounded-lg bg-brand-600" />}
                      <span className="relative">{m === "login" ? t.signIn : t.createAccount}</span>
                    </button>
                  ))}
                </div>
                <h2 className="font-display text-3xl text-ink-900">{mode === "login" ? t.welcomeBack : t.join}</h2>
                <p className="mt-1 text-sm text-ink-700/65">{mode === "login" ? t.loginText : t.registerText}</p>

                <div className="relative mt-6">
                  <GoogleSignInButton onCredential={onGoogle} disabled={!!busy} locale={lang} label={t.google} />
                  {busy === "google" && <Overlay text={t.googleSigningIn} />}
                </div>
                <Divider text={t.orWithEmail} />

                <form onSubmit={mode === "login" ? onLogin : onRegister} className="space-y-4">
                  {mode === "register" && <IconInput icon={User} label={t.fullName} value={name} onChange={setName} autoComplete="name" minLength={2} maxLength={50} placeholder={t.fullNamePlaceholder} />}
                  <IconInput icon={Mail} label={t.email} type="email" value={email} onChange={setEmail} autoComplete="email" placeholder="you@example.com" />
                  <div>
                    {mode === "login" && (
                      <div className="mb-1.5 flex justify-end">
                        <button type="button" onClick={() => go("forgot")} className="text-xs font-semibold text-brand-500 hover:text-brand-700">{t.forgot}</button>
                      </div>
                    )}
                    <IconInput
                      icon={Lock}
                      label={mode === "login" ? t.password : t.passwordNew}
                      type={show ? "text" : "password"}
                      value={password}
                      onChange={setPassword}
                      autoComplete={mode === "login" ? "current-password" : "new-password"}
                      placeholder="••••••••"
                      trailing={
                        <button type="button" onClick={() => setShow((s) => !s)} className="grid h-9 w-9 place-items-center rounded-lg text-ink-700/50 hover:bg-brand-50" aria-label={show ? t.hidePassword : t.showPassword}>
                          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      }
                    />
                  </div>
                  {mode === "register" && <IconInput icon={Lock} label={t.confirmPassword} type={show ? "text" : "password"} value={confirm} onChange={setConfirm} autoComplete="new-password" placeholder="••••••••" />}
                  <ErrorText error={error} />
                  <Button type="submit" size="lg" className="group w-full" loading={busy === mode} disabled={!!busy}>
                    {mode === "login" ? t.signIn : t.createAccount} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Button>
                </form>
                {mode === "register" && (
                  <p className="mt-4 text-center text-xs text-ink-700/50">
                    {t.agreeStart} <Link href="/privacy-policy" className="underline">{t.privacyPolicy}</Link>
                    {t.agreeEnd}
                  </p>
                )}
              </motion.div>
            )}

            {mode === "verify" && (
              <motion.div key="verify" {...slide}>
                <BackLink onClick={() => go("login")} label={t.backToSignIn} />
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600"><MailCheck className="h-7 w-7" /></span>
                <h2 className="mt-5 font-display text-3xl text-ink-900">{t.checkEmail}</h2>
                <p className="mt-1 text-sm text-ink-700/65">{info} {t.codeValid}</p>
                <form onSubmit={onVerify} className="mt-6 space-y-4">
                  <OtpInput value={otp} onChange={setOtp} label={t.code} />
                  <ErrorText error={error} />
                  <Button type="submit" size="lg" className="w-full" loading={busy === "verify"} disabled={!!busy || otp.length !== 6}>{t.verify}</Button>
                  <button type="button" onClick={onResend} disabled={!!busy} className="w-full text-center text-xs font-semibold text-brand-500 hover:text-brand-700 disabled:opacity-50">
                    {busy === "resend" ? t.sending : t.resend}
                  </button>
                </form>
              </motion.div>
            )}

            {mode === "forgot" && (
              <motion.div key="forgot" {...slide}>
                <BackLink onClick={() => go("login")} label={t.backToSignIn} />
                <h2 className="font-display text-3xl text-ink-900">{t.resetTitle}</h2>
                <p className="mt-1 text-sm text-ink-700/65">{t.resetText}</p>
                <form onSubmit={onForgot} className="mt-6 space-y-4">
                  <IconInput icon={Mail} label={t.email} type="email" value={email} onChange={setEmail} autoComplete="email" placeholder="you@example.com" />
                  <ErrorText error={error} />
                  <Button type="submit" size="lg" className="w-full" loading={busy === "forgot"}>{t.sendCode}</Button>
                </form>
              </motion.div>
            )}

            {mode === "reset" && (
              <motion.div key="reset" {...slide}>
                <BackLink onClick={() => go("forgot")} label={t.changeEmail} />
                <h2 className="font-display text-3xl text-ink-900">{t.enterCode}</h2>
                <p className="mt-1 text-sm text-ink-700/65">{info}</p>
                <form onSubmit={onReset} className="mt-6 space-y-4">
                  <OtpInput value={otp} onChange={setOtp} label={t.code} />
                  <IconInput icon={KeyRound} label={t.newPassword} type="password" value={newPassword} onChange={setNewPassword} autoComplete="new-password" placeholder={t.atLeast8} />
                  <ErrorText error={error} />
                  <Button type="submit" size="lg" className="w-full" loading={busy === "reset"} disabled={!!busy || otp.length !== 6}>{t.setNewPassword}</Button>
                  <button type="button" onClick={onForgot} disabled={!!busy} className="w-full text-center text-xs font-semibold text-brand-500 hover:text-brand-700 disabled:opacity-50">{t.sendNewCode}</button>
                </form>
              </motion.div>
            )}

            {mode === "done" && (
              <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="py-6 text-center">
                <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-emerald-50 text-emerald-600"><CheckCircle2 className="h-8 w-8" /></span>
                <h2 className="mt-5 font-display text-3xl text-ink-900">{t.updatedTitle}</h2>
                <p className="mt-1 text-sm text-ink-700/65">{t.updatedText}</p>
                <Button className="mt-6" onClick={() => go("login")}>{t.backToSignIn}</Button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  );
}

function IconInput({ icon: Icon, label, value, onChange, trailing, ...props }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink-800">{label}</span>
      <span className="relative block">
        <Icon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-700/40" />
        <input
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`h-12 w-full rounded-xl border border-brand-100 bg-white pl-11 ${trailing ? "pr-12" : "pr-4"} text-sm text-ink-900 placeholder:text-ink-700/40 focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-100`}
          {...props}
        />
        {trailing && <span className="absolute right-1.5 top-1/2 -translate-y-1/2">{trailing}</span>}
      </span>
    </label>
  );
}

function OtpInput({ value, onChange, label }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink-800">{label}</span>
      <input
        required
        autoFocus
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
        placeholder="••••••"
        className="h-14 w-full rounded-xl border border-brand-100 bg-white text-center font-mono text-2xl tracking-[0.6em] text-ink-900 placeholder:text-ink-700/30 focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-100"
      />
    </label>
  );
}

function ErrorText({ error }) {
  return (
    <AnimatePresence>
      {error && (
        <motion.p role="alert" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

function Divider({ text }) {
  return (
    <div className="my-5 flex items-center gap-4 text-xs font-semibold uppercase tracking-[0.18em] text-ink-700/40">
      <span className="h-px flex-1 bg-brand-100" /> {text} <span className="h-px flex-1 bg-brand-100" />
    </div>
  );
}

function BackLink({ onClick, label }) {
  return (
    <button type="button" onClick={onClick} className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-500 hover:text-brand-700">
      <ArrowLeft className="h-4 w-4" /> {label}
    </button>
  );
}

function Overlay({ text }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center gap-2 rounded-xl bg-white/90 text-sm font-semibold text-ink-800">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" /> {text}
    </div>
  );
}
