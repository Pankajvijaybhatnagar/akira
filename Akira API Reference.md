Akira API

Frontend reference · v1

Contents

#### Basics

- [Base URL & responses](#basics)
- [Auth, cookies & tokens](#auth-model)
- [Fetch helper](#client)
- [User flows](#flows)

#### Public

- [Auth](#auth)
- [Account](#account)
- [Contact form](#contact)

#### Candidate

- [Profile](#candidate-profile)
- [Resume](#candidate-resume)

#### Admin

- [Roles & access keys](#admin-access)
- [Candidates](#admin-candidates)
- [Contact messages](#admin-contact)
- [Users](#admin-users)

#### Reference

- [Option values](#options)
- [Field rules](#limits)

Akira Consulting · Frontend guide

# Akira API Reference

Everything the website and admin panel need: sign up and login, the candidate profile and resume, the contact form, and the recruiter tools for candidates, enquiries and users.

Local base URL

http://localhost/akira-api

Production base URL

Not set yet

Format

JSON in, JSON out

Allowed origins (CORS)

localhost:3000, localhost:3001

## Base URL & responses

All routes live under `/v1` and work without the `.php` extension, for example `POST /v1/auth/login`.

### Response shape

Most responses carry a boolean `status` and a human-readable `message`. Show `message` to the user as-is; the API writes it for people.

```
{ "status": true,  "message": "Profile updated successfully.", "data": { … } }
{ "status": false, "message": "Please enter a valid phone number." }
```

**One exception:** when the login check itself fails (missing, expired or revoked token, or no admin access), the body is `{ "error": "…" }` instead. Read `body.message ?? body.error` everywhere.

### Paginated lists

Admin list endpoints take `page` (from 1) and `limit` (max 100, default 10) and return:

```
{
  "status": true,
  "count": 42,          // matches for the current filters
  "fetched_count": 10,  // rows in this page
  "page": 1,
  "limit": 10,
  "total_pages": 5,
  "data": [ … ]
}
```

### Status codes

| Code | Meaning | What the frontend should do |
| --- | --- | --- |
| `200` / `201` | Success (201 = created) | Use the response. |
| `400` | Missing or malformed input | Show `message`. |
| `401` | Not logged in, token expired or session logged out | Try a token refresh once, then send to login. |
| `403` | Logged in but not allowed (or login with an unverified email) | Show "no access", or the OTP screen for unverified login. |
| `404` | Record not found | Show `message`. |
| `409` | Already exists (email, username) | Show `message` next to the field. |
| `413` | Upload too large | Show `message`. |
| `422` | Validation failed | Show `message`; it names the field. |
| `429` | Too many requests | Ask the user to wait. |
| `500` | Server error | Generic error toast. |

## Auth, cookies & tokens

Login returns two JWTs and also sets them as cookies. Use whichever suits the client.

| Token | Cookie | Lifetime (default) | Used for |
| --- | --- | --- | --- |
| `access_token` | httpOnly, Secure, SameSite=None | about 50 days | Every logged-in request |
| `refresh_token` | httpOnly, Secure, SameSite=None | 7 days | `POST /v1/auth/refresh-token` |

### Two ways to send it

- **Website (recommended):** send every request with `credentials: "include"`. The browser sends the cookies, and the token never has to be stored in JavaScript.
- **Mobile app or server-side calls:** keep `access_token` from the login response and send `Authorization: Bearer <token>`.

**Admin routes accept both.** The cookie is checked first, then the `Authorization` header.

**Logging out ends the session on the server.** A logged-out or password-reset token gets `401 "Session expired or logged out"` straight away, even before it expires.

## Fetch helper

A small wrapper covering cookies, JSON, error messages and one silent token refresh. Copy it into the frontend as `api.js`.

```
const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost/akira-api";

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.message ?? body?.error ?? "Something went wrong. Please try again.");
    this.status = status;
    this.body = body;
  }
}

export async function api(path, { method = "GET", body, query, retry = true } = {}) {
  const url = new URL(API + path);
  if (query) Object.entries(query).forEach(([k, v]) => v !== undefined && v !== "" && url.searchParams.set(k, v));

  const isForm = body instanceof FormData;
  const res = await fetch(url, {
    method,
    credentials: "include",                       // sends the auth cookies
    headers: isForm || !body ? {} : { "Content-Type": "application/json" },
    body: isForm ? body : body ? JSON.stringify(body) : undefined,
  });

  // Access token expired: refresh once, then retry the original call
  if (res.status === 401 && retry && !path.startsWith("/v1/auth/")) {
    const r = await fetch(API + "/v1/auth/refresh-token", { method: "POST", credentials: "include" });
    if (r.ok) return api(path, { method, body, query, retry: false });
  }

  const data = await res.json().catch(() => null);
  if (!res.ok || data?.status === false) throw new ApiError(res.status, data);
  return data;
}
```

Usage:

```
const { data: me } = await api("/v1/candidate/profile");
await api("/v1/candidate/profile", { method: "PUT", body: { city: "London" } });
const list = await api("/v1/admin/candidates", { query: { status: "shortlisted", page: 2 } });
```

## User flows

The order of calls behind each screen.

### Candidate sign up

1. `POST /v1/auth/register` with name, email and password.
2. `POST /v1/auth/send-otp` emails a 6-digit code that is valid for 10 minutes.
3. `POST /v1/auth/verify-otp` with the email and code marks the account as verified.
4. `POST /v1/auth/login` logs them in.
5. Send them to "Complete your profile": `GET /v1/candidate/profile`, then `PUT` as they fill it in, and upload a resume with `POST /v1/candidate/resume`.

If login returns **403 "Email not verified…"**, the user registered earlier but never entered the code. Call `send-otp` and show the code screen again.

### Google / Apple sign in

1. Get an ID token from Google Identity Services or Sign in with Apple.
2. `POST /v1/auth/google` or `/v1/auth/apple` with `{ id_token }`. This creates the account on first use, and these accounts are already verified.
3. The response matches a normal login, so continue to the profile.

### Forgot password

1. `POST /v1/auth/forgot-password` with `{ email }` emails a code. A new code can be requested once a minute.
2. `POST /v1/auth/update-password` with `{ email, otp, new_password }`.
3. Send them to login.

### Candidate dashboard ("My profile")

1. `GET /v1/candidate/profile?options=1` once, to fill the dropdowns.
2. `GET /v1/candidate/profile` returns their details, the `resume` object (or `null`) and `profile_completion` (0–100) for a progress bar.
3. Save sections with `PUT /v1/candidate/profile`, sending only the fields on that form.
4. Resume card: show `resume.file_name` and `uploaded_at`, with buttons for View, Download, Replace and Delete.

## Auth

Sign up only asks for name, email and password. Everything else is filled in after login.

POST/v1/auth/registerPublic

| Field | Type | Notes |
| --- | --- | --- |
| `name` | string | Full name |
| `email` | string | Must be unique; stored lowercase |
| `password` | string | Enforce at least 8 characters in the form; the API doesn't check length here |

```
→ 201 { "status": true, "message": "User registered successfully.", "id": 12 }
```

##### Errors

**400**field missing**409**email already registered

POST/v1/auth/send-otpPublic

Emails a 6-digit verification code, valid for 10 minutes. Sending again within 10 minutes re-sends the same code.

```
{ "email": "priya@example.com" }
→ 200 { "status": true, "message": "Email successfully sent to priya@example.com!" }
```

##### Errors

**404**email not registered**403**already verified, so just log in**422**email could not be sent

POST/v1/auth/verify-otpPublic

```
{ "email": "priya@example.com", "otp": "482913" }
→ 200 { "status": true, "message": "OTP verified successfully. User is now verified." }
```

Send `otp` as a **string**, because codes can start with 0.

##### Errors

**400**wrong, expired or missing code**403**already verified**404**email not registered

POST/v1/auth/loginPublic

```
{ "email": "priya@example.com", "password": "••••••••" }
→ 200
{
  "status": true,
  "user": {
    "id": 12, "name": "Priya Shah", "email": "priya@example.com",
    "avatar": null, "role": "user", "access": []
  },
  "access_token": "eyJ0eXAi…",
  "refresh_token": "eyJ0eXAi…"
}
```

Also sets the `access_token` and `refresh_token` cookies. Use `user.role` to decide whether to show the admin panel (`admin` or `superadmin`) or the candidate area (`user`).

##### Errors

**401**wrong email or password**403**email not verified, so show the code screen

POST/v1/auth/googlePublic

```
{ "id_token": "<Google ID token (credential)>" }
→ 200 { "status": true, "message": "Login successful", "user": { … }, "access_token": "…", "refresh_token": "…" }
```

Needs `GOOGLE_CLIENT_ID` set in the API's `.env`, and it must match the frontend's client ID.

POST/v1/auth/applePublic

```
{ "id_token": "<Apple identity token>", "name": { "firstName": "Priya", "lastName": "Shah" } }
```

Apple sends the name only on the first sign-in, so always pass it when you have it. A plain string is accepted too. The response is the same as Google's.

POST/v1/auth/refresh-tokenRefresh token

Issues a new access token. It reads the `refresh_token` cookie, or `{ "refresh_token": "…" }` in the body for apps. The response is the same as login and updates the cookies.

##### Errors

**400**no refresh token**401**expired or logged out, so send to login

POST/v1/auth/logoutLogged in

Ends this device's session and clears the cookies. No body.

```
→ 200 { "status": true, "message": "Logged out successfully" }
```

POST/v1/auth/forgot-passwordPublic

```
{ "email": "priya@example.com" }
→ 200 { "status": true, "message": "Password reset email successfully sent to priya@example.com!" }
```

##### Errors

**404**email not registered**429**wait 1 minute before asking again

POST/v1/auth/update-passwordPublic

Two ways to set a new password: with the emailed code (forgot password), or with the current password (a "Change password" form in settings).

```
// Forgot password
{ "email": "priya@example.com", "otp": "482913", "new_password": "NewPass#2026" }

// Change password while logged in
{ "email": "priya@example.com", "current_password": "••••••••", "new_password": "NewPass#2026" }
```

##### Errors

**400**neither otp nor current_password sent**401**wrong current password, or wrong or expired code**404**user not found

## Account

Account basics shared by every role: username, avatar and logged-in devices. For candidate details, use [Candidate profile](#candidate-profile).

GET/v1/auth/profileLogged in

Basic account: `id, username, email, name, role, access, avatar, is_verified, created_at`, plus address fields. Use it in the header and navbar, or to restore the user on page load (a `401` means they are logged out).

`PATCH` on the same URL updates `username, name, avatar, address, city, district, state, country, phone, dob`.

GET/v1/auth/username?username=priya.sPublic

Live availability check while typing. `PATCH` with `{ "username": "priya.s" }` (logged in) saves it.

```
→ { "status": true, "available": true, "username": "priya.s", "message": "Username is available." }
```

Rules: 3–30 characters, lowercase letters, numbers, `.` and `_`, starting with a letter or number.

PATCH/v1/auth/avatarLogged in

Changing a profile photo takes two calls:

```
// 1. Upload the image (multipart)
const fd = new FormData();
fd.append("file", file);
fd.append("folder", "avatars");
const up = await api("/v1/admin/upload", { method: "POST", body: fd });
// → { status: true, uploaded_file: "photo_65f1c2.jpg", folder: "avatars" }

// 2. Save it on the account
const res = await api("/v1/auth/avatar", { method: "PATCH", body: { avatar: up.uploaded_file } });
// → { status: true, avatar: "http://…/uploads/avatars/photo_65f1c2.jpg" }
```

Despite the `/admin/` in its path, the upload route works for any logged-in user. You can also save a full `https://` image URL directly. `DELETE /v1/auth/avatar` removes the photo.

GET/v1/auth/sessionsLogged in

Lists the user's logged-in devices for a "Security" page, with `is_current: true` on this device. Takes `page` and `limit`.

##### DELETE /v1/auth/sessions

```
{}                      // log out this device
{ "session_id": 31 }    // log out one other device
{ "all": true }         // log out every other device
```

## Contact form

The website "Get in touch" form. No login needed.

POST/v1/contactPublic

| Field | Form label | Rules |
| --- | --- | --- |
| `full_name` | Full name | 2–100 characters |
| `email` | Email | Valid email, max 150 |
| `company` | Company | max 150 |
| `phone` | Phone | Digits, spaces, `+ - ( ) .`, 6–30 characters |
| `interested_in` | I am interested in… | Free text or your dropdown value, max 150 |
| `message` | Your message | 10–5000 characters |
| `page_url` | *hidden* | Optional: the page the form was sent from (`location.href`) |
| `website` | *hidden trap* | Must stay **empty** (see below) |

```
→ 201 { "status": true, "message": "Thank you! Your message has been sent. We will get back to you soon.", "id": 57 }
```

##### Errors

**422**validation, message names the field**429**more than 5 messages from this network in an hour

**Spam trap:** add an input named `website` that people can't see, and send its value with the form. Bots fill every field, so the API quietly discards any message where it isn't empty.

```
<div aria-hidden="true" style="position:absolute;left:-9999px">
  <label for="website">Website</label>
  <input id="website" name="website" tabindex="-1" autocomplete="off">
</div>
```

## Candidate profile

The logged-in user's own job-seeker profile. Every field is optional and can be saved section by section.

GET/v1/candidate/profileLogged in

```
{
  "status": true,
  "data": {
    "id": 12, "name": "Priya Shah", "email": "priya@example.com", "username": "priya4821",
    "avatar": null, "is_verified": true, "joined_at": "2026-12-02 16:02:22",

    "phone": "+44 7700 900123", "dob": "1994-05-18", "address": null,
    "city": "London", "state": null, "country": "United Kingdom",

    "headline": "Senior PHP Developer", "current_job_title": "Backend Developer",
    "current_company": "Acme Ltd", "total_experience": 6.5,
    "highest_qualification": "BSc Computer Science",
    "skills": ["PHP", "MySQL", "Laravel"],
    "summary": "Backend engineer focused on…",
    "linkedin_url": "https://linkedin.com/in/priyashah", "portfolio_url": null,

    "job_seeking_status": "actively_looking", "notice_period": "1_month",
    "current_salary": 52000, "expected_salary": 65000, "salary_currency": "GBP",
    "preferred_job_type": "full_time", "preferred_work_mode": "hybrid",
    "preferred_locations": "London, Remote UK", "willing_to_relocate": true,

    "resume": {
      "file_name": "Priya Shah CV.pdf", "mime_type": "application/pdf",
      "size": 184213, "uploaded_at": "2026-12-02 16:10:05"
    },
    "profile_completion": 92,
    "profile_updated_at": "2026-12-02 16:10:05"
  }
}
```

Fields that were never filled in come back as `null`, and `skills` as `[]`. `resume` is `null` until one is uploaded.

GET/v1/candidate/profile?options=1Logged in

Returns the allowed values for each dropdown (see [Option values](#options)). Map them to labels in the frontend, for example `1_month` → "1 month".

PUT/v1/candidate/profileLogged in

Send only the fields on the form being saved. `PATCH` works the same way. To clear a field, send `null` or `""`. The response returns the full updated profile in `data`.

| Group | Fields |
| --- | --- |
| Personal | `name``phone``dob``address``city``state``country` |
| Professional | `headline``current_job_title``current_company``total_experience``highest_qualification``skills``summary``linkedin_url``portfolio_url` |
| Preferences | `job_seeking_status``notice_period``current_salary``expected_salary``salary_currency``preferred_job_type``preferred_work_mode``preferred_locations``willing_to_relocate` |

```
await api("/v1/candidate/profile", {
  method: "PUT",
  body: {
    headline: "Senior PHP Developer",
    total_experience: 6.5,
    skills: ["PHP", "MySQL", "Laravel"],     // or "PHP, MySQL, Laravel"
    notice_period: "1_month",
    expected_salary: 65000,
    salary_currency: "GBP",
    willing_to_relocate: true,
  },
});
```

Candidates can't set their pipeline `status`, `rating` or `admin_note`; the API ignores those fields from them. See [Field rules](#limits) for validation.

##### Errors

**400**no known fields sent**422**validation, message names the field

## Resume

Each candidate has one resume, and uploading again replaces it. The file is private: only that user and admins can download it, so it has no public link.

POST/v1/candidate/resumeLogged in

`multipart/form-data` with the file in the field **`resume`**. Accepts PDF, DOC or DOCX up to 5 MB. Check type and size in the browser too, to give faster feedback.

```
<input type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document">

const fd = new FormData();
fd.append("resume", file);
const res = await api("/v1/candidate/resume", { method: "POST", body: fd });
// 201 first upload / 200 replaced
// → { status: true, message: "Resume uploaded successfully.", resume: { file_name, mime_type, size, uploaded_at } }
```

##### Errors

**400**no file, wrong type, or over 5 MB**413**file far too large

GET/v1/candidate/resumeLogged in

Returns just the resume info: `{ status: true, data: { file_name, mime_type, size, uploaded_at } }`, or `data: null`.

##### View or download the file

| Query | Result |
| --- | --- |
| `?download=1` | Downloads the file with its original name |
| `?view=1` | Opens PDFs in the browser (DOC and DOCX still download) |

With cookie login, a plain link works: `<a href="…/v1/candidate/resume?view=1" target="_blank">`. With Bearer tokens, fetch the file as a blob:

```
export async function downloadFile(path) {
  const res = await fetch(API + path, { credentials: "include" });
  if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => null));

  const cd = res.headers.get("Content-Disposition") ?? "";
  const name = decodeURIComponent(cd.match(/filename\*=UTF-8''([^;]+)/)?.[1] ?? "resume");

  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

downloadFile("/v1/candidate/resume?download=1");
```

##### Errors

**404**no resume uploaded

DELETE/v1/candidate/resumeLogged in

Removes the resume. Ask the user to confirm first.

```
→ 200 { "status": true, "message": "Resume deleted successfully." }
```

## Roles & access keys

Every admin route needs a login and a role. Read both from `user.role` and `user.access` in the login response or `GET /v1/auth/profile`, and use them to hide menu items.

| Role | Who | Admin access |
| --- | --- | --- |
| `user` | Candidates / job seekers | None |
| `admin` | Recruiters and staff | Only the sections switched on in `access` |
| `superadmin` | Owners | Everything, and the only role that can change roles and access |

| Access key | Unlocks |
| --- | --- |
| `candidates` | Candidates list, pipeline, resumes |
| `contact` | Contact messages |
| `users-view` | Users list |
| `users-create` | Add user |
| `users-edit` | Edit user, reset password |
| `users-delete` | Delete user |

```
// user.access example for a recruiter
{ "candidates": true, "contact": true, "users-view": true }

const can = (user, key) => user.role === "superadmin" || (user.role === "admin" && user.access?.[key] === true);
```

Hiding a menu item is only for convenience. The API checks access on every request and answers `403 { "error": "Access denied" }`.

## Candidates

The recruiter view of job seekers. Access key: `candidates`.

GET/v1/admin/candidatescandidates

Paginated list of users with role `user`. Each row has the full candidate profile plus the recruiter fields below.

| Query | Filter |
| --- | --- |
| `search` | Name, email, phone, headline, job title, company, skills, city |
| `status` | Pipeline stage (see [options](#options)) |
| `skill` | One skill, not case-sensitive |
| `min_experience`, `max_experience` | Years |
| `has_resume` | `1` has a resume, `0` doesn't |
| `job_seeking_status`, `notice_period`, `preferred_job_type`, `preferred_work_mode` | Exact value |
| `city`, `country` | Partial match |
| `date_from`, `date_to` | Sign-up date, `YYYY-MM-DD` |
| `sort_by` | `created_at` (default), `updated_at`, `name`, `total_experience`, `resume_uploaded_at`, `rating`, `status` |
| `sort_dir` | `desc` (default) or `asc` |

##### Extra fields on each row (admin only)

```
"role": "user",
"status": "shortlisted", "rating": 4, "admin_note": "Strong PHP, call Monday",
"reviewed_by": 3, "reviewer_name": "Anita Rao", "reviewed_at": "2026-12-02 16:20:11",
"updated_by": 3, "updater_name": "Anita Rao",
"profile_created_at": "2026-12-02 16:02:40"
```

GET/v1/admin/candidates?id=12candidates

One candidate, in the same shape as a list row.

| Also on this URL | Returns |
| --- | --- |
| `?id=12&resume=1` | Downloads their resume (use `downloadFile` above) |
| `?id=12&view=1` | Opens the PDF resume in the browser |
| `?stats=1` | Dashboard counts (below) |
| `?options=1` | Dropdown values, including pipeline `status` |

```
// ?stats=1
{ "status": true, "data": {
  "total": 214, "with_resume": 171, "joined_today": 6, "joined_last_7_days": 38,
  "resumes_last_7_days": 29, "actively_looking": 120,
  "by_status": { "new": 140, "screening": 30, "shortlisted": 18, "interviewing": 12,
                 "offered": 4, "placed": 6, "on_hold": 2, "rejected": 2 }
}}
```

PUT/v1/admin/candidatescandidates

Moves a candidate through the pipeline, rates them or adds a note. A recruiter can also correct any profile field. Changing `status`, `rating` or `admin_note` records who reviewed it and when.

```
{ "id": 12, "status": "interviewing", "rating": 4, "admin_note": "1st interview Tue 10am" }
→ 200 { "status": true, "message": "Candidate updated successfully.", "data": { …updated candidate } }
```

##### Errors

**400**no id or no fields**404**not found**422**invalid status, or rating not 1–5

DELETE/v1/admin/candidatescandidates

`{ "id": 12 }` deletes that candidate's **resume only**. To delete the whole account, use [Users](#admin-users).

## Contact messages

Enquiries from the website form, plus ones staff add by hand. Access key: `contact`.

GET/v1/admin/contactcontact

| Query | Filter |
| --- | --- |
| `search` | Name, email, company, phone, interest, message, note |
| `status` | `new`, `in_progress`, `resolved`, `closed`, `spam` |
| `priority` | `low`, `normal`, `high`, `urgent` |
| `assigned_to` | Admin user id, or `none` for unassigned |
| `interested_in`, `source`, `email` | Exact value |
| `date_from`, `date_to` | `YYYY-MM-DD` |
| `include_spam=1` | Spam is hidden unless this is set or `status=spam` |
| `sort_by` / `sort_dir` | `created_at`, `updated_at`, `status`, `priority` (urgent first), `full_name` |

```
// one row
{
  "id": 57, "full_name": "Tom Hughes", "email": "tom@northwind.co.uk", "company": "Northwind",
  "phone": "+44 20 7946 0958", "interested_in": "Permanent hiring",
  "message": "We need two backend developers…",
  "status": "in_progress", "priority": "high",
  "assigned_to": 3, "assignee_name": "Anita Rao", "assignee_avatar": null,
  "admin_note": "Sent rate card", "resolved_by": null, "resolver_name": null, "resolved_at": null,
  "source": "website", "page_url": "https://…/contact", "ip_address": "…", "user_agent": "…",
  "created_by": null, "creator_name": null, "updated_by": 3, "updater_name": "Anita Rao",
  "created_at": "2026-12-02 11:04:51", "updated_at": "2026-12-02 12:30:02"
}
```

`?id=57` returns one message. `?stats=1` returns `total, today, last_7_days, last_30_days, unassigned_open, by_status, open_by_priority, by_interest`.

POST/v1/admin/contactcontact

Adds an enquiry that came in by phone or email. It takes the same fields as the public form, plus `source` (for example `phone` or `email`), `status`, `priority`, `assigned_to` and `admin_note`. `created_by` is set to the logged-in admin.

PUT/v1/admin/contactcontact

```
{ "id": 57, "status": "resolved", "admin_note": "Contract signed" }
```

Editable: `status, priority, assigned_to, admin_note, full_name, email, company, phone, interested_in`. The original message can't be edited. Setting `resolved` fills `resolved_by` and `resolved_at`; moving back to `new` or `in_progress` clears them. `assigned_to` must be an admin or superadmin; send `null` to unassign.

DELETE/v1/admin/contactcontact

`{ "id": 57 }` deletes it permanently. To keep a record, set `status: "spam"` or `"closed"` instead.

## Users

All accounts: candidates, recruiters and owners. Access keys: `users-view`, `users-create`, `users-edit`, `users-delete`.

GET/v1/admin/usersusers-view

Takes `search` (name, email, username, city, state, country, phone) and filters on any column, for example `role=admin`, `is_verified=0` or `city=London`. Newest first. The response also includes `total_users`.

```
// one row
{ "id": 3, "username": "anita.r", "google_id": null, "email": "anita@akira…", "name": "Anita Rao",
  "role": "admin", "access": { "candidates": true, "contact": true }, "avatar": null,
  "points": 0, "is_verified": 1, "created_at": "…",
  "address": null, "city": "London", "district": null, "state": null, "country": "UK", "phone": null, "dob": null }
```

POST/v1/admin/usersusers-create

```
{
  "name": "Anita Rao", "email": "anita@akira.example", "password": "TempPass#2026",
  "is_verified": true,                                    // can log in straight away, no email code
  "role": "admin", "access": { "candidates": true }       // superadmin only
}
→ 201 { "status": true, "message": "User registered successfully.", "id": 15 }
```

##### Errors

**403**role/access sent by a non-superadmin**409**email exists**422**bad email, password under 8 characters, or invalid role

PUT/v1/admin/usersusers-edit

```
{ "id": 15, "name": "Anita R.", "city": "Leeds", "is_verified": true }
{ "id": 15, "password": "NewTemp#2026" }                         // resets the password and logs them out everywhere
{ "id": 15, "role": "admin", "access": { "candidates": true, "contact": true } }   // superadmin only
```

Editable: `name, email, password, username, avatar, is_verified, address, city, district, state, country, phone, dob`; `role` and `access` for a superadmin. `access` replaces the whole object, so send every key that should stay on.

##### Errors

**403**role/access or a superadmin edited by a non-superadmin**404**not found**409**email or username taken**422**validation

DELETE/v1/admin/usersusers-delete

`{ "id": 15 }` deletes the account with its profile, resume and sessions. This can't be undone, so build a confirm step into the screen.

##### Errors

**400**trying to delete yourself**403**deleting a superadmin as a non-superadmin**404**not found

## Option values

Send the value; show your own label. The API rejects anything else with `422`.

| Field | Values |
| --- | --- |
| `job_seeking_status` | `actively_looking``open_to_offers``not_looking` |
| `notice_period` | `immediate``1_week``2_weeks``1_month``2_months``3_months``more_than_3_months` |
| `preferred_job_type` | `full_time``part_time``contract``temporary``internship``any` |
| `preferred_work_mode` | `onsite``remote``hybrid``any` |
| Candidate `status` (admin) | `new``screening``shortlisted``interviewing``offered``placed``on_hold``rejected` |
| Contact `status` (admin) | `new``in_progress``resolved``closed``spam` |
| Contact `priority` (admin) | `low``normal``high``urgent` |
| User `role` | `user``admin``superadmin` |

## Field rules

Mirror these in the forms so people see problems before they submit.

| Field | Rule |
| --- | --- |
| `name` | 2–50 characters |
| `phone` | 6–20 characters (30 on the contact form): digits, spaces, `+ - ( ) .` |
| `dob` | `YYYY-MM-DD`, age 14–100 |
| `headline`, `current_job_title`, `current_company`, `highest_qualification` | max 150 |
| `total_experience` | Number of years, 0–60, one decimal place (e.g. `6.5`) |
| `skills` | Array or comma-separated text; up to 50 skills, 50 characters each; duplicates removed |
| `summary` | max 3000, line breaks kept |
| `linkedin_url`, `portfolio_url` | Valid URL; `https://` is added if missing |
| `current_salary`, `expected_salary` | Positive number (yearly figure recommended) |
| `salary_currency` | 3-letter code: `GBP`, `USD`, `INR`… |
| `preferred_locations` | max 255, free text |
| `willing_to_relocate` | `true` / `false` |
| `rating` (admin) | Whole number 1–5 |
| Resume file | PDF, DOC or DOCX, max 5 MB |
| Contact `message` | 10–5000 characters |
| Password | Minimum 8 characters (admin-set passwords are checked by the API) |

Dates and times come back as `YYYY-MM-DD HH:MM:SS` in India time (UTC+05:30), the server's timezone setting.