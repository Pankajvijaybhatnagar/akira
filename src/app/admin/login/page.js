"use client";

import { useEffect, useState } from "react";
import Image from "next/image"; 
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import { Eye, EyeOff, Mail, Lock, ArrowRight, ArrowLeft, ShieldCheck, Sparkles, CheckCircle2, KeyRound } from "lucide-react";
import Globe from "@/components/motion/Globe";
import { useAuth } from "@/components/admin/AuthProvider";
import GoogleSignInButton from "@/components/admin/GoogleSignInButton";
import { Button, cx } from "@/components/admin/ui";
import { forgotPassword, resetPassword } from "@/lib/admin-api";

const EASE = [0.22, 1, 0.36, 1];

export default function AdminLoginPage() {
  const router = useRouter();
  const { user, loading, login, loginWithGoogle } = useAuth();
  const [mode, setMode] = useState("login"); // login | forgot | reset | done
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [info, setInfo] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(null); // "password" | "google" | "reset"
  const [error, setError] = useState("");

  useEffect(() => {
    if (!loading && user) router.replace("/admin");
  }, [loading, user, router]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy("password");
    try {
      await login(email, password);
      router.replace("/admin");
    } catch (err) {
      setError(err.message);
      setBusy(null);
    }
  };

  const onGoogle = async (credential) => {
    setError("");
    setBusy("google");
    try {
      await loginWithGoogle(credential);
      router.replace("/admin");
    } catch (err) {
      setError(err.message);
      setBusy(null);
    }
  };

  // Forgot password, step 1: email a code
  const onForgot = async (e) => {
    e?.preventDefault();
    setError("");
    setBusy("reset");
    try {
      const res = await forgotPassword(email);
      setInfo(res.message || `We've emailed a code to ${email}.`);
      setMode("reset");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  };

  // Forgot password, step 2: code + new password
  const onReset = async (e) => {
    e.preventDefault();
    setError("");
    if (newPassword.length < 8) return setError("Your new password must be at least 8 characters.");
    setBusy("reset");
    try {
      await resetPassword(email, otp, newPassword);
      setPassword("");
      setOtp("");
      setNewPassword("");
      setMode("done");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex min-h-dvh bg-white">
      {/* ---------- brand side ---------- */}
      <aside className="relative hidden w-[46%] overflow-hidden bg-ink-950 lg:flex lg:flex-col">
        <div className="grid-pattern absolute inset-0" />
        <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -right-20 h-[28rem] w-[28rem] rounded-full bg-[#f07e1a]/15 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3 p-10">
          <span className="rounded-xl bg-white px-3 py-2 shadow-lg">
            <Image src="/brand/akira-logo.png" alt="Akira Consulting" width={632} height={548} className="h-9 w-auto" priority />
          </span>
          <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-brand-200">
            Admin
          </span>
        </div>

        <div className="relative z-10 flex flex-1 items-center justify-center px-10">
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.2, ease: EASE }} className="w-full max-w-[440px]">
            <Globe />
          </motion.div>
        </div>

        <div className="relative z-10 p-10 pt-0">
          <motion.h2 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.8, ease: EASE }} className="font-display text-4xl leading-tight text-white">
            Every enquiry, <span className="text-gradient-light">one place.</span>
          </motion.h2>
          <p className="mt-3 max-w-md text-white/60">Track contact requests from India, Japan and around the world, reply faster and keep your team in sync.</p>
          <div className="mt-8 flex gap-6 text-sm text-white/70">
            <span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#f07e1a]" /> Secure sign-in</span>
            <span className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-[#f07e1a]" /> Real-time inbox</span>
          </div>
        </div>
      </aside>

      {/* ---------- form side ---------- */}
      <main className="relative flex flex-1 items-center justify-center px-5 py-10 sm:px-10">
        <div className="grid-pattern-light pointer-events-none absolute inset-0" />
        <Link href="/" className="absolute left-5 top-5 inline-flex items-center gap-1.5 text-sm font-medium text-ink-700/70 hover:text-ink-900 sm:left-8 sm:top-8">
          <ArrowLeft className="h-4 w-4" /> Back to website
        </Link>

        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="relative w-full max-w-[420px]">
          <Image src="/brand/akira-logo.png" alt="Akira Consulting" width={632} height={548} className="mb-8 h-14 w-auto lg:hidden" priority />

          <AnimatePresence mode="wait">
            {mode === "login" && (
              <motion.div key="login" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }} transition={{ duration: 0.3 }}>
                <h1 className="font-display text-4xl text-ink-900">Welcome back</h1>
                <p className="mt-2 text-ink-700/70">Sign in to the Akira Consulting admin panel.</p>

                <div className="relative mt-8">
                  <GoogleSignInButton onCredential={onGoogle} disabled={!!busy} />
                  {busy === "google" && (
                    <div className="absolute inset-0 flex items-center justify-center gap-2 rounded-xl bg-white/90 text-sm font-semibold text-ink-800">
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" /> Signing in with Google…
                    </div>
                  )}
                </div>

                <div className="my-6 flex items-center gap-4 text-xs font-semibold uppercase tracking-[0.18em] text-ink-700/40">
                  <span className="h-px flex-1 bg-brand-100" /> or with email <span className="h-px flex-1 bg-brand-100" />
                </div>

                <form onSubmit={onSubmit} className="space-y-4">
                  <IconInput icon={Mail} type="email" autoComplete="username" placeholder="you@akiraconsulting.jp" value={email} onChange={setEmail} label="Email" />
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label htmlFor="password" className="text-sm font-semibold text-ink-800">Password</label>
                      <button type="button" onClick={() => { setMode("forgot"); setError(""); }} className="text-xs font-semibold text-brand-500 hover:text-brand-700">
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-700/40" />
                      <input
                        id="password"
                        type={show ? "text" : "password"}
                        required
                        autoComplete="current-password"
                        placeholder="••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="h-12 w-full rounded-xl border border-brand-100 bg-white pl-11 pr-12 text-sm text-ink-900 placeholder:text-ink-700/40 focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-100"
                      />
                      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-ink-700/50 hover:bg-brand-50 hover:text-ink-800" aria-label={show ? "Hide password" : "Show password"}>
                        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <ErrorText error={error} />

                  <Button type="submit" size="lg" className="group w-full" loading={busy === "password"} disabled={!!busy}>
                    Sign in <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Button>
                </form>

              </motion.div>
            )}

            {mode === "forgot" && (
              <motion.div key="forgot" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.3 }}>
                <button onClick={() => setMode("login")} className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-500 hover:text-brand-700">
                  <ArrowLeft className="h-4 w-4" /> Back to sign in
                </button>
                <h1 className="font-display text-4xl text-ink-900">Reset password</h1>
                <p className="mt-2 text-ink-700/70">Enter your email and we&apos;ll send you a code to set a new password.</p>
                <form onSubmit={onForgot} className="mt-8 space-y-4">
                  <IconInput icon={Mail} type="email" autoComplete="username" placeholder="you@akiraconsulting.jp" value={email} onChange={setEmail} label="Email" />
                  <ErrorText error={error} />
                  <Button type="submit" size="lg" className="w-full" loading={busy === "reset"}>Send code</Button>
                </form>
              </motion.div>
            )}

            {mode === "reset" && (
              <motion.div key="reset" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.3 }}>
                <button onClick={() => { setMode("forgot"); setError(""); }} className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-500 hover:text-brand-700">
                  <ArrowLeft className="h-4 w-4" /> Change email
                </button>
                <h1 className="font-display text-4xl text-ink-900">Enter your code</h1>
                <p className="mt-2 text-ink-700/70">{info}</p>
                <form onSubmit={onReset} className="mt-8 space-y-4">
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold text-ink-800">6-digit code</span>
                    <input
                      required
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      pattern="[0-9]{6}"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                      placeholder="••••••"
                      className="h-14 w-full rounded-xl border border-brand-100 bg-white text-center font-mono text-2xl tracking-[0.6em] text-ink-900 placeholder:text-ink-700/30 focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-100"
                    />
                  </label>
                  <IconInput icon={KeyRound} type="password" autoComplete="new-password" placeholder="At least 8 characters" value={newPassword} onChange={setNewPassword} label="New password" minLength={8} />
                  <ErrorText error={error} />
                  <Button type="submit" size="lg" className="w-full" loading={busy === "reset"}>Set new password</Button>
                  <button type="button" onClick={onForgot} disabled={!!busy} className="w-full text-center text-xs font-semibold text-brand-500 hover:text-brand-700 disabled:opacity-50">
                    Didn&apos;t get it? Send a new code
                  </button>
                </form>
              </motion.div>
            )}

            {mode === "done" && (
              <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="text-center">
                <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-8 w-8" />
                </span>
                <h1 className="mt-6 font-display text-3xl text-ink-900">Password updated</h1>
                <p className="mt-2 text-ink-700/70">You can now sign in with your new password.</p>
                <Button className="mt-8" onClick={() => setMode("login")}>Back to sign in</Button>
              </motion.div>
            )}
          </AnimatePresence>

          <p className="mt-10 text-center text-xs text-ink-700/50">Only authorised Akira Consulting team members can access this area.</p>
        </motion.div>
      </main>
    </div>
  );
}

function IconInput({ icon: Icon, label, value, onChange, ...props }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink-800">{label}</span>
      <span className="relative block">
        <Icon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-700/40" />
        <input
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-12 w-full rounded-xl border border-brand-100 bg-white pl-11 pr-4 text-sm text-ink-900 placeholder:text-ink-700/40 focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-100"
          {...props}
        />
      </span>
    </label>
  );
}

function ErrorText({ error }) {
  return (
    <AnimatePresence>
      {error && (
        <motion.p role="alert" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className={cx("overflow-hidden rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700")}>
          {error}
        </motion.p>
      )}
    </AnimatePresence>
  );
}

