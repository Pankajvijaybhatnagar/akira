"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { UserPlus, Search, X, Pencil, Trash2, Eye, EyeOff, BadgeCheck, Clock, ChevronLeft, ChevronRight, Crown, ShieldCheck, User } from "lucide-react";
import { useAuth } from "@/components/admin/AuthProvider";
import { GoogleIcon } from "@/components/admin/GoogleSignInButton";
import { Avatar, Button, Card, ConfirmDialog, EmptyState, Field, Modal, Select, Skeleton, cx, inputClass, timeAgo, useToast } from "@/components/admin/ui";
import { ACCESS_KEYS, can, createUser, deleteUser, listUsers, updateUser } from "@/lib/admin-api";

const EASE = [0.22, 1, 0.36, 1];
const LIMIT = 15;
const ROLE = {
  superadmin: { label: "Super admin", icon: Crown, cls: "bg-[#fff1e5] text-[#b85500] ring-[#f07e1a]/30" },
  admin: { label: "Admin", icon: ShieldCheck, cls: "bg-brand-50 text-brand-600 ring-brand-200" },
  user: { label: "Candidate", icon: User, cls: "bg-slate-100 text-slate-600 ring-slate-200" },
};
const TABS = [
  { key: "", label: "All" },
  { key: "superadmin", label: "Super admins" },
  { key: "admin", label: "Admins" },
  { key: "user", label: "Candidates" },
];

export default function UsersPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Users />
    </Suspense>
  );
}

function Users() {
  const { user: me } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const toast = useToast();

  const role = params.get("role") || "";
  const search = params.get("search") || "";
  const page = Math.max(1, Number(params.get("page")) || 1);

  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [searchBox, setSearchBox] = useState(search);
  const [editing, setEditing] = useState(null); // user object, or {} for "add"
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  const isSuper = me?.role === "superadmin";
  const canCreate = can(me, "users-create");
  const canEdit = can(me, "users-edit");
  const canDelete = can(me, "users-delete");

  useEffect(() => {
    if (me && !can(me, "users-view")) router.replace("/admin");
  }, [me, router]);

  const setParams = useCallback(
    (patch) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) (v === "" || v == null ? next.delete(k) : next.set(k, String(v)));
      if (!("page" in patch)) next.delete("page");
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [params, pathname, router],
  );

  const load = useCallback(() => {
    setError("");
    return listUsers({ role, search, page, limit: LIMIT }).then(setData).catch((e) => setError(e.message));
  }, [role, search, page]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => setSearchBox(search), [search]);
  useEffect(() => {
    if (searchBox === search) return;
    const t = setTimeout(() => setParams({ search: searchBox }), 400);
    return () => clearTimeout(t);
  }, [searchBox, search, setParams]);

  const onDelete = async () => {
    setBusy(true);
    try {
      await deleteUser(toDelete.id);
      toast(`${toDelete.name || toDelete.email} deleted`);
      setToDelete(null);
      load();
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const items = data?.data || [];
  const pages = data?.total_pages || 1;

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl text-ink-900 sm:text-4xl">Users</h1>
          <p className="mt-1 text-ink-700/70">
            Everyone with an account: your team and candidates{data?.total_users ? <> · <b className="text-ink-900">{data.total_users}</b> in total</> : null}.
          </p>
        </div>
        {canCreate && (
          <Button onClick={() => setEditing({})}>
            <UserPlus className="h-4 w-4" /> Add user
          </Button>
        )}
      </div>

      <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div className="inline-flex gap-1 rounded-2xl border border-brand-100 bg-white p-1 shadow-sm">
            {TABS.map((t) => (
              <button
                key={t.key || "all"}
                onClick={() => setParams({ role: t.key })}
                className={cx("relative whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors", role === t.key ? "text-white" : "text-ink-700/70 hover:text-ink-900")}
              >
                {role === t.key && <motion.span layoutId="user-tab" className="absolute inset-0 rounded-xl bg-brand-600" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                <span className="relative">{t.label}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="relative md:w-80">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-700/40" />
          <input
            value={searchBox}
            onChange={(e) => setSearchBox(e.target.value)}
            placeholder="Search name, email, username, city…"
            aria-label="Search users"
            className="h-10 w-full rounded-xl border border-brand-100 bg-white pl-10 pr-9 text-sm placeholder:text-ink-700/40 focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-100"
          />
          {searchBox && (
            <button onClick={() => setSearchBox("")} className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-ink-700/50 hover:bg-brand-50" aria-label="Clear search">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <Card className="mt-4 overflow-hidden">
        {error ? (
          <div className="m-4 flex items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
            <Button size="sm" variant="secondary" onClick={load}>Retry</Button>
          </div>
        ) : !data ? (
          <div className="space-y-2 p-4">{[0, 1, 2, 3].map((k) => <Skeleton key={k} className="h-16 w-full" />)}</div>
        ) : items.length === 0 ? (
          <EmptyState icon={User} title="No users found" text={search ? "Try a different search." : "Nobody in this group yet."} />
        ) : (
          <>
            <ul className="divide-y divide-brand-100">
              {items.map((u, i) => {
                const isMe = u.id === me?.id;
                const r = ROLE[u.role] || ROLE.user;
                const RoleIcon = r.icon;
                const locked = u.role === "superadmin" && !isSuper;
                const verified = u.is_verified === true || Number(u.is_verified) === 1;
                return (
                  <motion.li key={u.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03, ease: EASE }} className="flex flex-wrap items-center gap-4 px-5 py-4">
                    <Avatar name={u.name || u.email} image={u.avatar} size={44} />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 font-semibold text-ink-900">
                        <span className="truncate">{u.name || u.username || u.email}</span>
                        {isMe && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-500">You</span>}
                      </p>
                      <p className="truncate text-sm text-ink-700/60">
                        {u.email}
                        {u.username && <span className="text-ink-700/40"> · @{u.username}</span>}
                      </p>
                    </div>

                    <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset", r.cls)}>
                      <RoleIcon className="h-3 w-3" /> {r.label}
                    </span>

                    <span className="hidden items-center gap-1.5 text-xs md:flex" title={verified ? "Email verified" : "Email not verified"}>
                      {verified ? <BadgeCheck className="h-4 w-4 text-emerald-600" /> : <Clock className="h-4 w-4 text-ink-700/40" />}
                      <span className={verified ? "text-emerald-700" : "text-ink-700/50"}>{verified ? "Verified" : "Unverified"}</span>
                    </span>

                    {u.google_id && <span className="hidden md:block" title="Signs in with Google"><GoogleIcon className="h-4 w-4" /></span>}

                    <span className="hidden w-24 text-right text-xs text-ink-700/50 lg:block" title="Joined">{timeAgo(u.created_at)}</span>

                    <div className="flex items-center gap-1">
                      {canEdit && (
                        <Button variant="ghost" size="icon" disabled={locked} onClick={() => setEditing(u)} aria-label={`Edit ${u.name || u.email}`} title={locked ? "Only a super admin can edit this account" : "Edit"}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                      )}
                      {canDelete && (
                        <Button variant="danger-ghost" size="icon" disabled={isMe || locked} onClick={() => setToDelete(u)} aria-label={`Delete ${u.name || u.email}`} title={isMe ? "You can't delete yourself" : "Delete"}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </motion.li>
                );
              })}
            </ul>
            <div className="flex items-center justify-between border-t border-brand-100 px-4 py-3 text-sm">
              <p className="text-ink-700/60"><b className="text-ink-900">{data.count}</b> user{data.count === 1 ? "" : "s"}</p>
              <div className="flex items-center gap-1">
                <Button variant="secondary" size="icon" disabled={page <= 1} onClick={() => setParams({ page: page - 1 })} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></Button>
                <span className="px-2 tabular-nums text-ink-700/70">{page} / {pages}</span>
                <Button variant="secondary" size="icon" disabled={page >= pages} onClick={() => setParams({ page: page + 1 })} aria-label="Next page"><ChevronRight className="h-4 w-4" /></Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <UserModal
        target={editing}
        isSuper={isSuper}
        isMe={editing?.id === me?.id}
        onClose={() => setEditing(null)}
        onSaved={(msg) => {
          toast(msg);
          setEditing(null);
          load();
        }}
      />

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={onDelete}
        loading={busy}
        title={`Delete ${toDelete?.name || toDelete?.email}?`}
        text="This permanently deletes the account with its profile, resume and sessions. This can't be undone."
      />
    </div>
  );
}

function UserModal({ target, isSuper, isMe, onClose, onSaved }) {
  const open = !!target;
  const isNew = open && !target.id;
  const [f, setF] = useState({});
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  useEffect(() => {
    if (!open) return;
    setError("");
    setShow(false);
    setF({
      name: target.name || "",
      email: target.email || "",
      phone: target.phone || "",
      city: target.city || "",
      country: target.country || "",
      password: "",
      is_verified: isNew ? true : target.is_verified === true || Number(target.is_verified) === 1,
      role: target.role || (isSuper ? "admin" : "user"),
      access: { ...(target.access && typeof target.access === "object" ? target.access : isNew ? { contact: true } : {}) },
    });
  }, [open, target, isNew, isSuper]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if ((isNew || f.password) && f.password.length < 8) return setError("Password must be at least 8 characters.");
    setBusy(true);
    try {
      const body = { name: f.name.trim(), email: f.email.trim(), is_verified: f.is_verified };
      if (f.password) body.password = f.password;
      if (!isNew) Object.assign(body, { phone: f.phone || null, city: f.city || null, country: f.country || null });
      if (isSuper && !isMe) {
        body.role = f.role;
        // `access` replaces the whole object, so send every key that should stay on
        body.access = f.role === "admin" ? Object.fromEntries(ACCESS_KEYS.map(({ key }) => [key, Boolean(f.access[key])])) : {};
      }
      const res = isNew ? await createUser(body) : await updateUser(target.id, body);
      onSaved(res.message || (isNew ? "User added" : "User updated"));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isNew ? "Add user" : `Edit ${target?.name || target?.email || "user"}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="user-form" loading={busy}>{isNew ? "Add user" : "Save changes"}</Button>
        </>
      }
    >
      <form id="user-form" onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name"><input required minLength={2} maxLength={50} value={f.name || ""} onChange={set("name")} className={inputClass} /></Field>
          <Field label="Email"><input required type="email" value={f.email || ""} onChange={set("email")} className={inputClass} /></Field>
        </div>

        {!isNew && (
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Phone"><input maxLength={20} value={f.phone || ""} onChange={set("phone")} className={inputClass} /></Field>
            <Field label="City"><input value={f.city || ""} onChange={set("city")} className={inputClass} /></Field>
            <Field label="Country"><input value={f.country || ""} onChange={set("country")} className={inputClass} /></Field>
          </div>
        )}

        <Field label={isNew ? "Password" : "Reset password"} hint={isNew ? "At least 8 characters. Share it securely; they can change it after signing in." : "Leave empty to keep the current password. Setting one logs them out everywhere."}>
          <div className="relative">
            <input
              type={show ? "text" : "password"}
              required={isNew}
              value={f.password || ""}
              onChange={set("password")}
              placeholder={isNew ? "At least 8 characters" : "New password (optional)"}
              autoComplete="new-password"
              className={`${inputClass} pr-12`}
            />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-ink-700/50 hover:bg-brand-50" aria-label={show ? "Hide password" : "Show password"}>
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-brand-100 p-3">
          <input type="checkbox" checked={!!f.is_verified} onChange={set("is_verified")} className="mt-0.5 h-4 w-4 accent-brand-600" />
          <span>
            <span className="block text-sm font-semibold text-ink-900">Email verified</span>
            <span className="block text-xs text-ink-700/60">{isNew ? "They can sign in straight away without an email code." : "Unverified users must enter an emailed code before signing in."}</span>
          </span>
        </label>

        {isSuper && !isMe ? (
          <>
            <Field label="Role">
              <Select value={f.role || "user"} onChange={set("role")}>
                <option value="user">Candidate (no admin access)</option>
                <option value="admin">Admin (chosen sections)</option>
                <option value="superadmin">Super admin (everything)</option>
              </Select>
            </Field>
            {f.role === "admin" && (
              <fieldset className="rounded-xl border border-brand-100 p-4">
                <legend className="px-1 text-sm font-semibold text-ink-800">Admin access</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {ACCESS_KEYS.map(({ key, label }) => (
                    <label key={key} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm text-ink-800 hover:bg-brand-50">
                      <input
                        type="checkbox"
                        checked={!!f.access?.[key]}
                        onChange={(e) => setF((x) => ({ ...x, access: { ...x.access, [key]: e.target.checked } }))}
                        className="h-4 w-4 accent-brand-600"
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
          </>
        ) : (
          isNew && <p className="rounded-xl bg-brand-50 px-4 py-3 text-xs text-ink-700">New users are created as candidates. Only a super admin can give someone admin access.</p>
        )}

        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      </form>
    </Modal>
  );
}
