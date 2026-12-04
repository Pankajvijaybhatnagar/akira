"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowLeft, Mail, Phone, MapPin, Briefcase, GraduationCap, Linkedin, Globe2, FileText, FileX, Eye, Download, Trash2, StickyNote, CalendarDays, Wallet, Clock, Plane, Building2, Cake, Copy, Check, Send, MessageCircle, Home } from "lucide-react";
import { useAuth } from "@/components/admin/AuthProvider";
import { CandidateStatusBadge, Rating } from "@/components/admin/CandidateStatus";
import { Avatar, Button, Card, ConfirmDialog, EmptyState, Skeleton, cx, fullDate, inputClass, timeAgo, useToast } from "@/components/admin/ui";
import { formatBytes, optionLabel } from "@/lib/api-core";
import { CANDIDATE_STATUSES, can, deleteCandidateResume, downloadCandidateResume, getCandidate, updateCandidate, viewCandidateResume } from "@/lib/admin-api";
import { candidateToText, copyText, formatDob, normalizeCandidate, toBool } from "@/lib/candidate-format";

const EASE = [0.22, 1, 0.36, 1];

export default function CandidateDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [c, setC] = useState(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [busy, setBusy] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState(null);
  const [withNote, setWithNote] = useState(true);
  const cRef = useRef(null);
  cRef.current = c;

  useEffect(() => {
    if (user && !can(user, "candidates")) router.replace("/admin");
  }, [user, router]);

  useEffect(() => {
    let alive = true;
    setC(null);
    setError("");
    getCandidate(id)
      .then((d) => {
        if (!alive) return;
        const n = normalizeCandidate(d);
        setC(n);
        setNote(n.admin_note || "");
      })
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [id]);

  /** Optimistic update; rolls back only the fields we changed if the API refuses. */
  const patch = async (p, msg) => {
    const before = Object.fromEntries(Object.keys(p).map((k) => [k, cRef.current?.[k]]));
    setC((x) => ({ ...x, ...p }));
    try {
      const updated = await updateCandidate(Number(id), p);
      // keep fields the update response may leave out (resume, reviewer…)
      if (updated && typeof updated === "object") setC((x) => normalizeCandidate({ ...x, ...updated, resume: updated.resume !== undefined ? updated.resume : x.resume }));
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
      await deleteCandidateResume(Number(id));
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

  if (error) {
    return <Card><EmptyState title="Candidate not found" text={error} action={<Link href="/admin/candidates" className="text-sm font-semibold text-brand-500">Back to candidates</Link>} /></Card>;
  }
  if (!c) {
    return (
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-[480px] lg:col-span-2" />
        <Skeleton className="h-[480px]" />
      </div>
    );
  }

  const skills = c.skills;
  const money = (n) => (n == null || n === "" ? null : `${Number(n).toLocaleString("en-IN")} ${c.salary_currency || ""}`.trim());
  const relocate = toBool(c.willing_to_relocate);
  const shareText = candidateToText(c, { note: withNote });
  const title = `Candidate: ${c.name || c.email}${c.headline ? ` – ${c.headline}` : ""}`;
  const mailHref = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(shareText.replace(/\*/g, ""))}`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  return (
    <div>
      <Link href="/admin/candidates" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-700/70 hover:text-ink-900">
        <ArrowLeft className="h-4 w-4" /> All candidates
      </Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-3">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }} className="space-y-6 lg:col-span-2">
          <Card className="overflow-hidden">
            <div className="relative overflow-hidden bg-ink-950 px-6 py-7 sm:px-8">
              <div className="grid-pattern absolute inset-0" />
              <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[#f07e1a]/25 blur-3xl" />
              <div className="relative flex flex-wrap items-center gap-5">
                <Avatar name={c.name || c.email} image={c.avatar} size={64} className="ring-4 ring-white/10" />
                <div className="min-w-0 flex-1">
                  <h1 className="font-display text-3xl text-white">{c.name || c.email}</h1>
                  {c.headline && <p className="mt-0.5 text-white/75">{c.headline}</p>}
                  <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-white/55">
                    {(c.city || c.state || c.country) && <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{[c.city, c.state, c.country].filter(Boolean).join(", ")}</span>}
                    <span className="flex items-center gap-1.5" title={fullDate(c.joined_at || c.created_at)}><CalendarDays className="h-3.5 w-3.5" />Joined {timeAgo(c.joined_at || c.created_at)}</span>
                    {c.profile_updated_at && <span title={fullDate(c.profile_updated_at)}>Updated {timeAgo(c.profile_updated_at)}</span>}
                  </p>
                </div>
                <div className="text-right">
                  <CandidateStatusBadge status={c.status} />
                  {c.profile_completion != null && <p className="mt-2 text-xs text-white/55">Profile {c.profile_completion}% complete</p>}
                </div>
              </div>
            </div>

            <div className="grid gap-x-8 gap-y-5 px-6 py-6 sm:grid-cols-2 sm:px-8">
              <Info icon={Mail} label="Email" onCopy={c.email && (() => copy("email", c.email, "Email copied"))} copied={copied === "email"}>
                {c.email && <a href={`mailto:${c.email}`} className="break-all text-brand-500 hover:underline">{c.email}</a>}
              </Info>
              <Info icon={Phone} label="Phone" onCopy={c.phone && (() => copy("phone", c.phone, "Phone copied"))} copied={copied === "phone"}>
                {c.phone ? <a href={`tel:${String(c.phone).replace(/[^\d+]/g, "")}`} className="hover:underline">{c.phone}</a> : null}
              </Info>
              <Info icon={Briefcase} label="Current role">{[c.current_job_title, c.current_company].filter(Boolean).join(" at ")}</Info>
              <Info icon={Clock} label="Experience">{c.total_experience != null ? `${c.total_experience} years` : null}</Info>
              <Info icon={GraduationCap} label="Qualification">{c.highest_qualification}</Info>
              <Info icon={Cake} label="Date of birth">{formatDob(c.dob)}</Info>
              <Info icon={Linkedin} label="LinkedIn">{c.linkedin_url && <a href={c.linkedin_url} target="_blank" rel="noreferrer" className="break-all text-brand-500 hover:underline">{c.linkedin_url.replace(/^https?:\/\/(www\.)?/, "")}</a>}</Info>
              <Info icon={Globe2} label="Portfolio">{c.portfolio_url && <a href={c.portfolio_url} target="_blank" rel="noreferrer" className="break-all text-brand-500 hover:underline">{c.portfolio_url.replace(/^https?:\/\/(www\.)?/, "")}</a>}</Info>
              {c.address && <div className="sm:col-span-2"><Info icon={Home} label="Address">{c.address}</Info></div>}
            </div>

            {skills.length > 0 && (
              <div className="border-t border-brand-100 px-6 py-5 sm:px-8">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-500">Skills</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {skills.map((s) => <span key={s} className="rounded-lg bg-brand-50 px-2.5 py-1 text-sm font-medium text-brand-600">{s}</span>)}
                </div>
              </div>
            )}

            {c.summary && (
              <div className="border-t border-brand-100 px-6 py-5 sm:px-8">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-500">Summary</p>
                <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-ink-900">{c.summary}</p>
              </div>
            )}
          </Card>

          <Card className="p-6 sm:p-8">
            <h2 className="font-display text-xl text-ink-900">Job preferences</h2>
            <div className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2">
              <Info icon={Briefcase} label="Search status">{optionLabel("job_seeking_status", c.job_seeking_status)}</Info>
              <Info icon={Clock} label="Notice period">{optionLabel("notice_period", c.notice_period)}</Info>
              <Info icon={Wallet} label="Current salary">{money(c.current_salary)}</Info>
              <Info icon={Wallet} label="Expected salary">{money(c.expected_salary)}</Info>
              <Info icon={Building2} label="Job type / work mode">{[optionLabel("preferred_job_type", c.preferred_job_type), optionLabel("preferred_work_mode", c.preferred_work_mode)].filter(Boolean).join(" · ")}</Info>
              <Info icon={Plane} label="Willing to relocate">{relocate == null ? null : relocate ? "Yes" : "No"}</Info>
              <div className="sm:col-span-2"><Info icon={MapPin} label="Preferred locations">{c.preferred_locations}</Info></div>
            </div>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.08, ease: EASE }} className="space-y-6">
          {/* share with the head / team */}
          <Card className="p-6">
            <div className="flex items-center gap-2">
              <Send className="h-4 w-4 text-[#f07e1a]" />
              <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-brand-500">Send to head</h2>
            </div>
            <p className="mt-2 text-sm text-ink-700/65">Copy this candidate&apos;s details as a ready-to-send message.</p>
            <Button variant="accent" className="mt-4 w-full" onClick={() => copy("all", shareText, "Candidate details copied — paste them anywhere")}>
              {copied === "all" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied === "all" ? "Copied!" : "Copy details"}
            </Button>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <a href={waHref} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-brand-100 bg-white text-sm font-semibold text-ink-800 hover:border-brand-200 hover:bg-brand-50">
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
              </a>
              <a href={mailHref} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-brand-100 bg-white text-sm font-semibold text-ink-800 hover:border-brand-200 hover:bg-brand-50">
                <Mail className="h-3.5 w-3.5" /> Email
              </a>
            </div>
            <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-ink-700/70">
              <input type="checkbox" checked={withNote} onChange={(e) => setWithNote(e.target.checked)} className="h-3.5 w-3.5 accent-brand-600" />
              Include recruiter note
            </label>
            <details className="mt-3 text-xs">
              <summary className="cursor-pointer font-semibold text-ink-700/70 hover:text-ink-900">Preview message</summary>
              <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap rounded-xl bg-brand-50/60 p-3 font-sans text-[12px] leading-relaxed text-ink-900">{shareText}</pre>
            </details>
            {c.resume && <p className="mt-3 text-xs text-ink-700/55">The resume is private — download it below and attach it to your message.</p>}
          </Card>

          <Card className="p-6">
            <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-brand-500">Resume</h2>
            {c.resume ? (
              <div className="mt-4">
                <div className="flex items-center gap-3 rounded-xl border border-brand-100 bg-brand-50/50 p-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-white text-brand-600 shadow-sm"><FileText className="h-5 w-5" /></span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink-900" title={c.resume.file_name}>{c.resume.file_name}</p>
                    <p className="text-xs text-ink-700/55">{[formatBytes(c.resume.size), c.resume.uploaded_at && fullDate(c.resume.uploaded_at)].filter(Boolean).join(" · ")}</p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button variant="primary" size="sm" loading={busy === "view"} disabled={!!busy} onClick={() => run("view", () => viewCandidateResume(Number(id)))}>
                    {busy !== "view" && <Eye className="h-3.5 w-3.5" />} View
                  </Button>
                  <Button variant="secondary" size="sm" loading={busy === "download"} disabled={!!busy} onClick={() => run("download", () => downloadCandidateResume(Number(id)))}>
                    {busy !== "download" && <Download className="h-3.5 w-3.5" />} Download
                  </Button>
                </div>
                <button onClick={() => setConfirm(true)} className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:text-red-700">
                  <Trash2 className="h-3.5 w-3.5" /> Delete resume
                </button>
              </div>
            ) : (
              <div className="mt-4 flex items-center gap-3 rounded-xl border border-dashed border-brand-200 p-4 text-sm text-ink-700/60">
                <FileX className="h-5 w-5 text-ink-700/40" /> No resume uploaded yet.
              </div>
            )}
          </Card>

          <Card className="p-6">
            <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-brand-500">Pipeline</h2>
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
            {c.reviewer_name && <p className="mt-4 text-xs text-ink-700/50">Last reviewed by {c.reviewer_name}{c.reviewed_at ? ` · ${timeAgo(c.reviewed_at)}` : ""}</p>}
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-2">
              <StickyNote className="h-4 w-4 text-[#f07e1a]" />
              <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-brand-500">Recruiter note</h2>
            </div>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4} placeholder="Interview times, feedback, next steps…" aria-label="Recruiter note" className={`${inputClass} mt-3 resize-y`} />
            <div className="mt-3 flex gap-2">
              <Button
                className="flex-1"
                loading={savingNote}
                disabled={note === (c.admin_note || "")}
                onClick={async () => {
                  setSavingNote(true);
                  const ok = await patch({ admin_note: note.trim() }, "Note saved");
                  if (ok) setNote(note.trim());
                  setSavingNote(false);
                }}
              >
                Save note
              </Button>
              {note !== (c.admin_note || "") && (
                <Button variant="ghost" onClick={() => setNote(c.admin_note || "")}>Undo</Button>
              )}
            </div>
          </Card>
        </motion.div>
      </div>

      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={removeResume} loading={busy === "delete"} title="Delete this resume?" text={`${c.name || "The candidate"}'s resume will be removed. Their account and profile stay.`} />
    </div>
  );
}

function Info({ icon: Icon, label, children, onCopy, copied }) {
  const empty = children == null || children === "" || children === false;
  return (
    <div className="group flex gap-3">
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
