"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  ArrowLeft, ChevronLeft, ChevronRight, Mail, Phone, MapPin, Briefcase, GraduationCap, Globe2, FileText, FileX, Eye, Download,
  Trash2, StickyNote, CalendarDays, Wallet, Clock, Plane, Building2, Cake, Copy, Check, Send, MessageCircle, Home, UserRound, Sparkles,
  Target, History, RefreshCw, BadgeCheck, X,
} from "lucide-react";
import { useAuth } from "@/components/admin/AuthProvider";
import { CandidateStatusBadge, Rating } from "@/components/admin/CandidateStatus";
import { Avatar, Button, Card, ConfirmDialog, EmptyState, Skeleton, cx, fullDate, inputClass, timeAgo, useToast } from "@/components/admin/ui";
import { formatBytes, optionLabel } from "@/lib/api-core";
import { CANDIDATE_STATUSES, can, deleteCandidateResume, downloadCandidateResume, fetchCandidateResume, getCandidate, updateCandidate, viewCandidateResume } from "@/lib/admin-api";
import { ageFrom, candidateToText, copyText, formatDob, neighbours, normalizeCandidate, recallCandidate, toBool } from "@/lib/candidate-format";

const EASE = [0.22, 1, 0.36, 1];

/** LinkedIn mark (lucide-react v1 no longer ships brand icons — importing `Linkedin` from it crashed this page). */
function Linkedin({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.13 1.45-2.13 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
    </svg>
  );
}

/** Anything the API sends, as safe display text ("" when empty). Objects / arrays never reach React raw. */
const txt = (v) => {
  if (v == null || v === "") return "";
  if (Array.isArray(v)) return v.map(txt).filter(Boolean).join(", ");
  if (typeof v === "object") return Object.values(v).map(txt).filter(Boolean).join(", ");
  return String(v).trim();
};
const url = (v) => {
  const s = txt(v);
  if (!s) return "";
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
};
const prettyUrl = (s) => s.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");

export default function CandidateDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const router = useRouter();
  const toast = useToast();

  const [c, setC] = useState(null); // filled from the list cache on mount, then from the API
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [busy, setBusy] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState(null);
  const [withNote, setWithNote] = useState(true);
  const [nav, setNav] = useState({ prev: null, next: null, index: -1, total: 0 });
  const cRef = useRef(c);
  cRef.current = c;
  const noteDirty = useRef(false);

  useEffect(() => {
    if (user && !can(user, "candidates")) router.replace("/admin");
  }, [user, router]);

  const load = useCallback(() => {
    let alive = true;
    setLoading(true);
    setError("");
    getCandidate(id)
      .then((d) => {
        if (!alive) return;
        const n = normalizeCandidate(d);
        setC(n);
        if (!noteDirty.current) setNote(n.admin_note || "");
      })
      .catch((e) => {
        if (!alive) return;
        // keep showing the copy from the list if we have one; only block the page when we have nothing
        if (cRef.current) toast(`Couldn't refresh this profile: ${e.message}`, "error");
        else setError(e.message);
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [id, toast]);

  useEffect(() => {
    const cached = recallCandidate(id);
    setC(cached);
    setNote(cached?.admin_note || "");
    noteDirty.current = false;
    setNav(neighbours(id));
    return load();
  }, [id, load]);

  // ← / → keys move between candidates (not while typing)
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.("input,textarea,select,[contenteditable]") || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "ArrowLeft" && nav.prev) router.push(`/admin/candidates/${nav.prev}`);
      if (e.key === "ArrowRight" && nav.next) router.push(`/admin/candidates/${nav.next}`);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nav, router]);

  /** Optimistic update; rolls back only the fields we changed if the API refuses. */
  const patch = async (p, msg) => {
    const before = Object.fromEntries(Object.keys(p).map((k) => [k, cRef.current?.[k]]));
    setC((x) => ({ ...x, ...p }));
    try {
      const updated = await updateCandidate(Number(id) || id, p);
      const row = Array.isArray(updated) ? updated.find((r) => String(r?.id) === String(id)) : updated;
      if (row && typeof row === "object" && (row.id == null || String(row.id) === String(id))) {
        setC((x) => normalizeCandidate({ ...x, ...row, resume: row.resume !== undefined ? row.resume : x.resume }));
      }
      if (msg) toast(msg);
      return true;
    } catch (e) {
      setC((x) => ({ ...x, ...before }));
      toast(e.message, "error");
      return false;
    }
  };

  const run = async (kind, fn) => {
    setBusy(kind);
    try {
      await fn();
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(null);
    }
  };

  const removeResume = async () => {
    setBusy("delete");
    try {
      await deleteCandidateResume(Number(id) || id);
      setC((x) => ({ ...x, resume: null }));
      toast("Resume deleted");
      setConfirm(false);
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(null);
    }
  };

  const copy = async (key, text, msg) => {
    try {
      await copyText(text);
      setCopied(key);
      setTimeout(() => setCopied((k) => (k === key ? null : k)), 1800);
      toast(msg);
    } catch (e) {
      toast(e.message, "error");
    }
  };

  if (error && !c) {
    return (
      <Card>
        <EmptyState
          title="Couldn't open this profile"
          text={error}
          action={
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={load}><RefreshCw className="h-3.5 w-3.5" /> Try again</Button>
              <Link href="/admin/candidates" className="inline-flex h-9 items-center rounded-xl px-3 text-sm font-semibold text-brand-500 hover:bg-brand-50">Back to candidates</Link>
            </div>
          }
        />
      </Card>
    );
  }
  if (!c) return <ProfileSkeleton />;

  const name = txt(c.name) || txt(c.email) || `Candidate #${id}`;
  const skills = c.skills || [];
  const cur = txt(c.salary_currency);
  const money = (n) => (n == null || n === "" || isNaN(Number(n)) ? "" : `${Number(n).toLocaleString("en-IN")}${cur ? ` ${cur}` : ""}`);
  const relocate = toBool(c.willing_to_relocate);
  const age = ageFrom(c.dob);
  const email = txt(c.email);
  const phone = txt(c.phone);
  const linkedin = url(c.linkedin_url);
  const portfolio = url(c.portfolio_url);
  const location = [c.city, c.state, c.country].map(txt).filter(Boolean).join(", ");
  const role = [txt(c.current_job_title), txt(c.current_company)].filter(Boolean).join(" at ");
  const shareText = candidateToText(c, { note: withNote });
  const subject = `Candidate: ${name}${txt(c.headline) ? ` – ${txt(c.headline)}` : ""}`;
  const mailHead = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(shareText.replace(/\*/g, ""))}`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const waCandidate = phone ? `https://wa.me/${phone.replace(/[^\d]/g, "")}` : "";
  const completion = c.profile_completion;

  return (
    <div>
      {/* top bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/candidates" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-700/70 hover:text-ink-900">
          <ArrowLeft className="h-4 w-4" /> All candidates
        </Link>
        <div className="flex items-center gap-2">
          {loading && <span className="flex items-center gap-1.5 text-xs text-ink-700/50"><RefreshCw className="h-3 w-3 animate-spin" /> Updating…</span>}
          {nav.index >= 0 && (
            <div className="flex items-center gap-1 rounded-xl border border-brand-100 bg-white p-1 shadow-sm">
              <Button variant="ghost" size="icon" className="h-8 w-8" disabled={!nav.prev} onClick={() => router.push(`/admin/candidates/${nav.prev}`)} aria-label="Previous candidate" title="Previous (←)"><ChevronLeft className="h-4 w-4" /></Button>
              <span className="px-1 text-xs tabular-nums text-ink-700/60">{nav.index + 1} of {nav.total}</span>
              <Button variant="ghost" size="icon" className="h-8 w-8" disabled={!nav.next} onClick={() => router.push(`/admin/candidates/${nav.next}`)} aria-label="Next candidate" title="Next (→)"><ChevronRight className="h-4 w-4" /></Button>
            </div>
          )}
        </div>
      </div>

      {/* hero */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: EASE }} className="mt-4">
        <Card className="overflow-hidden">
          <div className="relative overflow-hidden bg-ink-950 px-6 py-7 sm:px-8">
            <div className="grid-pattern absolute inset-0" />
            <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#f07e1a]/25 blur-3xl" />
            <div className="relative flex flex-wrap items-start gap-5">
              <Avatar name={name} image={txt(c.avatar) || undefined} size={76} className="ring-4 ring-white/10" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-display text-3xl text-white sm:text-4xl">{name}</h1>
                  <CandidateStatusBadge status={c.status} />
                  {(c.is_verified === true || Number(c.is_verified) === 1) && <span className="inline-flex items-center gap-1 text-xs text-emerald-300"><BadgeCheck className="h-3.5 w-3.5" /> Verified email</span>}
                </div>
                {(txt(c.headline) || role) && <p className="mt-1 text-lg text-white/80">{txt(c.headline) || role}</p>}
                <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-white/55">
                  {location && <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{location}</span>}
                  {txt(c.headline) && role && <span className="flex items-center gap-1.5"><Briefcase className="h-3.5 w-3.5" />{role}</span>}
                  <span className="flex items-center gap-1.5" title={fullDate(c.joined_at || c.created_at)}><CalendarDays className="h-3.5 w-3.5" />Joined {timeAgo(c.joined_at || c.created_at)}</span>
                </p>
                {c.rating ? <div className="mt-2"><Rating value={c.rating} size="h-4 w-4" /></div> : null}
              </div>
              {completion != null && (
                <div className="w-full sm:w-44">
                  <div className="flex justify-between text-xs text-white/60"><span>Profile complete</span><b className="tabular-nums text-white">{completion}%</b></div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                    <div className={cx("h-full rounded-full", completion >= 80 ? "bg-emerald-400" : completion >= 50 ? "bg-[#f07e1a]" : "bg-red-400")} style={{ width: `${Math.min(100, Math.max(0, completion))}%` }} />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* quick actions */}
          <div className="flex flex-wrap gap-2 border-b border-brand-100 px-6 py-4 sm:px-8">
            <Button variant="accent" size="sm" onClick={() => copy("all", shareText, "Candidate details copied — paste them anywhere")}>
              {copied === "all" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied === "all" ? "Copied!" : "Copy details"}
            </Button>
            {email && <ActionLink href={`mailto:${email}`} icon={Mail}>Email</ActionLink>}
            {phone && <ActionLink href={`tel:${phone.replace(/[^\d+]/g, "")}`} icon={Phone}>Call</ActionLink>}
            {waCandidate && <ActionLink href={waCandidate} icon={MessageCircle} external>WhatsApp</ActionLink>}
            {c.resume && (
              <Button variant="secondary" size="sm" loading={busy === "download"} disabled={!!busy} onClick={() => run("download", () => downloadCandidateResume(Number(id) || id))}>
                {busy !== "download" && <Download className="h-3.5 w-3.5" />} Resume
              </Button>
            )}
            {linkedin && <ActionLink href={linkedin} icon={Linkedin} external>LinkedIn</ActionLink>}
          </div>

          {/* key facts */}
          <div className="grid grid-cols-2 divide-brand-100 sm:grid-cols-4 sm:divide-x">
            <Fact label="Experience" value={c.total_experience != null ? `${c.total_experience} yrs` : ""} />
            <Fact label="Notice period" value={optionLabel("notice_period", txt(c.notice_period))} />
            <Fact label="Expected salary" value={money(c.expected_salary)} />
            <Fact label="Job search" value={optionLabel("job_seeking_status", txt(c.job_seeking_status))} />
          </div>
        </Card>
      </motion.div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* main column */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.05, ease: EASE }} className="space-y-6 lg:col-span-2">
          <Section icon={UserRound} title="Contact & personal">
            <Info icon={Mail} label="Email" onCopy={email && (() => copy("email", email, "Email copied"))} copied={copied === "email"}>
              {email && <a href={`mailto:${email}`} className="break-all text-brand-500 hover:underline">{email}</a>}
            </Info>
            <Info icon={Phone} label="Phone" onCopy={phone && (() => copy("phone", phone, "Phone copied"))} copied={copied === "phone"}>
              {phone && <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="hover:underline">{phone}</a>}
            </Info>
            <Info icon={Cake} label="Date of birth">{c.dob ? `${formatDob(c.dob)}${age ? ` (${age} yrs)` : ""}` : ""}</Info>
            <Info icon={MapPin} label="Location">{location}</Info>
            <Info icon={Home} label="Address" wide>{txt(c.address)}</Info>
            <Info icon={Linkedin} label="LinkedIn">{linkedin && <a href={linkedin} target="_blank" rel="noreferrer" className="break-all text-brand-500 hover:underline">{prettyUrl(linkedin)}</a>}</Info>
            <Info icon={Globe2} label="Portfolio">{portfolio && <a href={portfolio} target="_blank" rel="noreferrer" className="break-all text-brand-500 hover:underline">{prettyUrl(portfolio)}</a>}</Info>
          </Section>

          <Section icon={Sparkles} title="Professional">
            <Info icon={Briefcase} label="Current job title">{txt(c.current_job_title)}</Info>
            <Info icon={Building2} label="Current company">{txt(c.current_company)}</Info>
            <Info icon={Clock} label="Total experience">{c.total_experience != null ? `${c.total_experience} years` : ""}</Info>
            <Info icon={GraduationCap} label="Highest qualification">{txt(c.highest_qualification)}</Info>
            <div className="sm:col-span-2">
              <p className="text-xs text-ink-700/55">Skills</p>
              {skills.length ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {skills.map((s, i) => <span key={`${s}-${i}`} className="rounded-lg bg-brand-50 px-2.5 py-1 text-sm font-medium text-brand-600">{s}</span>)}
                </div>
              ) : <p className="text-sm text-ink-700/35">Not provided</p>}
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs text-ink-700/55">Summary</p>
              {txt(c.summary) ? <p className="mt-1.5 whitespace-pre-wrap text-[15px] leading-relaxed text-ink-900">{txt(c.summary)}</p> : <p className="text-sm text-ink-700/35">Not provided</p>}
            </div>
          </Section>

          <Section icon={Target} title="Job preferences">
            <Info icon={Briefcase} label="Job search status">{optionLabel("job_seeking_status", txt(c.job_seeking_status))}</Info>
            <Info icon={Clock} label="Notice period">{optionLabel("notice_period", txt(c.notice_period))}</Info>
            <Info icon={Wallet} label="Current salary">{money(c.current_salary)}</Info>
            <Info icon={Wallet} label="Expected salary">{money(c.expected_salary)}</Info>
            <Info icon={Building2} label="Job type">{optionLabel("preferred_job_type", txt(c.preferred_job_type))}</Info>
            <Info icon={Building2} label="Work mode">{optionLabel("preferred_work_mode", txt(c.preferred_work_mode))}</Info>
            <Info icon={MapPin} label="Preferred locations">{txt(c.preferred_locations)}</Info>
            <Info icon={Plane} label="Willing to relocate">{relocate == null ? "" : relocate ? "Yes" : "No"}</Info>
          </Section>

          <ResumeSection c={c} id={id} busy={busy} run={run} onDelete={() => setConfirm(true)} />
        </motion.div>

        {/* side column */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.1, ease: EASE }} className="space-y-6">
          <Card className="p-6">
            <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-brand-500">Pipeline stage</h2>
            <div className="mt-4 grid grid-cols-2 gap-1.5">
              {CANDIDATE_STATUSES.map((s) => {
                const active = c.status === s;
                return (
                  <button
                    key={s}
                    onClick={() => !active && patch({ status: s }, `Moved to ${optionLabel("status", s).toLowerCase()}`)}
                    aria-pressed={active}
                    className={cx("rounded-xl border px-3 py-2 text-sm font-semibold transition-all", active ? "border-brand-600 bg-brand-600 text-white shadow-lg shadow-brand-600/20" : "border-brand-100 text-ink-700 hover:border-brand-200 hover:bg-brand-50")}
                  >
                    {optionLabel("status", s)}
                  </button>
                );
              })}
            </div>
            <div className="mt-5 flex items-center justify-between">
              <span className="text-sm font-semibold text-ink-800">Rating</span>
              <Rating value={c.rating} size="h-5 w-5" onChange={(n) => patch({ rating: n }, n ? `Rated ${n} of 5` : "Rating cleared")} />
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-2">
              <StickyNote className="h-4 w-4 text-[#f07e1a]" />
              <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-brand-500">Recruiter note</h2>
            </div>
            <textarea
              value={note}
              onChange={(e) => {
                noteDirty.current = true;
                setNote(e.target.value);
              }}
              rows={4}
              placeholder="Interview times, feedback, next steps…"
              aria-label="Recruiter note"
              className={`${inputClass} mt-3 resize-y`}
            />
            <div className="mt-3 flex gap-2">
              <Button
                className="flex-1"
                loading={savingNote}
                disabled={note.trim() === (c.admin_note || "").trim()}
                onClick={async () => {
                  setSavingNote(true);
                  const ok = await patch({ admin_note: note.trim() }, "Note saved");
                  if (ok) {
                    setNote(note.trim());
                    noteDirty.current = false;
                  }
                  setSavingNote(false);
                }}
              >
                Save note
              </Button>
              {note !== (c.admin_note || "") && <Button variant="ghost" onClick={() => { setNote(c.admin_note || ""); noteDirty.current = false; }}>Undo</Button>}
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-2">
              <Send className="h-4 w-4 text-[#f07e1a]" />
              <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-brand-500">Send to head</h2>
            </div>
            <p className="mt-2 text-sm text-ink-700/65">Share this profile as a ready-to-send message.</p>
            <Button variant="accent" className="mt-4 w-full" onClick={() => copy("all", shareText, "Candidate details copied — paste them anywhere")}>
              {copied === "all" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied === "all" ? "Copied!" : "Copy details"}
            </Button>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <ActionLink href={waHref} icon={MessageCircle} external>WhatsApp</ActionLink>
              <ActionLink href={mailHead} icon={Mail}>Email</ActionLink>
            </div>
            <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-ink-700/70">
              <input type="checkbox" checked={withNote} onChange={(e) => setWithNote(e.target.checked)} className="h-3.5 w-3.5 accent-brand-600" />
              Include recruiter note
            </label>
            <details className="mt-3 text-xs">
              <summary className="cursor-pointer font-semibold text-ink-700/70 hover:text-ink-900">Preview message</summary>
              <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap rounded-xl bg-brand-50/60 p-3 font-sans text-[12px] leading-relaxed text-ink-900">{shareText}</pre>
            </details>
            {c.resume && <p className="mt-3 text-xs text-ink-700/55">The resume is private — download it and attach it to your message.</p>}
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-brand-500" />
              <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-brand-500">Record</h2>
            </div>
            <dl className="mt-4 space-y-2.5 text-sm">
              <Row label="Candidate ID">#{txt(c.id)}</Row>
              {txt(c.username) && <Row label="Username">{txt(c.username)}</Row>}
              <Row label="Signed up">{fullDate(c.joined_at || c.created_at)}</Row>
              {c.profile_updated_at && <Row label="Profile updated">{fullDate(c.profile_updated_at)}</Row>}
              {c.resume?.uploaded_at && <Row label="Resume uploaded">{fullDate(c.resume.uploaded_at)}</Row>}
              {txt(c.reviewer_name) && <Row label="Last reviewed">{txt(c.reviewer_name)}{c.reviewed_at ? ` · ${timeAgo(c.reviewed_at)}` : ""}</Row>}
              {txt(c.updater_name) && <Row label="Last edited by">{txt(c.updater_name)}</Row>}
            </dl>
          </Card>
        </motion.div>
      </div>

      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={removeResume} loading={busy === "delete"} title="Delete this resume?" text={`${name}'s resume will be removed. Their account and profile stay.`} />
    </div>
  );
}

/** Resume card with an inline PDF preview, loaded on demand. */
function ResumeSection({ c, id, busy, run, onDelete }) {
  const toast = useToast();
  const [preview, setPreview] = useState(null); // { href, isPdf, name }
  const [loadingPreview, setLoadingPreview] = useState(false);
  const r = c.resume;

  useEffect(() => () => preview?.href && URL.revokeObjectURL(preview.href), [preview]);
  useEffect(() => setPreview(null), [id, r?.file_name]);

  const showPreview = async () => {
    setLoadingPreview(true);
    try {
      const { blob, name } = await fetchCandidateResume(Number(id) || id);
      const isPdf = blob.type === "application/pdf" || /\.pdf$/i.test(name || r?.file_name || "");
      const href = URL.createObjectURL(isPdf && blob.type !== "application/pdf" ? new Blob([blob], { type: "application/pdf" }) : blob);
      setPreview({ href, isPdf, name });
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setLoadingPreview(false);
    }
  };

  return (
    <Card className="p-6 sm:p-8">
      <div className="flex items-center gap-2.5">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-500"><FileText className="h-4 w-4" /></span>
        <h2 className="font-display text-xl text-ink-900">Resume</h2>
      </div>
      {r ? (
        <div className="mt-5">
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-brand-100 bg-brand-50/50 p-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-white text-brand-600 shadow-sm"><FileText className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink-900" title={r.file_name}>{r.file_name}</p>
              <p className="text-xs text-ink-700/55">{[formatBytes(r.size), r.uploaded_at && fullDate(r.uploaded_at)].filter(Boolean).join(" · ") || "Uploaded"}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {preview ? (
                <Button variant="secondary" size="sm" onClick={() => setPreview(null)}><X className="h-3.5 w-3.5" /> Hide</Button>
              ) : (
                <Button size="sm" loading={loadingPreview} onClick={showPreview}>{!loadingPreview && <Eye className="h-3.5 w-3.5" />} Preview</Button>
              )}
              <Button variant="secondary" size="sm" loading={busy === "view"} disabled={!!busy} onClick={() => run("view", () => viewCandidateResume(Number(id) || id))} title="Open in a new tab">New tab</Button>
              <Button variant="secondary" size="sm" loading={busy === "download"} disabled={!!busy} onClick={() => run("download", () => downloadCandidateResume(Number(id) || id))}>
                {busy !== "download" && <Download className="h-3.5 w-3.5" />} Download
              </Button>
            </div>
          </div>
          {preview && (
            preview.isPdf ? (
              <iframe src={preview.href} title={`Resume of ${c.name || "candidate"}`} className="mt-4 h-[75vh] w-full rounded-xl border border-brand-100 bg-white" />
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-brand-200 p-5 text-sm text-ink-700/70">
                Word documents can&apos;t be shown in the browser. <a href={preview.href} download={preview.name || r.file_name} className="font-semibold text-brand-500 hover:underline">Download it</a> to read it.
              </div>
            )
          )}
          <button onClick={onDelete} className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:text-red-700">
            <Trash2 className="h-3.5 w-3.5" /> Delete resume
          </button>
        </div>
      ) : (
        <div className="mt-5 flex items-center gap-3 rounded-xl border border-dashed border-brand-200 p-4 text-sm text-ink-700/60">
          <FileX className="h-5 w-5 text-ink-700/40" /> No resume uploaded yet.
        </div>
      )}
    </Card>
  );
}

function Section({ icon: Icon, title, children }) {
  return (
    <Card className="p-6 sm:p-8">
      <div className="flex items-center gap-2.5">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-500"><Icon className="h-4 w-4" /></span>
        <h2 className="font-display text-xl text-ink-900">{title}</h2>
      </div>
      <div className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2">{children}</div>
    </Card>
  );
}

function Fact({ label, value }) {
  return (
    <div className="border-brand-100 px-6 py-4 [&:nth-child(-n+2)]:border-b sm:[&:nth-child(-n+2)]:border-b-0">
      <p className="text-xs text-ink-700/55">{label}</p>
      <p className={cx("mt-0.5 font-semibold", value ? "text-ink-900" : "text-ink-700/35")}>{value || "—"}</p>
    </div>
  );
}

function Row({ label, children }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-700/55">{label}</dt>
      <dd className="text-right font-medium text-ink-900">{children}</dd>
    </div>
  );
}

function ActionLink({ href, icon: Icon, external, children }) {
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-brand-100 bg-white px-3 text-sm font-semibold text-ink-800 transition-colors hover:border-brand-200 hover:bg-brand-50"
    >
      <Icon className="h-3.5 w-3.5" /> {children}
    </a>
  );
}

function Info({ icon: Icon, label, children, onCopy, copied, wide }) {
  const empty = children == null || children === "" || children === false;
  return (
    <div className={cx("flex gap-3", wide && "sm:col-span-2")}>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-500"><Icon className="h-4 w-4" /></span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-ink-700/55">{label}</p>
        <div className="flex items-start gap-1.5 text-sm text-ink-900">
          <div className="min-w-0">{empty ? <span className="text-ink-700/35">Not provided</span> : children}</div>
          {!empty && onCopy && (
            <button type="button" onClick={onCopy} className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-ink-700/50 hover:bg-brand-50 hover:text-brand-600" title={`Copy ${label.toLowerCase()}`} aria-label={`Copy ${label.toLowerCase()}`}>
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div>
      <Skeleton className="h-5 w-32" />
      <Skeleton className="mt-4 h-64 w-full" />
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2"><Skeleton className="h-72" /><Skeleton className="h-72" /></div>
        <div className="space-y-6"><Skeleton className="h-56" /><Skeleton className="h-48" /></div>
      </div>
    </div>
  );
}
