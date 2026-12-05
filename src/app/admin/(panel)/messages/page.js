"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Search, Download, Trash2, ChevronLeft, ChevronRight, X, RotateCcw, Phone, Building2, Plus, Clock, CircleCheck, CircleSlash, ShieldAlert } from "lucide-react";
import { useAuth } from "@/components/admin/AuthProvider";
import { Avatar, Button, Card, ConfirmDialog, EmptyState, Field, Modal, PriorityBadge, PRIORITY, Select, Skeleton, STATUS, StatusBadge, cx, inputClass, shortInterest, timeAgo, useToast } from "@/components/admin/ui";
import { usePanel } from "@/components/admin/PanelContext";
import { contactInterests } from "@/data/contact-interests";
import { createContact, deleteContact, fetchAllContacts, getContactStats, listAssignees, listContacts, toEntries, updateContact } from "@/lib/admin-api";

const TABS = [{ key: "", label: "All" }, ...Object.entries(STATUS).map(([key, s]) => ({ key, label: s.label }))];
const SORTS = [
  { value: "created_at:desc", label: "Newest first" },
  { value: "created_at:asc", label: "Oldest first" },
  { value: "priority:desc", label: "Priority (urgent first)" },
  { value: "updated_at:desc", label: "Recently updated" },
  { value: "full_name:asc", label: "Name A–Z" },
];
const LIMIT = 15;

export default function MessagesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Messages />
    </Suspense>
  );
}

function Messages() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const toast = useToast();
  const { user } = useAuth();
  const { refreshCounts } = usePanel();

  const search = params.get("search") || params.get("q") || "";
  const status = params.get("status") || "";
  const priority = params.get("priority") || "";
  const assigned = params.get("assigned_to") || "";
  const interest = params.get("interested_in") || "";
  const sort = params.get("sort") || "created_at:desc";
  const page = Math.max(1, Number(params.get("page")) || 1);

  const [data, setData] = useState(null);
  const [counts, setCounts] = useState({});
  const [assignees, setAssignees] = useState([]);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState([]);
  const [searchBox, setSearchBox] = useState(search);
  const [confirm, setConfirm] = useState(false);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);

  const setParams = useCallback(
    (patch) => {
      const next = new URLSearchParams(params.toString());
      next.delete("q");
      for (const [k, v] of Object.entries(patch)) {
        if (v === "" || v == null) next.delete(k);
        else next.set(k, String(v));
      }
      if (!("page" in patch)) next.delete("page");
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [params, pathname, router],
  );

  const [sortBy, sortDir] = sort.split(":");
  const query = { search, status, priority, assigned_to: assigned, interested_in: interest, sort_by: sortBy, sort_dir: sortDir };

  const load = useCallback(() => {
    setError("");
    return listContacts({ search, status, priority, assigned_to: assigned, interested_in: interest, sort_by: sortBy, sort_dir: sortDir, page, limit: LIMIT })
      .then(setData)
      .catch((e) => setError(e.message));
  }, [search, status, priority, assigned, interest, sortBy, sortDir, page]);

  const loadCounts = useCallback(() => {
    getContactStats()
      .then((s) => setCounts(Object.fromEntries(toEntries(s.by_status).map((e) => [e.key, e.count]))))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setSelected([]);
    load();
  }, [load]);

  useEffect(() => {
    loadCounts();
    listAssignees().then(setAssignees);
  }, [loadCounts]);

  useEffect(() => setSearchBox(search), [search]);

  useEffect(() => {
    if (searchBox === search) return;
    const t = setTimeout(() => setParams({ search: searchBox }), 400);
    return () => clearTimeout(t);
  }, [searchBox, search, setParams]);

  const items = data?.data || [];
  const total = data?.count ?? 0;
  const pages = data?.total_pages || 1;
  const allChecked = items.length > 0 && items.every((m) => selected.includes(m.id));
  const toggleAll = () => setSelected(allChecked ? [] : items.map((m) => m.id));
  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const afterChange = async () => {
    setSelected([]);
    await load();
    loadCounts();
    refreshCounts();
  };

  // The API updates one message per request, so bulk actions send one request each.
  const bulkStatus = async (next) => {
    setBusy(true);
    const results = await Promise.allSettled(selected.map((id) => updateContact(id, { status: next })));
    const failed = results.filter((r) => r.status === "rejected");
    toast(failed.length ? `${failed.length} couldn't be updated: ${failed[0].reason.message}` : `Marked ${selected.length} as ${STATUS[next].label.toLowerCase()}`, failed.length ? "error" : "success");
    await afterChange();
    setBusy(false);
  };

  const onDelete = async () => {
    setBusy(true);
    const results = await Promise.allSettled(selected.map((id) => deleteContact(id)));
    const failed = results.filter((r) => r.status === "rejected");
    toast(failed.length ? `${failed.length} couldn't be deleted: ${failed[0].reason.message}` : `${selected.length} message${selected.length === 1 ? "" : "s"} deleted`, failed.length ? "error" : "success");
    setConfirm(false);
    await afterChange();
    setBusy(false);
  };

  const onExport = async () => {
    setExporting(true);
    try {
      const rows = await fetchAllContacts(query);
      downloadCsv(rows);
      toast(`Exported ${rows.length} message${rows.length === 1 ? "" : "s"}`);
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setExporting(false);
    }
  };

  const filtersActive = search || priority || assigned || interest;
  const resetFilters = () => {
    setSearchBox("");
    setParams({ search: "", priority: "", assigned_to: "", interested_in: "" });
  };
  const allCount = Object.entries(counts).reduce((a, [k, v]) => (k === "spam" ? a : a + v), 0);

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl text-ink-900 sm:text-4xl">Messages</h1>
          <p className="mt-1 text-ink-700/70">Enquiries from the website&apos;s contact form, plus ones your team adds.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onExport} loading={exporting}>
            {!exporting && <Download className="h-4 w-4" />} Export CSV
          </Button>
          <Button onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" /> Add enquiry
          </Button>
        </div>
      </div>

      {/* status tabs */}
      <div className="-mx-4 mt-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="inline-flex gap-1 rounded-2xl border border-brand-100 bg-white p-1 shadow-sm">
          {TABS.map((t) => {
            const active = status === t.key;
            const count = t.key ? counts[t.key] : allCount;
            return (
              <button
                key={t.key || "all"}
                onClick={() => setParams({ status: t.key })}
                className={cx("relative flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors", active ? "text-white" : "text-ink-700/70 hover:text-ink-900")}
              >
                {active && <motion.span layoutId="msg-tab" className="absolute inset-0 rounded-xl bg-brand-600" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                <span className="relative">{t.label}</span>
                {count !== undefined && (
                  <span className={cx("relative rounded-full px-1.5 text-[11px] tabular-nums", active ? "bg-white/20" : t.key === "new" && count ? "bg-[#f07e1a] text-white" : "bg-brand-50")}>{count}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <Card className="mt-4 overflow-hidden">
        {/* filters */}
        <div className="grid gap-3 border-b border-brand-100 p-4 md:grid-cols-2 xl:grid-cols-[1fr_auto_auto_auto_auto_auto]">
          <div className="relative md:col-span-2 xl:col-span-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-700/40" />
            <input
              value={searchBox}
              onChange={(e) => setSearchBox(e.target.value)}
              placeholder="Search name, email, company, message, note…"
              aria-label="Search messages"
              className="h-10 w-full rounded-xl border border-brand-100 bg-white pl-10 pr-9 text-sm placeholder:text-ink-700/40 focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-100"
            />
            {searchBox && (
              <button onClick={() => setSearchBox("")} className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-ink-700/50 hover:bg-brand-50" aria-label="Clear search">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <Select value={priority} onChange={(e) => setParams({ priority: e.target.value })} aria-label="Filter by priority" className="h-10 py-0 xl:w-40">
            <option value="">Any priority</option>
            {Object.entries(PRIORITY).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}
          </Select>
          <Select value={assigned} onChange={(e) => setParams({ assigned_to: e.target.value })} aria-label="Filter by assignee" className="h-10 py-0 xl:w-44">
            <option value="">Anyone</option>
            <option value="none">Unassigned</option>
            {user && <option value={user.id}>Assigned to me</option>}
            {assignees.filter((a) => a.id !== user?.id).map((a) => <option key={a.id} value={a.id}>{a.name || a.email}</option>)}
          </Select>
          <Select value={interest} onChange={(e) => setParams({ interested_in: e.target.value })} aria-label="Filter by interest" className="h-10 py-0 xl:w-44">
            <option value="">All interests</option>
            {contactInterests.map((i) => <option key={i} value={i}>{shortInterest(i)}</option>)}
          </Select>
          <Select value={sort} onChange={(e) => setParams({ sort: e.target.value === "created_at:desc" ? "" : e.target.value })} aria-label="Sort" className="h-10 py-0 xl:w-48">
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
          {filtersActive ? (
            <Button variant="ghost" size="sm" className="h-10" onClick={resetFilters}><RotateCcw className="h-3.5 w-3.5" /> Reset</Button>
          ) : <span className="hidden xl:block" />}
        </div>

        {/* bulk actions */}
        <AnimatePresence>
          {selected.length > 0 && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-b border-brand-100 bg-brand-50">
              <div className="flex flex-wrap items-center gap-2 px-4 py-2.5">
                <span className="mr-2 text-sm font-semibold text-ink-900">{selected.length} selected</span>
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => bulkStatus("in_progress")}><Clock className="h-3.5 w-3.5" /> In progress</Button>
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => bulkStatus("resolved")}><CircleCheck className="h-3.5 w-3.5" /> Resolved</Button>
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => bulkStatus("closed")}><CircleSlash className="h-3.5 w-3.5" /> Close</Button>
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => bulkStatus("spam")}><ShieldAlert className="h-3.5 w-3.5" /> Spam</Button>
                <Button size="sm" variant="danger-ghost" disabled={busy} onClick={() => setConfirm(true)}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
                <button onClick={() => setSelected([])} className="ml-auto text-xs font-semibold text-ink-700/60 hover:text-ink-900">Clear</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {error ? (
          <div className="m-4 flex items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
            <Button size="sm" variant="secondary" onClick={load}>Retry</Button>
          </div>
        ) : !data ? (
          <div className="space-y-2 p-4">{Array.from({ length: 6 }, (_, k) => <Skeleton key={k} className="h-16 w-full" />)}</div>
        ) : items.length === 0 ? (
          <EmptyState
            title={filtersActive ? "No matching messages" : "Nothing here"}
            text={filtersActive ? "Try a different search or clear the filters." : "Messages in this view will show up here."}
            action={filtersActive && <Button variant="secondary" size="sm" onClick={resetFilters}>Clear filters</Button>}
          />
        ) : (
          <>
            {/* desktop table */}
            <table className="hidden w-full text-sm md:table">
              <thead>
                <tr className="text-left text-xs font-semibold uppercase tracking-wider text-ink-700/50">
                  <th className="w-12 py-3 pl-4"><Checkbox checked={allChecked} onChange={toggleAll} label="Select all" /></th>
                  <th className="py-3 pr-4">From</th>
                  <th className="py-3 pr-4">Message</th>
                  <th className="hidden py-3 pr-4 lg:table-cell">Priority</th>
                  <th className="hidden py-3 pr-4 xl:table-cell">Assignee</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 pr-4 text-right">Received</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-100 border-t border-brand-100">
                {items.map((m) => (
                  <tr
                    key={m.id}
                    onClick={() => router.push(`/admin/messages/${m.id}`)}
                    className={cx("group cursor-pointer transition-colors hover:bg-brand-50/70", selected.includes(m.id) && "bg-brand-50", m.status === "new" && "bg-[#fffaf5]")}
                  >
                    <td className="py-3 pl-4" onClick={(e) => e.stopPropagation()}>
                      <Checkbox checked={selected.includes(m.id)} onChange={() => toggle(m.id)} label={`Select message from ${m.full_name}`} />
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-3">
                        <Avatar name={m.full_name} size={34} />
                        <div className="min-w-0">
                          <p className={cx("max-w-[200px] truncate text-ink-900", m.status === "new" ? "font-bold" : "font-semibold")}>{m.full_name}</p>
                          <p className="max-w-[200px] truncate text-xs text-ink-700/55">{m.company || m.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="max-w-0 py-3 pr-4">
                      <p className={cx("truncate", m.status === "new" ? "text-ink-900" : "text-ink-700/70")}>{m.message}</p>
                      <p className="mt-0.5 flex items-center gap-2 truncate text-xs text-ink-700/45">
                        {m.interested_in && <span>{shortInterest(m.interested_in)}</span>}
                        {m.source && m.source !== "website" && <span className="rounded bg-brand-50 px-1.5 capitalize text-brand-500">{m.source}</span>}
                      </p>
                    </td>
                    <td className="hidden py-3 pr-4 lg:table-cell"><PriorityBadge priority={m.priority} /></td>
                    <td className="hidden py-3 pr-4 xl:table-cell">
                      {m.assigned_to ? (
                        <span className="flex items-center gap-2 text-xs text-ink-800" title={m.assignee_name}>
                          <Avatar name={m.assignee_name} image={m.assignee_avatar} size={24} />
                          <span className="max-w-[110px] truncate">{m.assignee_name}</span>
                        </span>
                      ) : (
                        <span className="text-xs text-ink-700/40">Unassigned</span>
                      )}
                    </td>
                    <td className="py-3 pr-4"><StatusBadge status={m.status} /></td>
                    <td className="whitespace-nowrap py-3 pr-4 text-right text-xs text-ink-700/55">{timeAgo(m.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* mobile cards */}
            <ul className="divide-y divide-brand-100 md:hidden">
              {items.map((m) => (
                <li key={m.id} className={cx("flex gap-3 p-4", m.status === "new" && "bg-[#fffaf5]")}>
                  <div className="pt-1">
                    <Checkbox checked={selected.includes(m.id)} onChange={() => toggle(m.id)} label={`Select message from ${m.full_name}`} />
                  </div>
                  <Link href={`/admin/messages/${m.id}`} className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className={cx("truncate text-ink-900", m.status === "new" ? "font-bold" : "font-semibold")}>{m.full_name}</p>
                      <span className="shrink-0 text-xs text-ink-700/50">{timeAgo(m.created_at)}</span>
                    </div>
                    <p className="mt-0.5 flex items-center gap-3 text-xs text-ink-700/55">
                      {m.company && <span className="flex items-center gap-1 truncate"><Building2 className="h-3 w-3" />{m.company}</span>}
                      {m.phone && <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{m.phone}</span>}
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-sm text-ink-700/75">{m.message}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <StatusBadge status={m.status} />
                      <PriorityBadge priority={m.priority} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-between border-t border-brand-100 px-4 py-3 text-sm">
              <p className="text-ink-700/60">
                Showing <b className="text-ink-900">{(page - 1) * LIMIT + 1}–{(page - 1) * LIMIT + items.length}</b> of <b className="text-ink-900">{total}</b>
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

      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={onDelete}
        loading={busy}
        title={`Delete ${selected.length} message${selected.length === 1 ? "" : "s"}?`}
        text="This permanently deletes the selected messages. To keep a record instead, mark them as Closed or Spam."
      />

      <AddEnquiryModal
        open={adding}
        onClose={() => setAdding(false)}
        assignees={assignees}
        onCreated={async (res) => {
          toast(res.message || "Enquiry added");
          await afterChange();
          if (res.id) router.push(`/admin/messages/${res.id}`);
        }}
      />
    </div>
  );
}

const emptyEnquiry = { full_name: "", email: "", company: "", phone: "", interested_in: "", message: "", source: "phone", priority: "normal", assigned_to: "", admin_note: "" };

function AddEnquiryModal({ open, onClose, onCreated, assignees }) {
  const [f, setF] = useState(emptyEnquiry);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  useEffect(() => {
    if (open) {
      setF(emptyEnquiry);
      setError("");
    }
  }, [open]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await createContact({ ...f, assigned_to: f.assigned_to ? Number(f.assigned_to) : null });
      onClose();
      onCreated(res);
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
      title="Add enquiry"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="add-enquiry" loading={busy}>Add enquiry</Button>
        </>
      }
    >
      <form id="add-enquiry" onSubmit={submit} className="space-y-4">
        <p className="text-sm text-ink-700/65">For enquiries that came in by phone, email or in person.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name *"><input required minLength={2} maxLength={100} value={f.full_name} onChange={set("full_name")} className={inputClass} /></Field>
          <Field label="Email *"><input required type="email" maxLength={150} value={f.email} onChange={set("email")} className={inputClass} /></Field>
          <Field label="Company"><input maxLength={150} value={f.company} onChange={set("company")} className={inputClass} /></Field>
          <Field label="Phone"><input maxLength={30} value={f.phone} onChange={set("phone")} className={inputClass} /></Field>
        </div>
        <Field label="Interested in">
          <Select value={f.interested_in} onChange={set("interested_in")}>
            <option value="">Not specified</option>
            {contactInterests.map((i) => <option key={i} value={i}>{i}</option>)}
          </Select>
        </Field>
        <Field label="Message *">
          <textarea required minLength={10} maxLength={5000} rows={4} value={f.message} onChange={set("message")} className={`${inputClass} resize-none`} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Source">
            <Select value={f.source} onChange={set("source")}>
              <option value="phone">Phone</option>
              <option value="email">Email</option>
              <option value="in_person">In person</option>
              <option value="referral">Referral</option>
              <option value="other">Other</option>
            </Select>
          </Field>
          <Field label="Priority">
            <Select value={f.priority} onChange={set("priority")}>
              {Object.entries(PRIORITY).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}
            </Select>
          </Field>
          <Field label="Assign to">
            <Select value={f.assigned_to} onChange={set("assigned_to")}>
              <option value="">Unassigned</option>
              {assignees.map((a) => <option key={a.id} value={a.id}>{a.name || a.email}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Internal note"><input value={f.admin_note} onChange={set("admin_note")} className={inputClass} placeholder="Optional" /></Field>
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      </form>
    </Modal>
  );
}

function Checkbox({ checked, onChange, label }) {
  return <input type="checkbox" checked={checked} onChange={onChange} aria-label={label} className="h-4 w-4 cursor-pointer rounded border-brand-200 accent-brand-600" />;
}

function downloadCsv(rows) {
  const cols = ["id", "created_at", "full_name", "email", "company", "phone", "interested_in", "status", "priority", "assignee_name", "source", "admin_note", "message"];
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\r\n");
  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `akira-messages-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
