"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "@/components/LocaleLink";
import { motion } from "motion/react";
import { LogOut, FileText, UserRound, Briefcase, SlidersHorizontal, KeyRound, X, Check, Mail, CalendarDays } from "lucide-react";
import ResumeCard from "@/components/candidate/ResumeCard";
import { Avatar, Button, Field, Select, Skeleton, inputClass, useToast } from "@/components/admin/ui";
import { OPTION_LABELS, optionLabel, toDate } from "@/lib/api-core";
import { changePassword, getProfile, getProfileOptions, logout, updateProfile } from "@/lib/candidate-api";
import { useLocale, useLocalePath, useT } from "@/i18n/LocaleProvider";
import { fmt } from "@/i18n/format";

const EASE = [0.22, 1, 0.36, 1];

const SECTIONS = {
  personal: ["name", "phone", "dob", "address", "city", "state", "country"],
  professional: ["headline", "current_job_title", "current_company", "total_experience", "highest_qualification", "skills", "summary", "linkedin_url", "portfolio_url"],
  preferences: ["job_seeking_status", "notice_period", "current_salary", "expected_salary", "salary_currency", "preferred_job_type", "preferred_work_mode", "preferred_locations", "willing_to_relocate"],
};
const NUMERIC = ["total_experience", "current_salary", "expected_salary"];

export default function CandidateDashboard() {
  const router = useRouter();
  const t = useT().candidate.dashboard;
  const F = t.fields;
  const lang = useLocale();
  const href = useLocalePath();
  const loginPath = href("/login");
  const [profile, setProfile] = useState(null);
  const [options, setOptions] = useState({});
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    getProfile()
      .then((p) => {
        if (!alive) return;
        if (!p) return router.replace(loginPath);
        setProfile(p);
      })
      .catch((e) => alive && setError(e.message));
    getProfileOptions().then((o) => alive && setOptions(o || {})).catch(() => {});
    return () => {
      alive = false;
    };
  }, [router, loginPath]);

  const onLogout = async () => {
    await logout();
    router.replace(loginPath);
  };

  if (error) {
    return (
      <Shell>
        <div className="rounded-2xl bg-red-50 p-6 text-red-700">
          {error} <button onClick={() => location.reload()} className="ml-2 font-semibold underline">{t.tryAgain}</button>
        </div>
      </Shell>
    );
  }

  if (!profile) {
    return (
      <Shell>
        <Skeleton className="h-40 w-full rounded-3xl" />
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-72 lg:col-span-1" />
          <Skeleton className="h-72 lg:col-span-2" />
        </div>
      </Shell>
    );
  }

  const optionsFor = (field) => {
    const vals = options[field];
    const list = Array.isArray(vals) ? vals : vals && typeof vals === "object" ? Object.keys(vals) : Object.keys(OPTION_LABELS[field] || {});
    return list.map((v) => ({ value: v, label: t.options?.[field]?.[v] || optionLabel(field, v) }));
  };
  const joined = toDate(profile.joined_at);

  return (
    <Shell>
      {/* header */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }} className="relative overflow-hidden rounded-3xl bg-ink-950 p-5 sm:rounded-[2rem] sm:p-8">
        <div className="grid-pattern absolute inset-0" />
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#f07e1a]/25 blur-3xl" />
        {/* phones: who you are on top, progress + sign out below; desktop: one row */}
        <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:gap-6">
          <div className="flex min-w-0 flex-1 items-center gap-4 sm:gap-5">
            <Avatar name={profile.name || profile.email} image={profile.avatar} size={56} className="shrink-0 ring-4 ring-white/10 sm:hidden" />
            <Avatar name={profile.name || profile.email} image={profile.avatar} size={64} className="hidden shrink-0 ring-4 ring-white/10 sm:grid" />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-white/60">{t.welcomeBack}</p>
              <h1 className="break-words font-display text-2xl leading-tight text-white sm:text-3xl">{profile.name || t.yourProfile}</h1>
              <div className="mt-1.5 flex flex-col gap-1 text-sm text-white/60 sm:flex-row sm:flex-wrap sm:gap-x-4">
                <span className="flex min-w-0 items-center gap-1.5" title={profile.email}>
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{profile.email}</span>
                </span>
                {joined && !isNaN(joined) && (
                  <span className="flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                    {fmt(t.joined, { date: joined.toLocaleDateString(lang === "ja" ? "ja-JP" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) })}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-stretch gap-3 md:shrink-0 md:items-center">
            <CompletionRing value={profile.profile_completion ?? 0} t={t} className="min-w-0 flex-1 md:flex-none" />
            <button
              onClick={onLogout}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-white/10 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/20 md:h-10 md:rounded-xl"
            >
              <LogOut className="h-4 w-4" /> {t.signOut}
            </button>
          </div>
        </div>
      </motion.div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-1">
          <Panel icon={FileText} title={t.resume} subtitle={t.resumeSubtitle}>
            <ResumeCard resume={profile.resume} onChange={(resume) => setProfile((p) => ({ ...p, resume }))} />
          </Panel>
          <Panel icon={KeyRound} title={t.password}>
            <PasswordForm email={profile.email} t={t.passwordForm} />
          </Panel>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <SectionForm
            icon={UserRound}
            title={t.personal}
            t={t}
            fields={SECTIONS.personal}
            profile={profile}
            onSaved={setProfile}
            render={(f, set) => (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={F.name}><input required minLength={2} maxLength={50} value={f.name} onChange={set("name")} className={inputClass} /></Field>
                <Field label={F.phone}><input type="tel" maxLength={20} value={f.phone} onChange={set("phone")} className={inputClass} placeholder={F.phonePlaceholder} /></Field>
                <Field label={F.dob}><input type="date" value={f.dob} onChange={set("dob")} className={inputClass} /></Field>
                <Field label={F.city}><input value={f.city} onChange={set("city")} className={inputClass} /></Field>
                <Field label={F.state}><input value={f.state} onChange={set("state")} className={inputClass} /></Field>
                <Field label={F.country}><input value={f.country} onChange={set("country")} className={inputClass} /></Field>
                <div className="sm:col-span-2"><Field label={F.address}><input value={f.address} onChange={set("address")} className={inputClass} /></Field></div>
              </div>
            )}
          />

          <SectionForm
            icon={Briefcase}
            title={t.professional}
            t={t}
            fields={SECTIONS.professional}
            profile={profile}
            onSaved={setProfile}
            render={(f, set, setValue) => (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2"><Field label={F.headline} hint={F.headlineHint}><input maxLength={150} value={f.headline} onChange={set("headline")} className={inputClass} /></Field></div>
                <Field label={F.jobTitle}><input maxLength={150} value={f.current_job_title} onChange={set("current_job_title")} className={inputClass} /></Field>
                <Field label={F.company}><input maxLength={150} value={f.current_company} onChange={set("current_company")} className={inputClass} /></Field>
                <Field label={F.experience}><input type="number" min={0} max={60} step={0.5} value={f.total_experience} onChange={set("total_experience")} className={inputClass} /></Field>
                <Field label={F.qualification}><input maxLength={150} value={f.highest_qualification} onChange={set("highest_qualification")} className={inputClass} /></Field>
                <div className="sm:col-span-2"><Field label={F.skills} hint={F.skillsHint}><TagInput value={f.skills} onChange={(v) => setValue("skills", v)} t={t} /></Field></div>
                <div className="sm:col-span-2"><Field label={F.summary}><textarea rows={4} maxLength={3000} value={f.summary} onChange={set("summary")} className={`${inputClass} resize-y`} /></Field></div>
                <Field label={F.linkedin}><input type="url" value={f.linkedin_url} onChange={set("linkedin_url")} className={inputClass} placeholder="https://linkedin.com/in/…" /></Field>
                <Field label={F.portfolio}><input type="url" value={f.portfolio_url} onChange={set("portfolio_url")} className={inputClass} placeholder="https://…" /></Field>
              </div>
            )}
          />

          <SectionForm
            icon={SlidersHorizontal}
            title={t.preferences}
            t={t}
            fields={SECTIONS.preferences}
            profile={profile}
            onSaved={setProfile}
            render={(f, set, setValue) => (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={F.jobStatus}><OptionSelect value={f.job_seeking_status} onChange={set("job_seeking_status")} options={optionsFor("job_seeking_status")} empty={t.notSpecified} /></Field>
                <Field label={F.notice}><OptionSelect value={f.notice_period} onChange={set("notice_period")} options={optionsFor("notice_period")} empty={t.notSpecified} /></Field>
                <Field label={F.jobType}><OptionSelect value={f.preferred_job_type} onChange={set("preferred_job_type")} options={optionsFor("preferred_job_type")} empty={t.notSpecified} /></Field>
                <Field label={F.workMode}><OptionSelect value={f.preferred_work_mode} onChange={set("preferred_work_mode")} options={optionsFor("preferred_work_mode")} empty={t.notSpecified} /></Field>
                <Field label={F.currentSalary}><input type="number" min={0} value={f.current_salary} onChange={set("current_salary")} className={inputClass} /></Field>
                <Field label={F.expectedSalary}><input type="number" min={0} value={f.expected_salary} onChange={set("expected_salary")} className={inputClass} /></Field>
                <Field label={F.currency}><input maxLength={3} value={f.salary_currency} onChange={(e) => setValue("salary_currency", e.target.value.toUpperCase())} className={`${inputClass} uppercase`} placeholder={F.currencyPlaceholder} /></Field>
                <Field label={F.relocate}>
                  <Select value={f.willing_to_relocate} onChange={set("willing_to_relocate")}>
                    <option value="">{t.notSpecified}</option>
                    <option value="true">{t.yes}</option>
                    <option value="false">{t.no}</option>
                  </Select>
                </Field>
                <div className="sm:col-span-2"><Field label={F.locations}><input maxLength={255} value={f.preferred_locations} onChange={set("preferred_locations")} className={inputClass} placeholder={F.locationsPlaceholder} /></Field></div>
              </div>
            )}
          />
        </div>
      </div>
    </Shell>
  );
}

function Shell({ children }) {
  return (
    <section className="relative min-h-[80vh] bg-gradient-to-b from-brand-50 to-white px-4 pb-20 pt-28 sm:px-6 sm:pt-32">
      <div className="mx-auto max-w-6xl">{children}</div>
    </section>
  );
}

function Panel({ icon: Icon, title, subtitle, children, action }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }} className="rounded-3xl border border-brand-100 bg-white p-6 shadow-sm shadow-brand-900/5 sm:p-7">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon className="h-5 w-5" /></span>
          <div>
            <h2 className="font-display text-xl text-ink-900">{title}</h2>
            {subtitle && <p className="text-xs text-ink-700/55">{subtitle}</p>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </motion.div>
  );
}

const toForm = (profile, fields) =>
  Object.fromEntries(
    fields.map((k) => {
      const v = profile[k];
      if (k === "skills") return [k, Array.isArray(v) ? v : v ? String(v).split(",").map((s) => s.trim()).filter(Boolean) : []];
      if (k === "willing_to_relocate") return [k, v === true || v === 1 || v === "1" ? "true" : v === false || v === 0 || v === "0" ? "false" : ""];
      if (k === "dob") return [k, v ? String(v).slice(0, 10) : ""];
      return [k, v ?? ""];
    }),
  );

function toPayload(form) {
  const out = {};
  for (const [k, v] of Object.entries(form)) {
    if (k === "skills") out[k] = v;
    else if (k === "willing_to_relocate") out[k] = v === "" ? null : v === "true";
    else if (NUMERIC.includes(k)) out[k] = v === "" ? null : Number(v);
    else out[k] = typeof v === "string" ? (v.trim() === "" ? null : v.trim()) : v;
  }
  return out;
}

function SectionForm({ icon, title, fields, profile, onSaved, render, t }) {
  const toast = useToast();
  const [form, setForm] = useState(() => toForm(profile, fields));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const initial = JSON.stringify(toForm(profile, fields));
  const dirty = JSON.stringify(form) !== initial;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const setValue = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const updated = await updateProfile(toPayload(form));
      if (updated) {
        onSaved(updated);
        setForm(toForm(updated, fields));
      }
      toast(fmt(t.saved, { title }));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel
      icon={icon}
      title={title}
      action={dirty && <span className="rounded-full bg-[#fff1e5] px-2.5 py-1 text-[11px] font-semibold text-[#b85500]">{t.unsaved}</span>}
    >
      <form onSubmit={submit}>
        {render(form, set, setValue)}
        {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          {dirty && <Button type="button" variant="ghost" onClick={() => setForm(toForm(profile, fields))}>{t.discard}</Button>}
          <Button type="submit" loading={saving} disabled={!dirty}>
            {!saving && <Check className="h-4 w-4" />} {t.save}
          </Button>
        </div>
      </form>
    </Panel>
  );
}

function OptionSelect({ value, onChange, options, empty }) {
  return (
    <Select value={value || ""} onChange={onChange}>
      <option value="">{empty}</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </Select>
  );
}

function TagInput({ value = [], onChange, t }) {
  const [text, setText] = useState("");
  const add = (raw) => {
    const parts = raw.split(",").map((s) => s.trim().slice(0, 50)).filter(Boolean);
    if (!parts.length) return;
    const next = [...value];
    for (const p of parts) if (!next.some((x) => x.toLowerCase() === p.toLowerCase()) && next.length < 50) next.push(p);
    onChange(next);
    setText("");
  };
  return (
    <div className="flex min-h-12 flex-wrap items-center gap-1.5 rounded-xl border border-brand-100 bg-white px-2 py-1.5 focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-100">
      {value.map((s) => (
        <span key={s} className="inline-flex items-center gap-1 rounded-lg bg-brand-50 py-1 pl-2.5 pr-1 text-sm font-medium text-brand-600">
          {s}
          <button type="button" onClick={() => onChange(value.filter((x) => x !== s))} className="grid h-5 w-5 place-items-center rounded hover:bg-brand-100" aria-label={fmt(t.removeSkill, { skill: s })}>
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
      <input
        value={text}
        onChange={(e) => (e.target.value.endsWith(",") ? add(e.target.value) : setText(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add(text);
          } else if (e.key === "Backspace" && !text && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={() => add(text)}
        placeholder={value.length ? "" : t.skillsPlaceholder}
        aria-label={t.addSkill}
        className="min-w-[120px] flex-1 bg-transparent px-1.5 py-1 text-sm text-ink-900 placeholder:text-ink-700/40 focus:outline-none"
      />
    </div>
  );
}

function CompletionRing({ value, t, className = "" }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className={`flex items-center gap-3 rounded-2xl bg-white/10 px-3 py-2.5 sm:px-4 ${className}`} title={t.completionTitle}>
      <svg viewBox="0 0 64 64" className="h-12 w-12 shrink-0 -rotate-90 sm:h-16 sm:w-16" aria-hidden="true">
        <circle cx="32" cy="32" r={r} stroke="rgba(255,255,255,0.15)" strokeWidth="6" fill="none" />
        <motion.circle
          cx="32"
          cy="32"
          r={r}
          stroke="#f07e1a"
          strokeWidth="6"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (pct / 100) * c }}
          transition={{ duration: 1.2, ease: EASE }}
        />
      </svg>
      <div className="min-w-0">
        <p className="font-display text-xl leading-none text-white sm:text-2xl">{pct}%</p>
        <p className="mt-1 text-xs leading-snug text-white/60">{pct >= 100 ? t.complete : t.completed}</p>
      </div>
    </div>
  );
}

function PasswordForm({ email, t }) {
  const toast = useToast();
  const [f, setF] = useState({ current: "", next: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (f.next.length < 8) return setError(t.tooShort);
    setBusy(true);
    try {
      await changePassword(email, f.current, f.next);
      setF({ current: "", next: "" });
      toast(t.changed);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label={t.current}><input type="password" required value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} className={inputClass} autoComplete="current-password" /></Field>
      <Field label={t.next}><input type="password" required value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} className={inputClass} autoComplete="new-password" placeholder={t.placeholder} /></Field>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <Button type="submit" variant="secondary" className="w-full" loading={busy}>{t.submit}</Button>
      <p className="text-center text-xs text-ink-700/50">
        {t.googleStart} <Link href="/login" onClick={() => logout()} className="font-semibold text-brand-500">{t.googleLink}</Link> {t.googleEnd}
      </p>
    </form>
  );
}
