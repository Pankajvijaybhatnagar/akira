"use client";

/*
 * Candidate (job seeker) API client: sign up, email code, login, profile and resume.
 * See "Akira API Reference.md" → Auth, Candidate profile, Resume.
 */

import { ApiError, SESSION_KEYS, clearSessions, makeClient, tokensOf } from "./api-core";

const client = makeClient(SESSION_KEYS.candidate);
const { api, saveTokens } = client;
export const { hasSession } = client;

// ---------- auth ----------
export const register = ({ name, email, password }) =>
  api("/v1/auth/register", { method: "POST", body: { name: name.trim(), email: email.trim(), password } });

/** Emails a 6-digit code (valid 10 minutes). */
export const sendOtp = (email) => api("/v1/auth/send-otp", { method: "POST", body: { email: email.trim() } });

export const verifyOtp = (email, otp) => api("/v1/auth/verify-otp", { method: "POST", body: { email: email.trim(), otp: String(otp).trim() } });

/** Returns the user. Throws ApiError 403 when the email isn't verified yet. */
export async function login(email, password) {
  const res = await api("/v1/auth/login", { method: "POST", body: { email: email.trim(), password } });
  saveTokens(res);
  return res.user;
}

export async function loginWithGoogle(idToken) {
  const res = await api("/v1/auth/google", { method: "POST", body: { id_token: idToken } });
  saveTokens(res);
  return res.user;
}

export async function logout() {
  await api("/v1/auth/logout", { method: "POST" }).catch(() => {});
  clearSessions();
}

/** This session's tokens, e.g. to open the admin panel after signing in at /login. */
export const currentTokens = () => tokensOf(client);

/** Use a session started elsewhere (an admin opening the candidate area). */
export function adoptSession(tokens) {
  if (tokens) saveTokens(tokens);
}

export const forgotPassword = (email) => api("/v1/auth/forgot-password", { method: "POST", body: { email: email.trim() } });
export const resetPassword = (email, otp, newPassword) =>
  api("/v1/auth/update-password", { method: "POST", body: { email: email.trim(), otp: String(otp).trim(), new_password: newPassword } });
export const changePassword = (email, currentPassword, newPassword) =>
  api("/v1/auth/update-password", { method: "POST", body: { email, current_password: currentPassword, new_password: newPassword } });

/** True when an error means "registered but email not verified". */
export const isUnverified = (e) => e instanceof ApiError && e.status === 403 && /verif/i.test(e.message);

// ---------- profile ----------
/** Full candidate profile, or null when signed out. */
export async function getProfile() {
  if (!hasSession()) return null;
  try {
    const res = await api("/v1/candidate/profile");
    return res.data ?? null;
  } catch (e) {
    if (e.status === 401) {
      saveTokens(null);
      return null;
    }
    throw e;
  }
}

/** Allowed values for each dropdown: { field: [values] }. */
export async function getProfileOptions() {
  const res = await api("/v1/candidate/profile", { query: { options: 1 } });
  return res.data ?? res.options ?? {};
}

/** Send only the fields being saved. Returns the full updated profile. */
export async function updateProfile(fields) {
  const res = await api("/v1/candidate/profile", { method: "PUT", body: fields });
  return res.data;
}

// ---------- resume ----------
/** Uploads (or replaces) the resume. Returns { file_name, mime_type, size, uploaded_at }. */
export async function uploadResume(file) {
  const fd = new FormData();
  fd.append("resume", file);
  const res = await api("/v1/candidate/resume", { method: "POST", body: fd });
  return res.resume ?? res.data ?? null;
}

export const deleteResume = () => api("/v1/candidate/resume", { method: "DELETE" });
export const downloadResume = () => client.downloadFile("/v1/candidate/resume", { download: 1 });
export const viewResume = () => client.openFile("/v1/candidate/resume", { view: 1 });
