"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "@/components/LocaleLink";
import { AnimatePresence, motion } from "motion/react";
import { Mail, Lock, User, Eye, EyeOff, ArrowRight, ArrowLeft, CheckCircle2, KeyRound, FileText, Briefcase, Globe2, MailCheck, ShieldCheck, UserRound, LogOut } from "lucide-react";
import GoogleSignInButton from "@/components/admin/GoogleSignInButton";
import { Avatar, Button } from "@/components/admin/ui";
import {
  adoptSession,
  currentTokens,
  forgotPassword,
  hasSession,
  isUnverified,
  login,
  loginWithGoogle,
  logout,
  register,
  resetPassword,
  sendOtp,
  verifyOtp,
} from "@/lib/candidate-api";
import * as admin from "@/lib/admin-api";
import { useLocale, useLocalePath, useT } from "@/i18n/LocaleProvider";
import { fmt } from "@/i18n/format";

const EASE = [0.22, 1, 0.36, 1];
const slide = { initial: { opacity: 0, x: 16 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -16 }, transition: { duration: 0.3 } };

/*
 * The one sign-in page (/login) for candidates and the Akira team. `initialMode`: "login" | "register".
 * After sign-in the account's role decides where it goes:
 *   user              -> candidate dashboard, straight away
 *   admin, superadmin -> a choice: admin panel or candidate area (or straight to ?next=/admin… when the
 *                        admin panel sent them here)
 */
export default function CandidateAuth({ initialMode = "login" }) {
  const router = useRouter();
  const t = useT().candidate.auth;
  const lang = useLocale();
  const href = useLocalePath();
  const dashboard = href("/candidate");
  const [mode, setMode] = useState(initialMode); // login | register | verify | forgot | reset | done | choose
  const [checking, setChecking] = useState(true); // looking for an existing session before showing the form
  const [user, setUser] = useState(null); // signed-in admin, for the chooser
  const nextRef = useRef(null); // "/admin/…" when the admin panel sent the visitor here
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

  const go = (m) => {
    setError("");
    setOtp("");
    setMode(m);
  };

  /** Send a signed-in account where its role belongs. */
  const route = (u) => {
    if (!admin.isAdmin(u)) return router.replace(dashboard);
    admin.adoptSession(currentTokens()); // the same sign-in opens the admin panel
    if (nextRef.current) return router.replace(nextRef.current);
    setUser(u);
    go("choose");
  };

  // Already signed in? Skip the form.
  useEffect(() => {
    const next = new URLSearchParams(window.location.search).get("next");
    nextRef.current = next && /^\/admin(\/[\w\-/]*)?$/.test(next) ? next : null;
    let alive = true;
    (async () => {
      const staff = admin.hasSession() ? await admin.getMe().catch(() => null) : null;
      if (!alive) return;
      if (staff) {
        route(staff);
        setChecking(false);
      } else if (hasSession()) router.replace(dashboard);
      else setChecking(false);
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on arrival
  }, []);

  const openAdmin = () => {
    setBusy("admin");
    if (!admin.hasSession()) admin.adoptSession(currentTokens());
    router.push("/admin");
  };

  const openCandidate = () => {
    setBusy("candidate");
    if (!hasSession()) adoptSession(admin.currentTokens());
    router.push(dashboard);
  };

  const onSignOut = () =>
    attempt("signout", async () => {
      await (hasSession() ? logout() : admin.logout());
      setUser(null);
      setPassword("");
      go("login");
    });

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

  const finishLogin = async () => route(await login(email, password));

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
      route(await loginWithGoogle(credential));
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
            {checking && (
              <motion.div key="checking" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex min-h-[22rem] flex-col items-center justify-center gap-4 text-sm font-medium text-ink-700/60" role="status">
                <span className="h-8 w-8 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
                {t.checking}
              </motion.div>
            )}

            {!checking && mode === "choose" && user && (
              <motion.div key="choose" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35, ease: EASE }}>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#f07e1a]">{t.chooseEyebrow}</p>
                <h2 className="mt-2 font-display text-3xl text-ink-900">{t.chooseTitle}</h2>
                <p className="mt-1 text-sm text-ink-700/65">{t.chooseText}</p>

                <div className="mt-6 flex items-center gap-3 rounded-2xl bg-brand-50 p-3">
                  <Avatar name={user.name || user.email} image={user.avatar} size={44} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-700/50">{t.signedInAs}</p>
                    <p className="truncate text-sm font-semibold text-ink-900">{user.name || user.email}</p>
                    {user.name && <p className="truncate text-xs text-ink-700/60">{user.email}</p>}
                  </div>
                  <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-brand-600 ring-1 ring-brand-100">{t.roles?.[user.role] || user.role}</span>
                </div>

                <div className="mt-5 space-y-3">
                  <Choice icon={ShieldCheck} title={t.adminPanel} text={t.adminPanelText} onClick={openAdmin} loading={busy === "admin"} disabled={!!busy} primary />
                  <Choice icon={UserRound} title={t.candidateArea} text={t.candidateAreaText} onClick={openCandidate} loading={busy === "candidate"} disabled={!!busy} />
                </div>

                <ErrorText error={error} />
                <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-ink-700/55">
                  {t.notYou}
                  <button type="button" onClick={onSignOut} disabled={!!busy} className="inline-flex items-center gap-1 font-semibold text-brand-500 hover:text-brand-700 disabled:opacity-50">
                    <LogOut className="h-3.5 w-3.5" /> {t.signOut}
                  </button>
                </p>
              </motion.div>
            )}

            {!checking && (mode === "login" || mode === "register") && (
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
                {mode === "login" && <p className="mt-5 text-center text-xs text-ink-700/50">{t.teamNote}</p>}
                {mode === "register" && (
                  <p className="mt-4 text-center text-xs text-ink-700/50">
                    {t.agreeStart} <Link href="/privacy-policy" className="underline">{t.privacyPolicy}</Link>
                    {t.agreeEnd}
                  </p>
                )}
              </motion.div>
            )}

            {!checking && mode === "verify" && (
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

            {!checking && mode === "forgot" && (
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

            {!checking && mode === "reset" && (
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

            {!checking && mode === "done" && (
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

function Choice({ icon: Icon, title, text, onClick, loading, disabled, primary }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`group flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition-all focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-100 disabled:cursor-not-allowed disabled:opacity-60 ${
        primary
          ? "border-brand-600 bg-brand-600 text-white shadow-lg shadow-brand-600/25 hover:bg-brand-700"
          : "border-brand-100 bg-white text-ink-900 hover:border-brand-300 hover:shadow-md"
      }`}
    >
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${primary ? "bg-white/15" : "bg-brand-50 text-brand-600"}`}>
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className={`block text-xs ${primary ? "text-white/75" : "text-ink-700/60"}`}>{text}</span>
      </span>
      {loading ? (
        <span className={`h-4 w-4 shrink-0 animate-spin rounded-full border-2 ${primary ? "border-white/30 border-t-white" : "border-brand-200 border-t-brand-600"}`} />
      ) : (
        <ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-1" />
      )}
    </button>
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
