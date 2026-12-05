"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ArrowLeft, Mail, Phone, Building2, Copy, Trash2, Calendar, Tag, StickyNote, Reply, Check, Globe2, UserCheck, History, Pencil } from "lucide-react";
import { useAuth } from "@/components/admin/AuthProvider";
import { Avatar, Button, Card, ConfirmDialog, EmptyState, Field, Modal, PRIORITY, Select, Skeleton, STATUS, StatusBadge, cx, fullDate, humanize, inputClass, timeAgo, useToast } from "@/components/admin/ui";
import { usePanel } from "@/components/admin/PanelContext";
import { contactInterests } from "@/data/contact-interests";
import { deleteContact, getContact, listAssignees, updateContact } from "@/lib/admin-api";

const EASE = [0.22, 1, 0.36, 1];

export default function MessageDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const { refreshCounts } = usePanel();
  const [m, setM] = useState(null);
  const [error, setError] = useState("");
  const [assignees, setAssignees] = useState([]);
  const [note, setNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    getContact(id)
      .then((msg) => {
        if (!alive) return;
        setM(msg);
        setNote(msg.admin_note || "");
      })
      .catch((e) => alive && setError(e.message));
    listAssignees().then((a) => alive && setAssignees(a));
    return () => {
      alive = false;
    };
  }, [id]);

  const patch = async (p, msg) => {
    const prev = m;
    setM({ ...m, ...p });
    try {
      const updated = await updateContact(Number(id), p);
      if (updated) setM(updated);
      if (msg) toast(msg);
      refreshCounts();
      return true;
    } catch (e) {
      setM(prev);
      toast(e.message, "error");
      return false;
    }
  };

  const saveNote = async () => {
    setSavingNote(true);
    await patch({ admin_note: note }, "Note saved");
    setSavingNote(false);
  };

  const onDelete = async () => {
    setDeleting(true);
    try {
      await deleteContact(Number(id));
      toast("Message deleted");
      refreshCounts();
      router.replace("/admin/messages");
    } catch (e) {
      toast(e.message, "error");
      setDeleting(false);
    }
  };

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(m.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  if (error) {
    return (
      <Card>
        <EmptyState title="Message not found" text={error} action={<Link href="/admin/messages" className="text-sm font-semibold text-brand-500">Back to messages</Link>} />
      </Card>
    );
  }

  if (!m) {
    return (
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-[420px] lg:col-span-2" />
        <Skeleton className="h-[420px]" />
      </div>
    );
  }

  const replyHref = `mailto:${m.email}?subject=${encodeURIComponent("Re: Your enquiry to Akira Consulting")}&body=${encodeURIComponent(`Dear ${m.full_name},\n\nThank you for contacting Akira Consulting.\n\n\n\n---\nYour message:\n${m.message}`)}`;
  const assigneeOptions = assignees.some((a) => a.id === m.assigned_to) || !m.assigned_to ? assignees : [...assignees, { id: m.assigned_to, name: m.assignee_name }];

  return (
    <div>
      <Link href="/admin/messages" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-700/70 hover:text-ink-900">
        <ArrowLeft className="h-4 w-4" /> All messages
      </Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-3">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }} className="space-y-6 lg:col-span-2">
          <Card className="overflow-hidden">
            <div className="relative overflow-hidden bg-ink-950 px-6 py-6 sm:px-8">
              <div className="grid-pattern absolute inset-0" />
              <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[#f07e1a]/25 blur-3xl" />
              <div className="relative flex flex-wrap items-center gap-4">
                <Avatar name={m.full_name} size={56} className="ring-4 ring-white/10" />
                <div className="min-w-0 flex-1">
                  <h1 className="font-display text-2xl text-white sm:text-3xl">{m.full_name}</h1>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/65">
                    {m.company && <span className="flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5" />{m.company}</span>}
                    <span className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" />{fullDate(m.created_at)}</span>
                  </p>
                </div>
                <StatusBadge status={m.status} />
              </div>
            </div>

            <div className="px-6 py-6 sm:px-8">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-500">Message</p>
              <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-ink-900">{m.message}</p>

              <div className="mt-8 flex flex-wrap gap-2">
                <a href={replyHref} onClick={() => m.status === "new" && patch({ status: "in_progress" })} className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white shadow-lg shadow-brand-600/20 hover:bg-brand-700">
                  <Reply className="h-4 w-4" /> Reply by email
                </a>
                {m.phone && (
                  <a href={`tel:${m.phone.replace(/[^\d+]/g, "")}`} className="inline-flex h-11 items-center gap-2 rounded-xl border border-brand-100 bg-white px-4 text-sm font-semibold text-ink-800 hover:bg-brand-50">
                    <Phone className="h-4 w-4" /> Call
                  </a>
                )}
                <Button variant="secondary" onClick={copyEmail}>
                  {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy email"}
                </Button>
              </div>
            </div>
          </Card>

          <Card className="p-6 sm:p-8">
            <div className="flex items-center gap-2">
              <StickyNote className="h-5 w-5 text-[#f07e1a]" />
              <h2 className="font-display text-xl text-ink-900">Internal note</h2>
              <span className="text-sm text-ink-700/50">· only visible to your team</span>
            </div>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={4}
              placeholder="Who followed up, what was agreed, next steps…"
              aria-label="Internal note"
              className={`${inputClass} mt-4 resize-y`}
            />
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-xs text-ink-700/50">{m.updater_name ? `Last updated by ${m.updater_name} · ${timeAgo(m.updated_at)}` : ""}</p>
              <Button onClick={saveNote} loading={savingNote} disabled={note === (m.admin_note || "")}>Save note</Button>
            </div>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.08, ease: EASE }} className="space-y-6">
          <Card className="p-6">
            <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-brand-500">Status</h2>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {Object.entries(STATUS).map(([key, s]) => {
                const active = m.status === key;
                const Icon = s.icon;
                return (
                  <button
                    key={key}
                    onClick={() => !active && patch({ status: key }, `Marked as ${s.label.toLowerCase()}`)}
                    aria-pressed={active}
                    className={cx(
                      "flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-all",
                      active ? "border-brand-600 bg-brand-600 text-white shadow-lg shadow-brand-600/20" : "border-brand-100 text-ink-700 hover:border-brand-200 hover:bg-brand-50",
                    )}
                  >
                    <Icon className="h-4 w-4" /> {s.label}
                  </button>
                );
              })}
            </div>
            {m.status === "resolved" && m.resolved_at && (
              <p className="mt-3 text-xs text-emerald-700">Resolved {m.resolver_name ? `by ${m.resolver_name} ` : ""}· {fullDate(m.resolved_at)}</p>
            )}

            <div className="mt-5 grid gap-4">
              <Field label="Priority">
                <Select value={m.priority || "normal"} onChange={(e) => patch({ priority: e.target.value }, `Priority set to ${PRIORITY[e.target.value].label.toLowerCase()}`)}>
                  {Object.entries(PRIORITY).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}
                </Select>
              </Field>
              <Field label="Assigned to">
                <Select
                  value={m.assigned_to || ""}
                  onChange={(e) => {
                    const v = e.target.value ? Number(e.target.value) : null;
                    const who = assigneeOptions.find((a) => a.id === v);
                    patch({ assigned_to: v }, v ? `Assigned to ${who?.name || "admin"}` : "Unassigned");
                  }}
                >
                  <option value="">Unassigned</option>
                  {assigneeOptions.map((a) => <option key={a.id} value={a.id}>{a.id === user?.id ? `${a.name || a.email} (me)` : a.name || a.email}</option>)}
                  {!assigneeOptions.some((a) => a.id === user?.id) && user && <option value={user.id}>{user.name || user.email} (me)</option>}
                </Select>
              </Field>
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-brand-500">Contact details</h2>
              <button onClick={() => setEditing(true)} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-500 hover:text-brand-700"><Pencil className="h-3 w-3" /> Edit</button>
            </div>
            <dl className="mt-4 space-y-4 text-sm">
              <Detail icon={Mail} label="Email"><a href={`mailto:${m.email}`} className="break-all font-medium text-brand-500 hover:underline">{m.email}</a></Detail>
              <Detail icon={Phone} label="Phone">{m.phone || <span className="text-ink-700/40">Not provided</span>}</Detail>
              <Detail icon={Building2} label="Company">{m.company || <span className="text-ink-700/40">Not provided</span>}</Detail>
              <Detail icon={Tag} label="Interested in">{m.interested_in || <span className="text-ink-700/40">Not specified</span>}</Detail>
              <Detail icon={Globe2} label="Source">
                {humanize(m.source || "website")}
                {m.page_url && <a href={m.page_url} target="_blank" rel="noreferrer" className="block truncate text-xs text-brand-500 hover:underline">{m.page_url}</a>}
              </Detail>
              {m.creator_name && <Detail icon={UserCheck} label="Added by">{m.creator_name}</Detail>}
              <Detail icon={History} label="Last updated">{fullDate(m.updated_at)}</Detail>
            </dl>
            <p className="mt-5 border-t border-brand-100 pt-4 text-right font-mono text-[11px] text-ink-700/40">#{m.id}</p>
          </Card>

          <Button variant="danger-ghost" className="w-full border border-red-100" onClick={() => setConfirm(true)}>
            <Trash2 className="h-4 w-4" /> Delete message
          </Button>
        </motion.div>
      </div>

      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={onDelete}
        loading={deleting}
        title="Delete this message?"
        text={`The message from ${m.full_name} will be permanently deleted. To keep a record, mark it Closed or Spam instead.`}
      />
      <EditContactModal open={editing} onClose={() => setEditing(false)} message={m} onSave={async (p) => (await patch(p, "Contact details updated")) && setEditing(false)} />
    </div>
  );
}

function EditContactModal({ open, onClose, message, onSave }) {
  const [f, setF] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  useEffect(() => {
    if (open) setF({ full_name: message.full_name || "", email: message.email || "", company: message.company || "", phone: message.phone || "", interested_in: message.interested_in || "" });
  }, [open, message]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    await onSave(f);
    setBusy(false);
  };

  const interests = contactInterests.includes(f.interested_in) || !f.interested_in ? contactInterests : [f.interested_in, ...contactInterests];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit contact details"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="edit-contact" loading={busy}>Save</Button>
        </>
      }
    >
      <form id="edit-contact" onSubmit={submit} className="space-y-4">
        <Field label="Full name"><input required minLength={2} maxLength={100} value={f.full_name || ""} onChange={set("full_name")} className={inputClass} /></Field>
        <Field label="Email"><input required type="email" maxLength={150} value={f.email || ""} onChange={set("email")} className={inputClass} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Company"><input maxLength={150} value={f.company || ""} onChange={set("company")} className={inputClass} /></Field>
          <Field label="Phone"><input maxLength={30} value={f.phone || ""} onChange={set("phone")} className={inputClass} /></Field>
        </div>
        <Field label="Interested in">
          <Select value={f.interested_in || ""} onChange={set("interested_in")}>
            <option value="">Not specified</option>
            {interests.map((i) => <option key={i} value={i}>{i}</option>)}
          </Select>
        </Field>
        <p className="text-xs text-ink-700/55">The original message can&apos;t be edited.</p>
      </form>
    </Modal>
  );
}

function Detail({ icon: Icon, label, children }) {
  return (
    <div className="flex gap-3">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-500">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <dt className="text-xs text-ink-700/55">{label}</dt>
        <dd className="text-ink-900">{children}</dd>
      </div>
    </div>
  );
}
