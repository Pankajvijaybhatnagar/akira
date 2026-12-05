"use client";

/*
 * Shared Akira API plumbing (see "Akira API Reference.md"), used by admin-api.js and candidate-api.js.
 * Base URL comes from NEXT_PUBLIC_API_URL (.env.local), falling back to the Hostinger API domain.
 *
 * Auth: the API sets httpOnly cookies AND returns tokens. Browsers increasingly block cross-site
 * cookies (API domain != website domain), so each client also keeps its tokens and sends
 * `Authorization: Bearer`. Requests still use `credentials: "include"` so cookies work where allowed.
 */

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "https://sleek-whitesmoke-guanaco-86.hostingersite.com").replace(/\/+$/, "");
export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.message ?? body?.error ?? (status ? `Something went wrong (${status}). Please try again.` : "Can't reach the server. Check your connection."));
    this.status = status;
    this.body = body;
  }
}

/** API dates are "YYYY-MM-DD HH:MM:SS" in India time (UTC+05:30). */
export function toDate(s) {
  if (!s) return null;
  if (/[zZ]|[+-]\d\d:\d\d$/.test(s)) return new Date(s);
  return new Date(`${String(s).replace(" ", "T")}+05:30`);
}

// Public endpoints that must never trigger a silent token refresh.
const NO_REFRESH = [
  "/v1/auth/login", "/v1/auth/google", "/v1/auth/apple", "/v1/auth/register", "/v1/auth/send-otp", "/v1/auth/verify-otp",
  "/v1/auth/refresh-token", "/v1/auth/logout", "/v1/auth/forgot-password", "/v1/auth/update-password", "/v1/contact",
];

// Token storage of each area. One sign-in at /login can fill both (an admin may use either area).
export const SESSION_KEYS = { admin: "akira-admin-tokens", candidate: "akira-candidate-tokens" };

/** Forget every stored session in this browser (signing out of one area signs out of both). */
export function clearSessions() {
  try {
    Object.values(SESSION_KEYS).forEach((k) => localStorage.removeItem(k));
  } catch {}
}

/** A client with its own token storage (admin and candidate sessions are kept apart). */
export function makeClient(storageKey) {
  function readTokens() {
    try {
      return JSON.parse(localStorage.getItem(storageKey)) || {};
    } catch {
      return {};
    }
  }

  function saveTokens(res) {
    try {
      if (!res) return localStorage.removeItem(storageKey);
      const prev = readTokens();
      localStorage.setItem(storageKey, JSON.stringify({ access: res.access_token || prev.access, refresh: res.refresh_token || prev.refresh }));
    } catch {}
  }

  const hasSession = () => Boolean(readTokens().access);

  async function refreshTokens() {
    const { refresh } = readTokens();
    try {
      const r = await fetch(`${API_URL}/v1/auth/refresh-token`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(refresh ? { refresh_token: refresh } : {}),
      });
      const data = await r.json().catch(() => null);
      if (!r.ok || data?.status === false) return false;
      saveTokens(data);
      return true;
    } catch {
      return false;
    }
  }

  function authHeaders() {
    const { access } = readTokens();
    return access ? { Authorization: `Bearer ${access}` } : {};
  }

  /** JSON (or FormData) request with one silent token refresh on 401. */
  async function api(path, { method = "GET", body, query, retry = true } = {}) {
    const url = new URL(API_URL + path);
    if (query) for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v);
    const isForm = typeof FormData !== "undefined" && body instanceof FormData;
    const headers = { Accept: "application/json", ...authHeaders() };
    if (body && !isForm) headers["Content-Type"] = "application/json";

    let res;
    try {
      res = await fetch(url, { method, credentials: "include", headers, body: isForm ? body : body ? JSON.stringify(body) : undefined });
    } catch {
      throw new ApiError(0, null);
    }

    if (res.status === 401 && retry && !NO_REFRESH.includes(path)) {
      if (await refreshTokens()) return api(path, { method, body, query, retry: false });
      saveTokens(null);
    }

    const data = await res.json().catch(() => null);
    if (!res.ok || data?.status === false) throw new ApiError(res.status, data);
    return data;
  }

  /** Fetches a protected file (e.g. a resume) as a Blob, with its file name from Content-Disposition. */
  async function fetchFile(path, query, retry = true) {
    const url = new URL(API_URL + path);
    if (query) for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== "") url.searchParams.set(k, v);
    let res;
    try {
      res = await fetch(url, { credentials: "include", headers: authHeaders() });
    } catch {
      throw new ApiError(0, null);
    }
    if (res.status === 401 && retry && (await refreshTokens())) return fetchFile(path, query, false);
    if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => null));
    const cd = res.headers.get("Content-Disposition") || "";
    const encoded = cd.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
    const plain = cd.match(/filename="?([^";]+)"?/i)?.[1];
    const name = encoded ? decodeURIComponent(encoded) : plain || "resume";
    return { blob: await res.blob(), name };
  }

  /** Download a protected file to the user's computer. */
  async function downloadFile(path, query) {
    const { blob, name } = await fetchFile(path, query);
    const href = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href, download: name });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 10000);
  }

  /** Open a protected file in a new tab (PDFs display; other types download). Call from a click handler. */
  async function openFile(path, query) {
    const win = window.open("", "_blank"); // open synchronously so popup blockers allow it
    try {
      const { blob, name } = await fetchFile(path, query);
      if (blob.type !== "application/pdf") {
        win?.close();
        const href = URL.createObjectURL(blob);
        Object.assign(document.createElement("a"), { href, download: name }).click();
        setTimeout(() => URL.revokeObjectURL(href), 10000);
        return;
      }
      const href = URL.createObjectURL(blob);
      if (win) win.location.href = href;
      else window.location.href = href;
      setTimeout(() => URL.revokeObjectURL(href), 60000);
    } catch (e) {
      win?.close();
      throw e;
    }
  }

  return { api, readTokens, saveTokens, hasSession, fetchFile, downloadFile, openFile };
}

/** The tokens one client holds, in the shape saveTokens() takes (to hand a session to another client). */
export function tokensOf(client) {
  const { access, refresh } = client.readTokens();
  return access ? { access_token: access, refresh_token: refresh } : null;
}

/** Human-readable file size. */
export function formatBytes(n) {
  if (!n && n !== 0) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export const RESUME_TYPES = ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
export const RESUME_ACCEPT = ".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export const RESUME_MAX_BYTES = 5 * 1024 * 1024;

/** Browser-side resume check (the API checks again). Returns an error message or "". */
export function checkResumeFile(file) {
  if (!file) return "Choose a file to upload.";
  const okExt = /\.(pdf|docx?|DOCX?|PDF)$/.test(file.name);
  if (!okExt && !RESUME_TYPES.includes(file.type)) return "Please upload a PDF, DOC or DOCX file.";
  if (file.size > RESUME_MAX_BYTES) return `That file is ${formatBytes(file.size)}. The maximum is 5 MB.`;
  return "";
}

/** Option values -> labels (see "Option values" in the API reference). */
export const OPTION_LABELS = {
  job_seeking_status: { actively_looking: "Actively looking", open_to_offers: "Open to offers", not_looking: "Not looking" },
  notice_period: { immediate: "Immediate", "1_week": "1 week", "2_weeks": "2 weeks", "1_month": "1 month", "2_months": "2 months", "3_months": "3 months", more_than_3_months: "More than 3 months" },
  preferred_job_type: { full_time: "Full-time", part_time: "Part-time", contract: "Contract", temporary: "Temporary", internship: "Internship", any: "Any" },
  preferred_work_mode: { onsite: "On-site", remote: "Remote", hybrid: "Hybrid", any: "Any" },
  status: { new: "New", screening: "Screening", shortlisted: "Shortlisted", interviewing: "Interviewing", offered: "Offered", placed: "Placed", on_hold: "On hold", rejected: "Rejected" },
};
export const optionLabel = (field, value) => (value == null || value === "" ? "" : OPTION_LABELS[field]?.[value] || String(value).replace(/_/g, " "));
