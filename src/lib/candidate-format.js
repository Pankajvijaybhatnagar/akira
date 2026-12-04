"use client";

/*
 * Candidate data helpers for the admin panel: tidy up API values, and turn candidates into
 * text you can paste into WhatsApp / email, a table you can paste into Excel / Google Sheets, or a CSV file.
 */

import { optionLabel, toDate } from "./api-core";

/** Skills can arrive as an array, a JSON string or "PHP, MySQL". Always returns an array of strings. */
export function toSkills(v) {
  if (Array.isArray(v)) return v.map((s) => String(s).trim()).filter(Boolean);
  if (typeof v !== "string" || !v.trim()) return [];
  const s = v.trim();
  if (s.startsWith("[")) {
    try {
      const arr = JSON.parse(s);
      if (Array.isArray(arr)) return arr.map((x) => String(x).trim()).filter(Boolean);
    } catch {}
  }
  return s.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
}

/** true / false / null from true, 1, "1", "yes", "true"… */
export function toBool(v) {
  if (v == null || v === "") return null;
  if (typeof v === "boolean") return v;
  return ["1", "true", "yes", "y"].includes(String(v).trim().toLowerCase());
}

/** Makes one candidate row safe to render: skills is always an array, rating a number or null. */
export function normalizeCandidate(c) {
  if (!c || typeof c !== "object") return c;
  const rating = c.rating == null || c.rating === "" ? null : Math.min(5, Math.max(0, Math.round(Number(c.rating)))) || null;
  const exp = c.total_experience == null || c.total_experience === "" ? null : Number(c.total_experience);
  const completion = c.profile_completion == null || c.profile_completion === "" ? null : Number(c.profile_completion);
  return {
    ...c,
    id: c.id ?? c.user_id,
    skills: toSkills(c.skills),
    rating,
    total_experience: Number.isFinite(exp) ? exp : null,
    profile_completion: Number.isFinite(completion) ? completion : null,
    status: c.status || "new",
    resume: toResume(c),
  };
}

/** The resume as { file_name, mime_type, size, uploaded_at } or null, whatever shape the API used. */
function toResume(c) {
  const r = c.resume;
  if (r && typeof r === "object") return r.file_name || r.name || r.path ? { ...r, file_name: r.file_name || r.name || String(r.path).split("/").pop() } : null;
  if (typeof r === "string" && r.trim()) return { file_name: r.split("/").pop() };
  const name = c.resume_file_name || c.resume_name || c.resume_original_name || (c.resume_path && String(c.resume_path).split("/").pop());
  if (!name) return null;
  return { file_name: name, mime_type: c.resume_mime_type || c.resume_mime, size: c.resume_size != null ? Number(c.resume_size) : undefined, uploaded_at: c.resume_uploaded_at };
}

/** Age in years from "YYYY-MM-DD", or null. */
export function ageFrom(dob) {
  const m = String(dob || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const now = new Date();
  let age = now.getFullYear() - +m[1];
  if (now.getMonth() + 1 < +m[2] || (now.getMonth() + 1 === +m[2] && now.getDate() < +m[3])) age--;
  return age > 0 && age < 120 ? age : null;
}

// ---------- remember the list the admin came from (instant open + previous / next) ----------
const CACHE_KEY = "akira-admin-candidate-list";

export function rememberCandidates(list) {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(list.map((c) => ({ ...c, summary: c.summary ? String(c.summary).slice(0, 4000) : c.summary }))));
  } catch {}
}

function readCache() {
  try {
    return JSON.parse(sessionStorage.getItem(CACHE_KEY)) || [];
  } catch {
    return [];
  }
}

/** The row from the list page, so the profile can show straight away while it loads. */
export function recallCandidate(id) {
  const row = readCache().find((c) => String(c.id) === String(id));
  return row ? normalizeCandidate(row) : null;
}

/** { prev, next, index, total } ids within the list the admin came from. */
export function neighbours(id) {
  const ids = readCache().map((c) => String(c.id));
  const i = ids.indexOf(String(id));
  if (i < 0) return { prev: null, next: null, index: -1, total: ids.length };
  return { prev: ids[i - 1] ?? null, next: ids[i + 1] ?? null, index: i, total: ids.length };
}

/** "18 May 1994" from "1994-05-18". */
export function formatDob(v) {
  if (!v) return "";
  const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(v);
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

const shortDate = (v) => {
  const d = toDate(v);
  return d && !isNaN(d) ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
};

const money = (n, cur) => (n == null || n === "" || isNaN(Number(n)) ? "" : `${Number(n).toLocaleString("en-IN")} ${cur || ""}`.trim());
const yesNo = (v) => (toBool(v) == null ? "" : toBool(v) ? "Yes" : "No");
const join = (arr, sep = ", ") => arr.filter((x) => x != null && x !== "").join(sep);

export const profileUrl = (id) => (typeof location !== "undefined" ? `${location.origin}/admin/candidates/${id}` : `/admin/candidates/${id}`);

/** Every exportable column: [header, value getter]. */
const COLUMNS = [
  ["Name", (c) => c.name],
  ["Email", (c) => c.email],
  ["Phone", (c) => c.phone],
  ["Headline", (c) => c.headline],
  ["Current job title", (c) => c.current_job_title],
  ["Current company", (c) => c.current_company],
  ["Experience (years)", (c) => c.total_experience],
  ["Qualification", (c) => c.highest_qualification],
  ["Skills", (c) => toSkills(c.skills).join(", ")],
  ["City", (c) => c.city],
  ["State", (c) => c.state],
  ["Country", (c) => c.country],
  ["Date of birth", (c) => formatDob(c.dob)],
  ["Job search", (c) => optionLabel("job_seeking_status", c.job_seeking_status)],
  ["Notice period", (c) => optionLabel("notice_period", c.notice_period)],
  ["Current salary", (c) => money(c.current_salary, c.salary_currency)],
  ["Expected salary", (c) => money(c.expected_salary, c.salary_currency)],
  ["Job type", (c) => optionLabel("preferred_job_type", c.preferred_job_type)],
  ["Work mode", (c) => optionLabel("preferred_work_mode", c.preferred_work_mode)],
  ["Preferred locations", (c) => c.preferred_locations],
  ["Willing to relocate", (c) => yesNo(c.willing_to_relocate)],
  ["LinkedIn", (c) => c.linkedin_url],
  ["Portfolio", (c) => c.portfolio_url],
  ["Stage", (c) => optionLabel("status", c.status || "new")],
  ["Rating", (c) => (c.rating ? `${c.rating}/5` : "")],
  ["Recruiter note", (c) => c.admin_note],
  ["Resume", (c) => (c.resume ? c.resume.file_name : "Not uploaded")],
  ["Joined", (c) => shortDate(c.joined_at || c.created_at)],
  ["Profile link", (c) => profileUrl(c.id)],
];

/** Readable summary of one candidate, for WhatsApp / email / chat. */
export function candidateToText(raw, { note = true } = {}) {
  const c = normalizeCandidate(raw);
  const skills = toSkills(c.skills);
  const line = (label, value) => (value == null || value === "" ? null : `${label}: ${value}`);
  const role = join([c.current_job_title, c.current_company], " at ");

  const parts = [
    `*${c.name || c.email}*${c.headline ? ` – ${c.headline}` : ""}`,
    "",
    line("Email", c.email),
    line("Phone", c.phone),
    line("Location", join([c.city, c.state, c.country])),
    line("Current role", role),
    line("Experience", c.total_experience != null ? `${c.total_experience} years` : ""),
    line("Qualification", c.highest_qualification),
    line("Skills", skills.join(", ")),
    line("Date of birth", formatDob(c.dob)),
    "",
    line("Job search", optionLabel("job_seeking_status", c.job_seeking_status)),
    line("Notice period", optionLabel("notice_period", c.notice_period)),
    line("Current salary", money(c.current_salary, c.salary_currency)),
    line("Expected salary", money(c.expected_salary, c.salary_currency)),
    line("Job type / mode", join([optionLabel("preferred_job_type", c.preferred_job_type), optionLabel("preferred_work_mode", c.preferred_work_mode)], " · ")),
    line("Preferred locations", c.preferred_locations),
    line("Willing to relocate", yesNo(c.willing_to_relocate)),
    line("LinkedIn", c.linkedin_url),
    line("Portfolio", c.portfolio_url),
    "",
    line("Stage", optionLabel("status", c.status)),
    line("Rating", c.rating ? `${"★".repeat(c.rating)}${"☆".repeat(5 - c.rating)} (${c.rating}/5)` : ""),
    note ? line("Recruiter note", c.admin_note) : null,
    line("Resume", c.resume ? c.resume.file_name : "Not uploaded"),
    line("Profile", profileUrl(c.id)),
  ];
  if (c.summary) parts.push("", "Summary:", c.summary);

  // drop empty lines and collapse repeated blank lines
  const out = [];
  for (const p of parts) {
    if (p === null) continue;
    if (p === "" && (out.length === 0 || out[out.length - 1] === "")) continue;
    out.push(p);
  }
  while (out[out.length - 1] === "") out.pop();
  return out.join("\n");
}

/** Several candidates as one message, separated by a divider. */
export function candidatesToText(list, opts) {
  const head = `Candidates (${list.length}) – ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
  return [head, ...list.map((c, i) => `${i + 1}. ${candidateToText(c, opts)}`)].join("\n\n────────────\n\n");
}

const cell = (v) => (v == null ? "" : String(v));

/** Tab-separated table: pastes straight into Excel / Google Sheets as rows and columns. */
export function candidatesToTable(list) {
  const clean = (v) => cell(v).replace(/[\t\r\n]+/g, " ");
  return [COLUMNS.map(([h]) => h).join("\t"), ...list.map((c) => COLUMNS.map(([, get]) => clean(get(c))).join("\t"))].join("\n");
}

/** Download a CSV of the candidates (opens in Excel with the right characters). */
export function downloadCandidatesCsv(list, name = "akira-candidates") {
  const esc = (v) => `"${cell(v).replace(/"/g, '""')}"`;
  const csv = [COLUMNS.map(([h]) => esc(h)).join(","), ...list.map((c) => COLUMNS.map(([, get]) => esc(get(c))).join(","))].join("\r\n");
  const href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href, download: `${name}-${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 10000);
}

/** Copy text to the clipboard, with a fallback for browsers / http pages without the Clipboard API. */
export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  const ta = Object.assign(document.createElement("textarea"), { value: text });
  ta.setAttribute("readonly", "");
  ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {}
  ta.remove();
  if (!ok) throw new Error("Couldn't copy. Your browser blocked clipboard access.");
  return true;
}
