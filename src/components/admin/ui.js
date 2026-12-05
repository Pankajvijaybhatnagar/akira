"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, AlertCircle, X, Loader2, Inbox, Clock, CircleCheck, CircleSlash, ShieldAlert, ArrowDown, Minus, ArrowUp, Flame, ChevronDown } from "lucide-react";
import { toDate } from "@/lib/api-core";

export const cx = (...c) => c.filter(Boolean).join(" ");

// ---------- formatting (API dates are "YYYY-MM-DD HH:MM:SS", India time) ----------
export function timeAgo(value) {
  const date = toDate(value);
  if (!date || isNaN(date)) return "—";
  const s = Math.round((Date.now() - date.getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d ago`;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(d > 300 ? { year: "numeric" } : {}) });
}
export const fullDate = (value) => {
  const d = toDate(value);
  return d ? d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
};

export const humanize = (s = "") => s.replace(/[_-]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export const shortInterest = (s = "") =>
  ({
    "Japan market entry / Business Consulting": "Market entry",
    "Hire IT talent": "Hire IT talent",
    "Bilingual staffing": "Bilingual staffing",
    "I am a candidate looking for a career in Japan": "Candidate",
  })[s] || s || "Other";

// ---------- buttons ----------
const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50";
const btnVariants = {
  primary: "bg-brand-600 text-white shadow-lg shadow-brand-600/20 hover:bg-brand-700",
  secondary: "border border-brand-100 bg-white text-ink-800 hover:border-brand-200 hover:bg-brand-50",
  ghost: "text-ink-700 hover:bg-brand-50",
  danger: "bg-red-600 text-white hover:bg-red-700",
  "danger-ghost": "text-red-600 hover:bg-red-50",
  accent: "bg-[#f07e1a] text-white shadow-lg shadow-[#f07e1a]/25 hover:bg-[#d96c0e]",
};
const btnSizes = { sm: "h-9 px-3", md: "h-11 px-4", lg: "h-12 px-6 text-base", icon: "h-9 w-9" };

export function Button({ variant = "primary", size = "md", loading, className, children, ...props }) {
  return (
    <button className={cx(btnBase, btnVariants[variant], btnSizes[size], className)} disabled={loading || props.disabled} {...props}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

// ---------- form fields ----------
export const inputClass =
  "w-full rounded-xl border border-brand-100 bg-white px-4 py-3 text-sm text-ink-900 placeholder:text-ink-700/40 transition-colors focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-100";

export function Select({ className, wrapClassName, children, ...props }) {
  return (
    <span className={cx("relative block", wrapClassName)}>
      <select className={cx(inputClass, "appearance-none pr-10", className)} {...props}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-700/50" />
    </span>
  );
}

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink-800">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-ink-700/60">{hint}</span>}
    </label>
  );
}

// ---------- card ----------
export function Card({ className, children }) {
  return <div className={cx("rounded-2xl border border-brand-100 bg-white shadow-sm shadow-brand-900/5", className)}>{children}</div>;
}

// ---------- status badge (icon + label, never colour alone) ----------
export const STATUS = {
  new: { label: "New", icon: Inbox, cls: "bg-[#fff1e5] text-[#b85500] ring-[#f07e1a]/30" },
  in_progress: { label: "In progress", icon: Clock, cls: "bg-brand-50 text-brand-500 ring-brand-200" },
  resolved: { label: "Resolved", icon: CircleCheck, cls: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  closed: { label: "Closed", icon: CircleSlash, cls: "bg-slate-100 text-slate-600 ring-slate-200" },
  spam: { label: "Spam", icon: ShieldAlert, cls: "bg-red-50 text-red-700 ring-red-200" },
};

export function StatusBadge({ status }) {
  const s = STATUS[status] || { label: humanize(status || "unknown"), icon: Inbox, cls: "bg-slate-100 text-slate-600 ring-slate-200" };
  const Icon = s.icon;
  return (
    <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset", s.cls)}>
      <Icon className="h-3 w-3" /> {s.label}
    </span>
  );
}

export const PRIORITY = {
  low: { label: "Low", icon: ArrowDown, cls: "text-slate-500" },
  normal: { label: "Normal", icon: Minus, cls: "text-brand-400" },
  high: { label: "High", icon: ArrowUp, cls: "text-[#d96c0e]" },
  urgent: { label: "Urgent", icon: Flame, cls: "text-red-600" },
};

export function PriorityBadge({ priority }) {
  const p = PRIORITY[priority] || PRIORITY.normal;
  const Icon = p.icon;
  return (
    <span className={cx("inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold", p.cls)}>
      <Icon className="h-3.5 w-3.5" /> {p.label}
    </span>
  );
}

// ---------- avatar ----------
const avatarColors = ["bg-brand-600", "bg-[#f07e1a]", "bg-brand-400", "bg-ink-700", "bg-emerald-600", "bg-sky-600"];
export function Avatar({ name, image, size = 40, className }) {
  name = name || "?";
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const color = avatarColors[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % avatarColors.length];
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={image} alt="" width={size} height={size} className={cx("shrink-0 rounded-full object-cover", className)} style={{ width: size, height: size }} />;
  }
  return (
    <span
      aria-hidden="true"
      className={cx("grid shrink-0 place-items-center rounded-full font-bold text-white", color, className)}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {initials}
    </span>
  );
}

// ---------- skeleton / empty ----------
export const Skeleton = ({ className }) => <div className={cx("animate-pulse rounded-lg bg-brand-100/70", className)} />;

export function EmptyState({ icon: Icon = Inbox, title, text, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-400">
        <Icon className="h-7 w-7" />
      </span>
      <p className="mt-4 font-display text-xl text-ink-900">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-ink-700/60">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

// ---------- modal ----------
export function Modal({ open, onClose, title, children, footer, size = "md" }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    ref.current?.querySelector("input,select,textarea,button")?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
          <motion.div className="absolute inset-0 bg-ink-950/50 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, y: 40, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            className={cx("relative w-full rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl", size === "sm" ? "sm:max-w-md" : "sm:max-w-lg")}
          >
            <div className="flex items-center justify-between border-b border-brand-100 px-6 py-4">
              <h2 className="font-display text-xl text-ink-900">{title}</h2>
              <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-xl text-ink-700 hover:bg-brand-50" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[70vh] overflow-y-auto px-6 py-5">{children}</div>
            {footer && <div className="flex justify-end gap-2 border-t border-brand-100 px-6 py-4">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, text, confirmLabel = "Delete", cancelLabel = "Cancel", loading }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{cancelLabel}</Button>
          <Button variant="danger" onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
        </>
      }
    >
      <p className="text-sm text-ink-700/80">{text}</p>
    </Modal>
  );
}

// ---------- toasts ----------
const ToastContext = createContext(() => {});
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((text, type = "success") => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, text, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:right-6 sm:left-auto sm:items-end" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40 }}
              className="pointer-events-auto flex items-center gap-2.5 rounded-2xl bg-ink-950 px-4 py-3 text-sm font-medium text-white shadow-2xl"
            >
              {t.type === "error" ? <AlertCircle className="h-4 w-4 text-red-400" /> : <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
export const useToast = () => useContext(ToastContext);
