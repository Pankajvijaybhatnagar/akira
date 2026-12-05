"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { UserRound, KeyRound, MonitorSmartphone, LogOut, Database, Laptop, Smartphone } from "lucide-react";
import { useAuth } from "@/components/admin/AuthProvider";
import { Avatar, Button, Card, Field, Skeleton, inputClass, timeAgo, useToast } from "@/components/admin/ui";
import { API_URL, changePassword, endSessions, listSessions, updateProfile } from "@/lib/admin-api";

export default function SettingsPage() {
  const { user, setUser, logout } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(user?.name || "");
  const [savingName, setSavingName] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwError, setPwError] = useState("");
  const [savingPw, setSavingPw] = useState(false);
  const [sessions, setSessions] = useState(null);
  const [endingAll, setEndingAll] = useState(false);

  const loadSessions = useCallback(() => {
    listSessions()
      .then((r) => setSessions(r.data || r.sessions || []))
      .catch(() => setSessions([]));
  }, []);
  useEffect(loadSessions, [loadSessions]);

  const signOut = async () => {
    await logout();
    router.replace("/login?next=/admin");
  };

  const onSaveProfile = async (e) => {
    e.preventDefault();
    setSavingName(true);
    try {
      const u = await updateProfile({ name: name.trim() });
      if (u) setUser(u);
      toast("Profile updated");
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setSavingName(false);
    }
  };

  const onChangePw = async (e) => {
    e.preventDefault();
    setPwError("");
    if (pw.next.length < 8) return setPwError("New password must be at least 8 characters.");
    if (pw.next !== pw.confirm) return setPwError("The new passwords don't match.");
    setSavingPw(true);
    try {
      await changePassword(user.email, pw.current, pw.next);
      toast("Password changed. Please sign in again.");
      // the API ends sessions after a password change
      await signOut();
    } catch (err) {
      setPwError(err.message);
      setSavingPw(false);
    }
  };

  const endOne = async (id) => {
    try {
      await endSessions({ session_id: id });
      toast("Device signed out");
      loadSessions();
    } catch (e) {
      toast(e.message, "error");
    }
  };

  const endOthers = async () => {
    setEndingAll(true);
    try {
      await endSessions({ all: true });
      toast("Signed out of all other devices");
      loadSessions();
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setEndingAll(false);
    }
  };

  const strength = passwordStrength(pw.next);

  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-3xl text-ink-900 sm:text-4xl">Settings</h1>
      <p className="mt-1 text-ink-700/70">Manage your profile, password and signed-in devices.</p>

      <Card className="mt-8 p-6 sm:p-8">
        <SectionTitle icon={UserRound} title="Profile" />
        <form onSubmit={onSaveProfile} className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-start">
          <Avatar name={user?.name || user?.email} image={user?.avatar} size={72} />
          <div className="flex-1 space-y-4">
            <Field label="Display name">
              <input required minLength={2} maxLength={50} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
            </Field>
            <Field label="Email" hint="Ask a super admin to change your sign-in email.">
              <input value={user?.email || ""} disabled className={`${inputClass} bg-brand-50/60 text-ink-700/70`} />
            </Field>
            <div className="flex items-center gap-3">
              <Button type="submit" loading={savingName} disabled={!name.trim() || name === user?.name}>Save changes</Button>
              <span className="text-xs text-ink-700/50">Role: {user?.role === "superadmin" ? "Super admin" : "Admin"}</span>
            </div>
          </div>
        </form>
      </Card>

      <Card className="mt-6 p-6 sm:p-8">
        <SectionTitle icon={KeyRound} title="Password" />
        <p className="mt-3 text-sm text-ink-700/60">Signed up with Google and never set a password? Use <b>Forgot password</b> on the sign-in page to create one.</p>
        <form onSubmit={onChangePw} className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Current password">
              <input type="password" required value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} className={inputClass} autoComplete="current-password" />
            </Field>
          </div>
          <Field label="New password">
            <input type="password" required value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} className={inputClass} autoComplete="new-password" />
          </Field>
          <Field label="Confirm new password">
            <input type="password" required value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} className={inputClass} autoComplete="new-password" />
          </Field>
          {pw.next && (
            <div className="sm:col-span-2">
              <div className="flex gap-1.5">
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className="h-1.5 flex-1 rounded-full transition-colors" style={{ background: i < strength.score ? strength.color : "#e6e9f6" }} />
                ))}
              </div>
              <p className="mt-1.5 text-xs text-ink-700/60">Strength: <b className="text-ink-800">{strength.label}</b></p>
            </div>
          )}
          {pwError && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 sm:col-span-2">{pwError}</p>}
          <div className="sm:col-span-2">
            <Button type="submit" loading={savingPw}>Update password</Button>
            <span className="ml-3 text-xs text-ink-700/50">You&apos;ll be asked to sign in again.</span>
          </div>
        </form>
      </Card>

      <Card className="mt-6 p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionTitle icon={MonitorSmartphone} title="Signed-in devices" />
          {sessions?.length > 1 && (
            <Button variant="secondary" size="sm" onClick={endOthers} loading={endingAll}>Sign out other devices</Button>
          )}
        </div>
        <div className="mt-5">
          {!sessions ? (
            <div className="space-y-2">{[0, 1].map((k) => <Skeleton key={k} className="h-14 w-full" />)}</div>
          ) : sessions.length === 0 ? (
            <p className="text-sm text-ink-700/55">No device information available.</p>
          ) : (
            <ul className="divide-y divide-brand-100 rounded-xl border border-brand-100">
              {sessions.map((s) => {
                const label = [s.browser, s.device_os || s.os, s.device_model || s.device_type].filter(Boolean).join(" · ") || s.user_agent || "Unknown device";
                const mobile = /mobile|android|iphone|ios/i.test(`${s.device_type} ${s.device_os} ${s.user_agent}`);
                const Icon = mobile ? Smartphone : Laptop;
                return (
                  <li key={s.id} className="flex items-center gap-3 px-4 py-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-500"><Icon className="h-4 w-4" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink-900">
                        {label}
                        {s.is_current && <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">This device</span>}
                      </p>
                      <p className="text-xs text-ink-700/50">
                        {s.ip_address && `${s.ip_address} · `}
                        {s.last_used_at || s.updated_at ? `Active ${timeAgo(s.last_used_at || s.updated_at)}` : s.created_at ? `Signed in ${timeAgo(s.created_at)}` : ""}
                      </p>
                    </div>
                    {!s.is_current && (
                      <Button variant="ghost" size="sm" onClick={() => endOne(s.id)}>Sign out</Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Card>

      <Card className="mt-6 p-6 sm:p-8">
        <SectionTitle icon={Database} title="Connection" />
        <p className="mt-4 text-sm text-ink-700/70">
          Connected to <code className="break-all rounded bg-brand-50 px-1.5 py-0.5 text-ink-900">{API_URL}</code>
        </p>
        <Button variant="danger-ghost" className="mt-5" onClick={signOut}>
          <LogOut className="h-4 w-4" /> Sign out
        </Button>
      </Card>
    </div>
  );
}

function SectionTitle({ icon: Icon, title }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon className="h-5 w-5" /></span>
      <h2 className="font-display text-xl text-ink-900">{title}</h2>
    </div>
  );
}

function passwordStrength(p) {
  let score = 0;
  if (p.length >= 8) score++;
  if (p.length >= 12) score++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) score++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) score++;
  const levels = [
    { label: "Too weak", color: "#dc2626" },
    { label: "Weak", color: "#dc2626" },
    { label: "Fair", color: "#f07e1a" },
    { label: "Good", color: "#3e4f9e" },
    { label: "Strong", color: "#059669" },
  ];
  return { score, ...levels[score] };
}
