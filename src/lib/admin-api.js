"use client";

/*
 * Admin API client (see "Akira API Reference.md"). Request plumbing lives in api-core.js;
 * the admin session uses its own token storage, separate from the candidate area.
 */

import { API_URL, ApiError, GOOGLE_CLIENT_ID, SESSION_KEYS, clearSessions, makeClient, toDate, tokensOf } from "./api-core";

export { API_URL, ApiError, GOOGLE_CLIENT_ID, toDate };

export const ADMIN_ROLES = ["admin", "superadmin"];
const client = makeClient(SESSION_KEYS.admin);
const { saveTokens } = client;
export const { api, hasSession } = client;


/** Can this user use an admin section? (see "Roles & access keys") */
export const can = (user, key) => user?.role === "superadmin" || (user?.role === "admin" && user?.access?.[key] === true);
export const isAdmin = (user) => ADMIN_ROLES.includes(user?.role);

/** Stats may come back as an object map or an array of rows; normalise to [{ key, count }]. */
export function toEntries(x) {
  if (!x) return [];
  if (Array.isArray(x)) {
    return x.map((r) => ({
      key: r.key ?? r.label ?? r.interested_in ?? r.interest ?? r.status ?? r.priority ?? r.name ?? "Other",
      count: Number(r.count ?? r.total ?? r.value ?? 0),
    }));
  }
  return Object.entries(x).map(([key, count]) => ({ key, count: Number(count) || 0 }));
}

function requireAdmin(user) {
  if (!isAdmin(user)) {
    saveTokens(null);
    throw new ApiError(403, { message: "This account doesn't have access to the admin panel." });
  }
  return user;
}

// =====================================================================
// AUTH & ACCOUNT
// =====================================================================

export async function login(email, password) {
  const res = await api("/v1/auth/login", { method: "POST", body: { email: email.trim(), password } });
  saveTokens(res);
  return requireAdmin(res.user);
}

/** `idToken` is the credential from Google Identity Services. */
export async function loginWithGoogle(idToken) {
  const res = await api("/v1/auth/google", { method: "POST", body: { id_token: idToken } });
  saveTokens(res);
  try {
    return requireAdmin(res.user);
  } catch (e) {
    await api("/v1/auth/logout", { method: "POST" }).catch(() => {});
    throw e;
  }
}

/** Signed-in admin, or null. */
export async function getMe() {
  if (!hasSession()) return null;
  try {
    const res = await api("/v1/auth/profile");
    const user = res.data ?? res.user ?? res;
    return isAdmin(user) ? user : null;
  } catch (e) {
    if (e.status === 401 || e.status === 403) {
      saveTokens(null);
      return null;
    }
    throw e;
  }
}

export async function logout() {
  await api("/v1/auth/logout", { method: "POST" }).catch(() => {});
  clearSessions();
}

/** Use a session started at /login (tokens from candidate-api's currentTokens()) for the admin panel. */
export function adoptSession(tokens) {
  if (tokens) saveTokens(tokens);
}

/** This session's tokens (to open the candidate area from the admin session). */
export const currentTokens = () => tokensOf(client);

/** Step 1: emails a reset code. */
export const forgotPassword = (email) => api("/v1/auth/forgot-password", { method: "POST", body: { email: email.trim() } });

/** Step 2: sets the new password with the emailed code. */
export const resetPassword = (email, otp, newPassword) =>
  api("/v1/auth/update-password", { method: "POST", body: { email: email.trim(), otp: String(otp).trim(), new_password: newPassword } });

/** Change password while signed in. */
export const changePassword = (email, currentPassword, newPassword) =>
  api("/v1/auth/update-password", { method: "POST", body: { email, current_password: currentPassword, new_password: newPassword } });

export async function updateProfile(patch) {
  await api("/v1/auth/profile", { method: "PATCH", body: patch });
  return getMe();
}

export const listSessions = () => api("/v1/auth/sessions", { query: { limit: 20 } });
/** body: {} this device, { session_id } one device, { all: true } every other device */
export const endSessions = (body) => api("/v1/auth/sessions", { method: "DELETE", body });

// =====================================================================
// CONTACT FORM (public website)
// =====================================================================

/** fields: { full_name, email, company, phone, interested_in, message, website (honeypot) } */
export const submitContact = (fields) =>
  api("/v1/contact", { method: "POST", body: { ...fields, page_url: typeof location !== "undefined" ? location.href : undefined } });

// =====================================================================
// NEWSLETTER (public website)
// =====================================================================

/** 201 new, 200 reactivated, 409 already subscribed (ApiError.status), 400 bad email. The token in the reply is ignored. */
export const subscribeNewsletter = (email) => api("/v1/newsletter-subscribe", { method: "POST", body: { email: email.trim() } });

/** From the link in a newsletter email: /unsubscribe?email=…&token=… (404 not subscribed, 400 bad token). */
export const unsubscribeNewsletter = (email, token) =>
  api("/v1/newsletter-unsubscribe", { method: "POST", body: { email: email.trim(), token: String(token).trim() } });

// =====================================================================
// CONTACT MESSAGES (admin, access key "contact")
// =====================================================================

export const CONTACT_STATUSES = ["new", "in_progress", "resolved", "closed", "spam"];
export const PRIORITIES = ["low", "normal", "high", "urgent"];

/** query: { search, status, priority, assigned_to, interested_in, source, date_from, date_to, include_spam, sort_by, sort_dir, page, limit } */
export const listContacts = (query = {}) => api("/v1/admin/contact", { query: { limit: 15, ...query } });

export async function getContact(id) {
  const res = await api("/v1/admin/contact", { query: { id } });
  return res.data ?? res;
}

export async function getContactStats() {
  const res = await api("/v1/admin/contact", { query: { stats: 1 } });
  return res.data ?? res;
}

/** patch: { status, priority, assigned_to, admin_note, full_name, email, company, phone, interested_in } */
export async function updateContact(id, patch) {
  const res = await api("/v1/admin/contact", { method: "PUT", body: { id, ...patch } });
  return res.data ?? null;
}

export const deleteContact = (id) => api("/v1/admin/contact", { method: "DELETE", body: { id } });

/** Add an enquiry received by phone / email. */
export const createContact = (fields) => api("/v1/admin/contact", { method: "POST", body: fields });

/** Fetch every row matching the filters (pages of 100, capped) — CSV export and the daily chart. */
export async function fetchAllContacts(query = {}, maxPages = 10) {
  const rows = [];
  for (let page = 1; page <= maxPages; page++) {
    const res = await listContacts({ ...query, page, limit: 100 });
    rows.push(...(res.data || []));
    if (page >= (res.total_pages || 1)) break;
  }
  return rows;
}

/** Messages per day for the last `days` days, oldest first: [{ date: "YYYY-MM-DD", count }]. */
export async function getDailyCounts(days = 30) {
  const start = new Date(Date.now() - (days - 1) * 86400000);
  const ymd = (d) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const rows = await fetchAllContacts({ date_from: ymd(start), include_spam: 0 }, 5);
  const counts = {};
  for (const r of rows) {
    const k = String(r.created_at).slice(0, 10);
    counts[k] = (counts[k] || 0) + 1;
  }
  return Array.from({ length: days }, (_, i) => {
    const key = ymd(new Date(start.getTime() + i * 86400000));
    return { date: key, count: counts[key] || 0 };
  });
}

// =====================================================================
// USERS (admin, access keys users-view / users-create / users-edit / users-delete)
// =====================================================================

export const ACCESS_KEYS = [
  { key: "contact", label: "Contact messages" },
  { key: "candidates", label: "Candidates" },
  { key: "users-view", label: "View users" },
  { key: "users-create", label: "Add users" },
  { key: "users-edit", label: "Edit users" },
  { key: "users-delete", label: "Delete users" },
  { key: "subscribers", label: "Newsletter subscribers" },
];

/** query: { search, role, is_verified, page, limit, ...any column } */
export const listUsers = (query = {}) => api("/v1/admin/users", { query: { limit: 15, ...query } });

/** body: { name, email, password, is_verified, role?, access? } (role/access: superadmin only) */
export const createUser = (body) => api("/v1/admin/users", { method: "POST", body });

/** patch: { name, email, password, is_verified, phone, city, country, role?, access? } */
export const updateUser = (id, patch) => api("/v1/admin/users", { method: "PUT", body: { id, ...patch } });

export const deleteUser = (id) => api("/v1/admin/users", { method: "DELETE", body: { id } });

/** Admins + superadmins, for the "Assigned to" dropdown. Empty if the user can't view users. */
export async function listAssignees() {
  try {
    const [a, s] = await Promise.all([listUsers({ role: "admin", limit: 100 }), listUsers({ role: "superadmin", limit: 100 })]);
    return [...(s.data || []), ...(a.data || [])];
  } catch {
    return [];
  }
}

// =====================================================================
// NEWSLETTER SUBSCRIBERS (admin, access key "subscribers")
// =====================================================================

/**
 * query: { page, limit, search (partial email), is_active (1 | 0, omit for all) }
 * -> { total_entries (whole table), count (matching), total_pages, page, data: [{ id, email, is_active, subscribed_at, token }] }
 */
export const listSubscribers = (query = {}) => api("/v1/admin/newsletter-subscribers", { query: { limit: 15, ...query } });

/** 201 added, 200 reactivated, 409 already subscribed. */
export const addSubscriber = (email, isActive = true) =>
  api("/v1/admin/newsletter-subscribers", { method: "POST", body: { email: email.trim(), is_active: isActive ? 1 : 0 } });

/** Only is_active can change; to change an address, delete it and add the new one. */
export const setSubscriberActive = (id, isActive) =>
  api("/v1/admin/newsletter-subscribers", { method: "PUT", body: { id, is_active: isActive ? 1 : 0 } });

/** Permanent. Deactivating is usually better (keeps the record that they unsubscribed). */
export const deleteSubscriber = (id) => api("/v1/admin/newsletter-subscribers", { method: "DELETE", body: { id } });

// =====================================================================
// CANDIDATES (admin, access key "candidates")
// =====================================================================

export const CANDIDATE_STATUSES = ["new", "screening", "shortlisted", "interviewing", "offered", "placed", "on_hold", "rejected"];

/**
 * query: { search, status, skill, min_experience, max_experience, has_resume, job_seeking_status, notice_period,
 *          preferred_job_type, preferred_work_mode, city, country, date_from, date_to, sort_by, sort_dir, page, limit }
 */
export const listCandidates = (query = {}) => api("/v1/admin/candidates", { query: { limit: 15, ...query } });

/** Every candidate matching the filters (pages of 100, capped) — for CSV export / "copy all". */
export async function fetchAllCandidates(query = {}, maxPages = 20) {
  const rows = [];
  for (let page = 1; page <= maxPages; page++) {
    const res = await listCandidates({ ...query, page, limit: 100 });
    rows.push(...(res.data || []));
    if (page >= (res.total_pages || 1)) break;
  }
  return rows;
}

const candidateId = (r) => r?.id ?? r?.user_id ?? r?.candidate_id;
const sameId = (r, id) => r != null && candidateId(r) != null && String(candidateId(r)) === String(id);

/**
 * One candidate. The `?id=` call can come back as the row itself, `{ data: row }`, `{ data: [row] }`,
 * or (on some servers) the whole list with the id ignored. Only the row whose id matches is accepted;
 * otherwise the list is searched, so the profile always opens the right person.
 */
export async function getCandidate(id) {
  let firstError = null;
  try {
    const res = await api("/v1/admin/candidates", { query: { id } });
    const d = res?.data ?? res?.candidate ?? res;
    const rows = Array.isArray(d) ? d : [d, d?.candidate, d?.data].filter(Boolean);
    const row = rows.find((r) => sameId(r, id));
    if (row) return { ...row, id: candidateId(row) };
  } catch (e) {
    if (e.status === 401 || e.status === 403) throw e;
    firstError = e;
  }
  // fallback: look through the list
  const all = await fetchAllCandidates({ sort_by: "created_at", sort_dir: "desc" }, 30).catch(() => []);
  const row = all.find((r) => sameId(r, id));
  if (row) return { ...row, id: candidateId(row) };
  throw firstError && firstError.status !== 404 ? firstError : new ApiError(404, { message: "This candidate doesn't exist or was deleted." });
}

/** The resume file itself, for an inline preview: { blob, name }. */
export const fetchCandidateResume = (id) => client.fetchFile("/v1/admin/candidates", { id, view: 1 });

export async function getCandidateStats() {
  const res = await api("/v1/admin/candidates", { query: { stats: 1 } });
  return res.data ?? res;
}

/** patch: { status, rating (1-5), admin_note, ...any profile field } */
export async function updateCandidate(id, patch) {
  const res = await api("/v1/admin/candidates", { method: "PUT", body: { id, ...patch } });
  return res.data ?? null;
}

/** Deletes the candidate's resume only (not the account). */
export const deleteCandidateResume = (id) => api("/v1/admin/candidates", { method: "DELETE", body: { id } });

export const downloadCandidateResume = (id) => client.downloadFile("/v1/admin/candidates", { id, resume: 1 });
export const viewCandidateResume = (id) => client.openFile("/v1/admin/candidates", { id, view: 1 });
