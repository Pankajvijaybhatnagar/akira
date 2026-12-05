"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { Mail, MailPlus, Search, X, Trash2, ChevronLeft, ChevronRight, Download, Users, UserCheck, UserX, Power, PowerOff } from "lucide-react";
import { useAuth } from "@/components/admin/AuthProvider";
import { Button, Card, EmptyState, Field, Modal, Skeleton, cx, fullDate, inputClass, timeAgo, useToast } from "@/components/admin/ui";
import { addSubscriber, can, deleteSubscriber, listSubscribers, setSubscriberActive } from "@/lib/admin-api";

const EASE = [0.22, 1, 0.36, 1];
const LIMIT = 15;
const TABS = [
  { key: "", label: "All" },
  { key: "1", label: "Active" },
  { key: "0", label: "Unsubscribed" },
];
const isOn = (s) => s.is_active === true || Number(s.is_active) === 1;
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/+$/, "");

export default function NewsletterPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Subscribers />
    </Suspense>
  );
}

function Subscribers() {
  const { user: me } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const toast = useToast();

  const status = params.get("status") || ""; // "" | "1" | "0"
  const search = params.get("search") || "";
  const page = Math.max(1, Number(params.get("page")) || 1);

  const [data, setData] = useState(null);
  const [stats, setStats] = useState(null); // { total, active, inactive }
  const [error, setError] = useState("");
  const [searchBox, setSearchBox] = useState(search);
  const [adding, setAdding] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [pending, setPending] = useState(null); // { id, kind: "toggle" | "delete" } while a request runs
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (me && !can(me, "subscribers")) router.replace("/admin");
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
    return listSubscribers({ page, limit: LIMIT, search, is_active: status })
      .then(setData)
      .catch((e) => setError(e.message));
  }, [page, search, status]);

  // the three numbers at the top (count = rows matching the filter, so ask with limit 1)
  const loadStats = useCallback(() => {
    Promise.all([listSubscribers({ limit: 1, is_active: 1 }), listSubscribers({ limit: 1, is_active: 0 })])
      .then(([a, i]) => setStats({ total: a.total_entries ?? (a.count || 0) + (i.count || 0), active: a.count || 0, inactive: i.count || 0 }))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(loadStats, [loadStats]);

  const refresh = () => {
    load();
    loadStats();
  };

  useEffect(() => setSearchBox(search), [search]);
  useEffect(() => {
    if (searchBox === search) return;
    const t = setTimeout(() => setParams({ search: searchBox.trim() }), 400);
    return () => clearTimeout(t);
  }, [searchBox, search, setParams]);

  const onToggle = async (s, active = !isOn(s)) => {
    setPending({ id: s.id, kind: "toggle" });
    try {
      await setSubscriberActive(s.id, active);
      toast(active ? `${s.email} is subscribed again` : `${s.email} unsubscribed`);
      refresh();
      return true;
    } catch (e) {
      toast(e.message, "error");
      return false;
    } finally {
      setPending(null);
    }
  };

  const onDelete = async () => {
    setPending({ id: toDelete.id, kind: "delete" });
    try {
      await deleteSubscriber(toDelete.id);
      toast(`${toDelete.email} deleted`);
      setToDelete(null);
      // last row of the last page: step back a page
      if ((data?.data?.length || 0) <= 1 && page > 1) setParams({ page: page - 1 });
      refresh();
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setPending(null);
    }
  };

  const onDeactivateInstead = async () => {
    if (await onToggle(toDelete, false)) setToDelete(null);
  };

  // Active subscribers with their personal unsubscribe link, for the email tool that sends the newsletter.
  const onExport = async () => {
    setExporting(true);
    try {
      const rows = [];
      for (let p = 1; p <= 50; p++) {
        const res = await listSubscribers({ page: p, limit: 100, is_active: 1 });
        rows.push(...(res.data || []));
        if (p >= (res.total_pages || 1)) break;
      }
      const origin = SITE_URL || window.location.origin;
      const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const csv = [
        ["email", "subscribed_at", "unsubscribe_url"].join(","),
        ...rows.map((r) => [r.email, r.subscribed_at, `${origin}/unsubscribe?email=${encodeURIComponent(r.email)}&token=${encodeURIComponent(r.token || "")}`].map(cell).join(",")),
      ].join("\r\n");
      const href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
      Object.assign(document.createElement("a"), { href, download: `newsletter-subscribers-${new Date().toISOString().slice(0, 10)}.csv` }).click();
      setTimeout(() => URL.revokeObjectURL(href), 10000);
      toast(`Exported ${rows.length} active subscriber${rows.length === 1 ? "" : "s"}`);
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setExporting(false);
    }
  };

  const items = data?.data || [];
  const pages = data?.total_pages || 1;
  const filtered = Boolean(search || status);

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl text-ink-900 sm:text-4xl">Newsletter</h1>
          <p className="mt-1 text-ink-700/70">
            People who signed up in the website footer
            {data ? (
              <>
                {" "}· <b className="text-ink-900">{data.count ?? 0}</b> of <b className="text-ink-900">{data.total_entries ?? 0}</b> subscribers
              </>
            ) : null}
            .
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onExport} loading={exporting} disabled={!stats?.active} title="Active subscribers with their unsubscribe links, for your email tool">
            {!exporting && <Download className="h-4 w-4" />} Export
          </Button>
          <Button onClick={() => setAdding(true)}>
            <MailPlus className="h-4 w-4" /> Add subscriber
          </Button>
        </div>
      </div>

      {/* stats */}
      <div className="mt-6 grid grid-cols-3 gap-3 sm:gap-4">
        <Stat icon={Users} label="Total" value={stats?.total} tone="bg-brand-50 text-brand-600" />
        <Stat icon={UserCheck} label="Active" value={stats?.active} tone="bg-emerald-50 text-emerald-600" />
        <Stat icon={UserX} label="Unsubscribed" value={stats?.inactive} tone="bg-slate-100 text-slate-500" />
      </div>

      {/* toolbar */}
      <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div className="inline-flex gap-1 rounded-2xl border border-brand-100 bg-white p-1 shadow-sm">
            {TABS.map((t) => (
              <button
                key={t.key || "all"}
                onClick={() => setParams({ status: t.key })}
                className={cx("relative whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors", status === t.key ? "text-white" : "text-ink-700/70 hover:text-ink-900")}
              >
                {status === t.key && <motion.span layoutId="sub-tab" className="absolute inset-0 rounded-xl bg-brand-600" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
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
            placeholder="Search email…"
            aria-label="Search subscribers"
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
          <div className="space-y-2 p-4">{[0, 1, 2, 3, 4].map((k) => <Skeleton key={k} className="h-14 w-full" />)}</div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Mail}
            title={filtered ? "No subscribers found" : "No subscribers yet"}
            text={filtered ? "Try a different search or filter." : "People who subscribe in the website footer will appear here."}
            action={!filtered && <Button onClick={() => setAdding(true)}><MailPlus className="h-4 w-4" /> Add subscriber</Button>}
          />
        ) : (
          <>
            <div className="hidden grid-cols-[minmax(0,1fr)_140px_190px_200px] gap-4 border-b border-brand-100 bg-brand-50/50 px-5 py-3 text-xs font-semibold uppercase tracking-wider text-ink-700/50 md:grid">
              <span>Email</span>
              <span>Status</span>
              <span>Subscribed</span>
              <span className="text-right">Actions</span>
            </div>
            <ul className="divide-y divide-brand-100">
              {items.map((s, i) => {
                const on = isOn(s);
                const toggling = !toDelete && pending?.kind === "toggle" && pending.id === s.id;
                return (
                  <motion.li
                    key={s.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.025, ease: EASE }}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-4 md:grid-cols-[minmax(0,1fr)_140px_190px_200px]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className={cx("grid h-10 w-10 shrink-0 place-items-center rounded-xl", on ? "bg-brand-50 text-brand-600" : "bg-slate-100 text-slate-400")}>
                        <Mail className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <a href={`mailto:${s.email}`} className={cx("block truncate font-semibold hover:text-brand-600", on ? "text-ink-900" : "text-ink-700/60")} title={s.email}>
                          {s.email}
                        </a>
                        <p className="text-xs text-ink-700/50 md:hidden">{timeAgo(s.subscribed_at)}</p>
                      </div>
                    </div>

                    <span className="justify-self-end md:justify-self-start">
                      <StatusPill on={on} />
                    </span>

                    <span className="hidden text-sm text-ink-700/70 md:block" title={fullDate(s.subscribed_at)}>
                      {fullDate(s.subscribed_at)}
                    </span>

                    <div className="col-span-2 flex items-center justify-end gap-1 md:col-span-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={toggling}
                        disabled={pending !== null}
                        onClick={() => onToggle(s)}
                        className={on ? "hover:!border-amber-200 hover:!bg-amber-50 hover:text-amber-700" : "hover:!border-emerald-200 hover:!bg-emerald-50 hover:text-emerald-700"}
                      >
                        {!toggling && (on ? <PowerOff className="h-3.5 w-3.5" /> : <Power className="h-3.5 w-3.5" />)}
                        {on ? "Deactivate" : "Activate"}
                      </Button>
                      <Button variant="danger-ghost" size="icon" disabled={pending !== null} onClick={() => setToDelete(s)} aria-label={`Delete ${s.email}`} title="Delete permanently">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </motion.li>
                );
              })}
            </ul>
            <div className="flex items-center justify-between border-t border-brand-100 px-4 py-3 text-sm">
              <p className="text-ink-700/60">
                {(page - 1) * LIMIT + 1}–{(page - 1) * LIMIT + items.length} of <b className="text-ink-900">{data.count}</b>
              </p>
              <div className="flex items-center gap-1">
                <Button variant="secondary" size="icon" disabled={page <= 1} onClick={() => setParams({ page: page - 1 })} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></Button>
                <span className="px-2 tabular-nums text-ink-700/70">{page} / {pages}</span>
                <Button variant="secondary" size="icon" disabled={page >= pages} onClick={() => setParams({ page: page + 1 })} aria-label="Next page"><ChevronRight className="h-4 w-4" /></Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <p className="mt-4 text-xs text-ink-700/50">
        The website doesn&apos;t send newsletters. Use <b>Export</b> to get active subscribers with their personal unsubscribe links for your email tool. Every newsletter must include that link.
      </p>

      <AddModal
        open={adding}
        onClose={() => setAdding(false)}
        onSaved={(msg) => {
          toast(msg);
          setAdding(false);
          refresh();
        }}
      />

      <Modal
        open={!!toDelete}
        onClose={() => pending === null && setToDelete(null)}
        title="Delete subscriber permanently?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setToDelete(null)} disabled={pending !== null}>Cancel</Button>
            {toDelete && isOn(toDelete) && (
              <Button variant="secondary" onClick={onDeactivateInstead} loading={pending?.kind === "toggle"} disabled={pending !== null}>
                {pending?.kind !== "toggle" && <PowerOff className="h-4 w-4" />} Deactivate instead
              </Button>
            )}
            <Button variant="danger" onClick={onDelete} loading={pending?.kind === "delete"} disabled={pending !== null}>Delete</Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-ink-700/80">
          <p>
            <b className="break-all text-ink-900">{toDelete?.email}</b> will be removed from the list for good. This can&apos;t be undone.
          </p>
          <p className="rounded-xl bg-amber-50 px-4 py-3 text-amber-800">
            Deactivating is usually the better choice: they stop getting newsletters, and you keep a record that they unsubscribed.
          </p>
        </div>
      </Modal>
    </div>
  );
}

function Stat({ icon: Icon, label, value, tone }) {
  return (
    <Card className="flex items-center gap-3 p-3 sm:gap-4 sm:p-5">
      <span className={cx("hidden h-11 w-11 shrink-0 place-items-center rounded-xl sm:grid", tone)}>
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold text-ink-700/60 sm:text-sm">{label}</p>
        {value === undefined ? <Skeleton className="mt-1 h-7 w-12" /> : <p className="font-display text-2xl tabular-nums text-ink-900 sm:text-3xl">{value}</p>}
      </div>
    </Card>
  );
}

function StatusPill({ on }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset",
        on ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-slate-100 text-slate-600 ring-slate-200",
      )}
    >
      <span className={cx("h-1.5 w-1.5 rounded-full", on ? "bg-emerald-500" : "bg-slate-400")} />
      {on ? "Active" : "Unsubscribed"}
    </span>
  );
}

function AddModal({ open, onClose, onSaved }) {
  const [email, setEmail] = useState("");
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setEmail("");
    setActive(true);
    setError("");
  }, [open]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await addSubscriber(email, active);
      onSaved(/reactivat/i.test(res?.message || "") ? `${email.trim()} was unsubscribed and is now active again` : `${email.trim()} added`);
    } catch (err) {
      setError(err.status === 409 ? "This email is already subscribed." : err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add subscriber"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="subscriber-form" loading={busy}>Add subscriber</Button>
        </>
      }
    >
      <form id="subscriber-form" onSubmit={submit} className="space-y-4">
        <Field label="Email" hint="An address that was unsubscribed before is reactivated.">
          <input required autoFocus type="email" maxLength={150} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className={inputClass} />
        </Field>
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-brand-100 p-3">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="mt-0.5 h-4 w-4 accent-brand-600" />
          <span>
            <span className="block text-sm font-semibold text-ink-900">Active</span>
            <span className="block text-xs text-ink-700/60">Only add people who agreed to receive the newsletter.</span>
          </span>
        </label>
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      </form>
    </Modal>
  );
}
