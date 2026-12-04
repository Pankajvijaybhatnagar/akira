"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { Search, X, ChevronLeft, ChevronRight, FileX, RotateCcw, Users, FileCheck2, UserPlus, Zap, Download, Copy, Check, Table2, FileSpreadsheet } from "lucide-react";
import { useAuth } from "@/components/admin/AuthProvider";
import { CandidateStatusBadge, Rating } from "@/components/admin/CandidateStatus";
import { Avatar, Button, Card, EmptyState, Select, Skeleton, cx, timeAgo, useToast } from "@/components/admin/ui";
import { OPTION_LABELS, optionLabel } from "@/lib/api-core";
import { CANDIDATE_STATUSES, can, downloadCandidateResume, fetchAllCandidates, getCandidateStats, listCandidates, toEntries } from "@/lib/admin-api";
import { candidateToText, candidatesToTable, candidatesToText, copyText, downloadCandidatesCsv, normalizeCandidate, rememberCandidates } from "@/lib/candidate-format";

const EASE = [0.22, 1, 0.36, 1];
const LIMIT = 15;
const SORTS = [
  { value: "created_at:desc", label: "Newest sign-ups" },
  { value: "updated_at:desc", label: "Recently updated" },
  { value: "resume_uploaded_at:desc", label: "Latest resumes" },
  { value: "total_experience:desc", label: "Most experience" },
  { value: "rating:desc", label: "Highest rated" },
  { value: "name:asc", label: "Name A–Z" },
];
const plural = (n, word = "candidate") => `${n} ${word}${n === 1 ? "" : "s"}`;

export default function CandidatesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Candidates />
    </Suspense>
  );
}

function Candidates() {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const toast = useToast();

  const get = (k) => params.get(k) || "";
  const search = get("search");
  const status = get("status");
  const hasResume = get("has_resume");
  const seeking = get("job_seeking_status");
  const notice = get("notice_period");
  const minExp = get("min_experience");
  const sort = get("sort") || "created_at:desc";
  const page = Math.max(1, Number(params.get("page")) || 1);

  const [data, setData] = useState(null);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");
  const [searchBox, setSearchBox] = useState(search);
  const [downloading, setDownloading] = useState(null);
  const [selected, setSelected] = useState(() => new Map()); // id -> candidate, kept across pages
  const [copiedId, setCopiedId] = useState(null);
  const [exporting, setExporting] = useState(null);

  useEffect(() => {
    if (user && !can(user, "candidates")) router.replace("/admin");
  }, [user, router]);

  const setParams = useCallback(
    (patch) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) (v === "" || v == null ? next.delete(k) : next.set(k, String(v)));
      if (!("page" in patch)) next.delete("page");
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [params, pathname, router],
  );

  const [sortBy, sortDir] = sort.split(":");
  const filters = { search, status, has_resume: hasResume, job_seeking_status: seeking, notice_period: notice, min_experience: minExp, sort_by: sortBy, sort_dir: sortDir };

  const reqId = useRef(0);
  const load = useCallback(() => {
    const id = ++reqId.current;
    setError("");
    return listCandidates({ search, status, has_resume: hasResume, job_seeking_status: seeking, notice_period: notice, min_experience: minExp, sort_by: sortBy, sort_dir: sortDir, page, limit: LIMIT })
      .then((d) => {
        if (id !== reqId.current) return; // a newer request already started (fast typing / clicking)
        const rows = (Array.isArray(d?.data) ? d.data : Array.isArray(d) ? d : []).map(normalizeCandidate).filter((c) => c && c.id != null);
        rememberCandidates(rows);
        setData({ ...(Array.isArray(d) ? {} : d), data: rows });
      })
      .catch((e) => id === reqId.current && setError(e.message));
  }, [search, status, hasResume, seeking, notice, minExp, sortBy, sortDir, page]);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    getCandidateStats().then(setStats).catch(() => {});
  }, []);

  // Search box: only take the URL's value when it changed from outside (back button, Reset) — never while typing.
  const pushedSearch = useRef(search);
  useEffect(() => {
    if (search !== pushedSearch.current) {
      pushedSearch.current = search;
      setSearchBox(search);
    }
  }, [search]);
  useEffect(() => {
    const next = searchBox.trim();
    if (next === pushedSearch.current) return;
    const t = setTimeout(() => {
      pushedSearch.current = next;
      setParams({ search: next });
    }, 400);
    return () => clearTimeout(t);
  }, [searchBox, setParams]);

  const download = async (e, c) => {
    e.stopPropagation();
    setDownloading(c.id);
    try {
      await downloadCandidateResume(c.id);
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setDownloading(null);
    }
  };

  /** Opens the profile; Ctrl/Cmd-click or middle-click opens it in a new tab. */
  const openProfile = (e, c) => {
    const href = `/admin/candidates/${encodeURIComponent(c.id)}`;
    if (e.ctrlKey || e.metaKey || e.button === 1) window.open(href, "_blank");
    else router.push(href);
  };

  const copyOne = async (e, c) => {
    e.stopPropagation();
    try {
      await copyText(candidateToText(c));
      setCopiedId(c.id);
      setTimeout(() => setCopiedId((x) => (x === c.id ? null : x)), 1800);
      toast(`${c.name || "Candidate"}'s details copied`);
    } catch (err) {
      toast(err.message, "error");
    }
  };

  const toggle = (c) =>
    setSelected((m) => {
      const next = new Map(m);
      if (next.has(c.id)) next.delete(c.id);
      else next.set(c.id, c);
      return next;
    });

  /** kind: "text" (WhatsApp / email message) or "table" (paste into Excel / Google Sheets) */
  const copyMany = async (list, kind) => {
    if (!list.length) return;
    try {
      await copyText(kind === "table" ? candidatesToTable(list) : candidatesToText(list));
      toast(kind === "table" ? `${plural(list.length)} copied as a table — paste into Excel or Google Sheets` : `${plural(list.length)} copied`);
    } catch (err) {
      toast(err.message, "error");
    }
  };

  /** Everything matching the current filters, not just this page. */
  const exportAll = async (kind) => {
    setExporting(kind);
    try {
      const rows = (await fetchAllCandidates(filters)).map(normalizeCandidate);
      if (!rows.length) return toast("No candidates to export", "error");
      if (kind === "csv") {
        downloadCandidatesCsv(rows);
        toast(`Exported ${plural(rows.length)}`);
      } else {
        await copyMany(rows, "table");
      }
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setExporting(null);
    }
  };

  const items = data?.data || [];
  const selectedList = [...selected.values()];
  const allOnPage = items.length > 0 && items.every((c) => selected.has(c.id));
  const togglePage = () =>
    setSelected((m) => {
      const next = new Map(m);
      if (allOnPage) items.forEach((c) => next.delete(c.id));
      else items.forEach((c) => next.set(c.id, c));
      return next;
    });

  const byStatus = Object.fromEntries(toEntries(stats?.by_status).map((e) => [e.key, e.count]));
  const filtersActive = search || hasResume || seeking || notice || minExp;
  const reset = () => {
    setSearchBox("");
    setParams({ search: "", has_resume: "", job_seeking_status: "", notice_period: "", min_experience: "" });
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-ink-900 sm:text-4xl">Candidates</h1>
          <p className="mt-1 text-ink-700/70">Job seekers who signed up on the website, with their profiles and resumes.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" loading={exporting === "table"} disabled={!data?.count || !!exporting} onClick={() => exportAll("table")} title="Copy every candidate matching the filters as a table for Excel / Google Sheets">
            {exporting !== "table" && <Table2 className="h-4 w-4" />} Copy all as table
          </Button>
          <Button variant="secondary" loading={exporting === "csv"} disabled={!data?.count || !!exporting} onClick={() => exportAll("csv")} title="Download every candidate matching the filters">
            {exporting !== "csv" && <FileSpreadsheet className="h-4 w-4" />} Export CSV
          </Button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat i={0} icon={Users} label="Total candidates" value={stats?.total} sub={stats ? `${stats.joined_today ?? 0} joined today` : ""} accent />
        <Stat i={1} icon={FileCheck2} label="With a resume" value={stats?.with_resume} sub={stats ? `${stats.resumes_last_7_days ?? 0} uploaded in 7 days` : ""} onClick={() => setParams({ has_resume: "1" })} />
        <Stat i={2} icon={UserPlus} label="Joined last 7 days" value={stats?.joined_last_7_days} sub="New sign-ups" />
        <Stat i={3} icon={Zap} label="Actively looking" value={stats?.actively_looking} sub="Ready to move" onClick={() => setParams({ job_seeking_status: "actively_looking" })} />
      </div>

      {/* pipeline tabs */}
      <div className="-mx-4 mt-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="inline-flex gap-1 rounded-2xl border border-brand-100 bg-white p-1 shadow-sm">
          {["", ...CANDIDATE_STATUSES].map((s) => {
            const active = status === s;
            const count = s ? byStatus[s] ?? (stats ? 0 : undefined) : stats?.total;
            return (
              <button key={s || "all"} onClick={() => setParams({ status: s })} className={cx("relative flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold transition-colors", active ? "text-white" : "text-ink-700/70 hover:text-ink-900")}>
                {active && <motion.span layoutId="cand-stage" className="absolute inset-0 rounded-xl bg-brand-600" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                <span className="relative">{s ? optionLabel("status", s) : "All"}</span>
                {count !== undefined && <span className={cx("relative rounded-full px-1.5 text-[11px] tabular-nums", active ? "bg-white/20" : "bg-brand-50")}>{count}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <Card className="mt-4 overflow-hidden">
        <div className="grid gap-3 border-b border-brand-100 p-4 md:grid-cols-3 xl:grid-cols-[1fr_auto_auto_auto_auto_auto_auto]">
          <div className="relative md:col-span-3 xl:col-span-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-700/40" />
            <input
              value={searchBox}
              onChange={(e) => setSearchBox(e.target.value)}
              placeholder="Search name, skills, job title, company, city…"
              aria-label="Search candidates"
              className="h-10 w-full rounded-xl border border-brand-100 bg-white pl-10 pr-9 text-sm placeholder:text-ink-700/40 focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-100"
            />
            {searchBox && (
              <button onClick={() => setSearchBox("")} className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-ink-700/50 hover:bg-brand-50" aria-label="Clear search"><X className="h-3.5 w-3.5" /></button>
            )}
          </div>
          <Select value={hasResume} onChange={(e) => setParams({ has_resume: e.target.value })} aria-label="Resume" className="h-10 py-0 xl:w-36">
            <option value="">Any resume</option>
            <option value="1">Has resume</option>
            <option value="0">No resume</option>
          </Select>
          <Select value={seeking} onChange={(e) => setParams({ job_seeking_status: e.target.value })} aria-label="Job search status" className="h-10 py-0 xl:w-40">
            <option value="">Any search status</option>
            {Object.entries(OPTION_LABELS.job_seeking_status).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </Select>
          <Select value={notice} onChange={(e) => setParams({ notice_period: e.target.value })} aria-label="Notice period" className="h-10 py-0 xl:w-36">
            <option value="">Any notice</option>
            {Object.entries(OPTION_LABELS.notice_period).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </Select>
          <Select value={minExp} onChange={(e) => setParams({ min_experience: e.target.value })} aria-label="Minimum experience" className="h-10 py-0 xl:w-32">
            <option value="">Any exp.</option>
            {[1, 2, 3, 5, 8, 10].map((n) => <option key={n} value={n}>{n}+ years</option>)}
          </Select>
          <Select value={sort} onChange={(e) => setParams({ sort: e.target.value === "created_at:desc" ? "" : e.target.value })} aria-label="Sort" className="h-10 py-0 xl:w-44">
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
          {filtersActive ? <Button variant="ghost" size="sm" className="h-10" onClick={reset}><RotateCcw className="h-3.5 w-3.5" /> Reset</Button> : <span className="hidden xl:block" />}
        </div>

        {error ? (
          <div className="m-4 flex items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
            <Button size="sm" variant="secondary" onClick={load}>Retry</Button>
          </div>
        ) : !data ? (
          <div className="space-y-2 p-4">{Array.from({ length: 6 }, (_, k) => <Skeleton key={k} className="h-16 w-full" />)}</div>
        ) : items.length === 0 ? (
          <EmptyState icon={Users} title="No candidates found" text={filtersActive || status ? "Try different filters." : "Candidates appear here once they sign up on the website."} action={(filtersActive || status) && <Button size="sm" variant="secondary" onClick={() => { setSearchBox(""); setParams({ search: "", status: "", has_resume: "", job_seeking_status: "", notice_period: "", min_experience: "" }); }}>Clear filters</Button>} />
        ) : (
          <>
            {/* selection / copy bar */}
            <div className="flex flex-wrap items-center gap-3 border-b border-brand-100 bg-brand-50/40 px-5 py-2.5 text-sm">
              <label className="flex cursor-pointer items-center gap-2 font-semibold text-ink-800">
                <input type="checkbox" checked={allOnPage} onChange={togglePage} className="h-4 w-4 accent-brand-600" aria-label="Select all candidates on this page" />
                Select page
              </label>
              {selected.size > 0 ? (
                <>
                  <span className="text-ink-700/70"><b className="text-ink-900">{selected.size}</b> selected</span>
                  <div className="ml-auto flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => copyMany(selectedList, "text")} title="Readable text for WhatsApp or email"><Copy className="h-3.5 w-3.5" /> Copy details</Button>
                    <Button size="sm" variant="secondary" onClick={() => copyMany(selectedList, "table")} title="Paste into Excel or Google Sheets"><Table2 className="h-3.5 w-3.5" /> Copy as table</Button>
                    <Button size="sm" variant="secondary" onClick={() => { downloadCandidatesCsv(selectedList, "akira-candidates-selected"); toast(`Exported ${plural(selectedList.length)}`); }}><FileSpreadsheet className="h-3.5 w-3.5" /> CSV</Button>
                    <Button size="sm" variant="ghost" onClick={() => setSelected(new Map())}><X className="h-3.5 w-3.5" /> Clear</Button>
                  </div>
                </>
              ) : (
                <span className="text-ink-700/55">Tick candidates to copy their details and send them on.</span>
              )}
            </div>

            <ul className="divide-y divide-brand-100">
              {items.map((c, i) => {
                const skills = c.skills;
                const isSel = selected.has(c.id);
                return (
                  <motion.li key={c.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.025, ease: EASE }}>
                    <div
                      role="link"
                      tabIndex={0}
                      onClick={(e) => openProfile(e, c)}
                      onAuxClick={(e) => e.button === 1 && openProfile(e, c)}
                      onKeyDown={(e) => e.target === e.currentTarget && e.key === "Enter" && openProfile(e, c)}
                      className={cx("flex cursor-pointer flex-wrap items-center gap-4 px-5 py-4 transition-colors hover:bg-brand-50/60 focus-visible:bg-brand-50 focus-visible:outline-none", isSel && "bg-brand-50/70")}
                    >
                      <input
                        type="checkbox"
                        checked={isSel}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => toggle(c)}
                        className="h-4 w-4 shrink-0 cursor-pointer accent-brand-600"
                        aria-label={`Select ${c.name || c.email}`}
                      />
                      <Avatar name={c.name || c.email} image={c.avatar} size={44} />
                      <div className="min-w-0 flex-1 basis-56">
                        <p className="truncate font-semibold text-ink-900">{c.name || c.email}</p>
                        <p className="truncate text-sm text-ink-700/65">{c.headline || [c.current_job_title, c.current_company].filter(Boolean).join(" · ") || c.email}</p>
                        {skills.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {skills.slice(0, 4).map((s) => <span key={s} className="rounded-md bg-brand-50 px-1.5 py-0.5 text-[11px] font-medium text-brand-500">{s}</span>)}
                            {skills.length > 4 && <span className="text-[11px] text-ink-700/45">+{skills.length - 4}</span>}
                          </div>
                        )}
                      </div>
                      <div className="hidden w-28 text-sm md:block">
                        <p className="font-semibold tabular-nums text-ink-900">{c.total_experience != null ? `${c.total_experience} yrs` : "—"}</p>
                        <p className="truncate text-xs text-ink-700/50">{[c.city, c.country].filter(Boolean).join(", ") || "—"}</p>
                      </div>
                      <div className="hidden w-32 lg:block">
                        <p className="truncate text-xs font-medium text-ink-800">{optionLabel("job_seeking_status", c.job_seeking_status) || "—"}</p>
                        <p className="truncate text-xs text-ink-700/50">{c.notice_period ? `Notice: ${optionLabel("notice_period", c.notice_period)}` : ""}</p>
                      </div>
                      <div className="hidden xl:block"><Rating value={c.rating} size="h-3.5 w-3.5" /></div>
                      <CandidateStatusBadge status={c.status} />
                      <Button variant="secondary" size="icon" onClick={(e) => copyOne(e, c)} title="Copy details" aria-label={`Copy details of ${c.name || c.email}`}>
                        {copiedId === c.id ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      </Button>
                      {c.resume ? (
                        <Button variant="secondary" size="sm" loading={downloading === c.id} onClick={(e) => download(e, c)} title={`Download ${c.resume.file_name}`} aria-label={`Download resume of ${c.name || c.email}`}>
                          {downloading !== c.id && <Download className="h-3.5 w-3.5" />} <span className="hidden sm:inline">Resume</span>
                        </Button>
                      ) : (
                        <span className="inline-flex h-9 items-center gap-1.5 px-3 text-xs text-ink-700/40" title="No resume uploaded"><FileX className="h-3.5 w-3.5" /> <span className="hidden sm:inline">No resume</span></span>
                      )}
                      <span className="hidden w-16 text-right text-xs text-ink-700/45 sm:block" title="Signed up">{timeAgo(c.joined_at || c.created_at)}</span>
                    </div>
                  </motion.li>
                );
              })}
            </ul>
            <div className="flex items-center justify-between border-t border-brand-100 px-4 py-3 text-sm">
              <p className="text-ink-700/60"><b className="text-ink-900">{data.count ?? items.length}</b> candidate{(data.count ?? items.length) === 1 ? "" : "s"}</p>
              <div className="flex items-center gap-1">
                <Button variant="secondary" size="icon" disabled={page <= 1} onClick={() => setParams({ page: page - 1 })} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></Button>
                <span className="px-2 tabular-nums text-ink-700/70">{page} / {data.total_pages || 1}</span>
                <Button variant="secondary" size="icon" disabled={page >= (data.total_pages || 1)} onClick={() => setParams({ page: page + 1 })} aria-label="Next page"><ChevronRight className="h-4 w-4" /></Button>
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

function Stat({ i, icon: Icon, label, value, sub, accent, onClick }) {
  const Tag = onClick ? "button" : "div";
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, ease: EASE }}>
      <Tag
        onClick={onClick}
        className={cx(
          "relative block h-full w-full overflow-hidden rounded-2xl p-5 text-left transition-all",
          onClick && "hover:-translate-y-0.5",
          accent ? "bg-ink-950 text-white shadow-xl shadow-brand-900/20" : "border border-brand-100 bg-white shadow-sm hover:shadow-md",
        )}
      >
        {accent && <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#f07e1a]/30 blur-2xl" />}
        <div className="relative flex items-center justify-between">
          <p className={cx("text-sm font-semibold", accent ? "text-white/70" : "text-ink-700/70")}>{label}</p>
          <span className={cx("grid h-9 w-9 place-items-center rounded-xl", accent ? "bg-[#f07e1a] text-white" : "bg-brand-50 text-brand-600")}><Icon className="h-4 w-4" /></span>
        </div>
        {value === undefined ? <Skeleton className={cx("mt-4 h-9 w-16", accent && "bg-white/10")} /> : <p className={cx("relative mt-3 font-display text-4xl tabular-nums", accent ? "text-white" : "text-ink-900")}>{value ?? 0}</p>}
        <p className={cx("relative mt-1 text-xs", accent ? "text-white/55" : "text-ink-700/55")}>{sub}</p>
      </Tag>
    </motion.div>
  );
}
