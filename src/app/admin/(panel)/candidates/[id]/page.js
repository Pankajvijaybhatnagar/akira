"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "motion/react";
import { ArrowLeft, Mail, Phone, MapPin, Briefcase, GraduationCap, Linkedin, Globe2, FileText, FileX, Eye, Download, Trash2, StickyNote, CalendarDays, Wallet, Clock, Plane, Building2, Cake } from "lucide-react";
import { CandidateStatusBadge, Rating } from "@/components/admin/CandidateStatus";
import { Avatar, Button, Card, ConfirmDialog, EmptyState, Skeleton, cx, fullDate, inputClass, timeAgo, useToast } from "@/components/admin/ui";
import { formatBytes, optionLabel } from "@/lib/api-core";
import { CANDIDATE_STATUSES, deleteCandidateResume, downloadCandidateResume, getCandidate, updateCandidate, viewCandidateResume } from "@/lib/admin-api";

const EASE = [0.22, 1, 0.36, 1];

export default function CandidateDetailPage() {
  const { id } = useParams();
  const toast = useToast();
  const [c, setC] = useState(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [busy, setBusy] = useState(null);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    let alive = true;
    getCandidate(id)
      .then((d) => {
        if (!alive) return;
        setC(d);
        setNote(d.admin_note || "");
      })
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [id]);

  const patch = async (p, msg) => {
    const prev = c;
    setC({ ...c, ...p });
    try {
      const updated = await updateCandidate(Number(id), p);
      if (updated) setC(updated);
      if (msg) toast(msg);
      return true;
    } catch (e) {
      setC(prev);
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

  const skills = Array.isArray(c.skills) ? c.skills : [];
  const money = (n) => (n == null || n === "" ? null : `${Number(n).toLocaleString()} ${c.salary_currency || ""}`.trim());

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
                    {(c.city || c.country) && <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{[c.city, c.state, c.country].filter(Boolean).join(", ")}</span>}
                    <span className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />Joined {timeAgo(c.joined_at || c.created_at)}</span>
                  </p>
                </div>
                <div className="text-right">
                  <CandidateStatusBadge status={c.status || "new"} />
                  {c.profile_completion != null && <p className="mt-2 text-xs text-white/55">Profile {c.profile_completion}% complete</p>}
                </div>
              </div>
            </div>

            <div className="grid gap-x-8 gap-y-5 px-6 py-6 sm:grid-cols-2 sm:px-8">
              <Info icon={Mail} label="Email"><a href={`mailto:${c.email}`} className="break-all text-brand-500 hover:underline">{c.email}</a></Info>
              <Info icon={Phone} label="Phone">{c.phone ? <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className="hover:underline">{c.phone}</a> : null}</Info>
              <Info icon={Briefcase} label="Current role">{[c.current_job_title, c.current_company].filter(Boolean).join(" at ")}</Info>
              <Info icon={Clock} label="Experience">{c.total_experience != null ? `${c.total_experience} years` : null}</Info>
              <Info icon={GraduationCap} label="Qualification">{c.highest_qualification}</Info>
              <Info icon={Cake} label="Date of birth">{c.dob}</Info>
              <Info icon={Linkedin} label="LinkedIn">{c.linkedin_url && <a href={c.linkedin_url} target="_blank" rel="noreferrer" className="break-all text-brand-500 hover:underline">{c.linkedin_url.replace(/^https?:\/\/(www\.)?/, "")}</a>}</Info>
              <Info icon={Globe2} label="Portfolio">{c.portfolio_url && <a href={c.portfolio_url} target="_blank" rel="noreferrer" className="break-all text-brand-500 hover:underline">{c.portfolio_url.replace(/^https?:\/\/(www\.)?/, "")}</a>}</Info>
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
              <Info icon={Plane} label="Willing to relocate">{c.willing_to_relocate == null ? null : c.willing_to_relocate === true || Number(c.willing_to_relocate) === 1 ? "Yes" : "No"}</Info>
              <div className="sm:col-span-2"><Info icon={MapPin} label="Preferred locations">{c.preferred_locations}</Info></div>
            </div>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.08, ease: EASE }} className="space-y-6">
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
                  <Button variant="primary" size="sm" loading={busy === "view"} onClick={() => run("view", () => viewCandidateResume(Number(id)))}>
                    {busy !== "view" && <Eye className="h-3.5 w-3.5" />} View
                  </Button>
                  <Button variant="secondary" size="sm" loading={busy === "download"} onClick={() => run("download", () => downloadCandidateResume(Number(id)))}>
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
                const active = (c.status || "new") === s;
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
            {c.reviewer_name && <p className="mt-4 text-xs text-ink-700/50">Last reviewed by {c.reviewer_name} · {timeAgo(c.reviewed_at)}</p>}
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-2">
              <StickyNote className="h-4 w-4 text-[#f07e1a]" />
              <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-brand-500">Recruiter note</h2>
            </div>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4} placeholder="Interview times, feedback, next steps…" aria-label="Recruiter note" className={`${inputClass} mt-3 resize-y`} />
            <Button
              className="mt-3 w-full"
              loading={savingNote}
              disabled={note === (c.admin_note || "")}
              onClick={async () => {
                setSavingNote(true);
                await patch({ admin_note: note }, "Note saved");
                setSavingNote(false);
              }}
            >
              Save note
            </Button>
          </Card>
        </motion.div>
      </div>

      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={removeResume} loading={busy === "delete"} title="Delete this resume?" text={`${c.name || "The candidate"}'s resume will be removed. Their account and profile stay.`} />
    </div>
  );
}

function Info({ icon: Icon, label, children }) {
  const empty = children == null || children === "" || children === false;
  return (
    <div className="flex gap-3">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-500"><Icon className="h-4 w-4" /></span>
      <div className="min-w-0">
        <p className="text-xs text-ink-700/55">{label}</p>
        <div className="text-sm text-ink-900">{empty ? <span className="text-ink-700/35">Not provided</span> : children}</div>
      </div>
    </div>
  );
}
