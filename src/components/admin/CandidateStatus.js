"use client";

import { Star } from "lucide-react";
import { cx } from "./ui";
import { optionLabel } from "@/lib/api-core";

// Pipeline stage badge. Stages are progress, not severity, so they use brand tints + label (never colour alone).
const STAGE_CLS = {
  new: "bg-[#fff1e5] text-[#b85500] ring-[#f07e1a]/30",
  screening: "bg-brand-50 text-brand-500 ring-brand-200",
  shortlisted: "bg-brand-100 text-brand-600 ring-brand-300",
  interviewing: "bg-brand-600 text-white ring-brand-600",
  offered: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  placed: "bg-emerald-600 text-white ring-emerald-600",
  on_hold: "bg-slate-100 text-slate-600 ring-slate-200",
  rejected: "bg-red-50 text-red-700 ring-red-200",
};

export function CandidateStatusBadge({ status }) {
  if (!status) return <span className="text-xs text-ink-700/40">—</span>;
  return (
    <span className={cx("inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset", STAGE_CLS[status] || STAGE_CLS.on_hold)}>
      {optionLabel("status", status)}
    </span>
  );
}

/** 1–5 stars. Pass onChange to make it editable. */
export function Rating({ value, onChange, size = "h-4 w-4" }) {
  const v = Number(value) || 0;
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`Rating ${v || "none"} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const on = n <= v;
        const star = <Star className={cx(size, on ? "fill-[#f07e1a] text-[#f07e1a]" : "text-ink-700/20")} />;
        return onChange ? (
          <button key={n} type="button" onClick={() => onChange(n === v ? null : n)} className="rounded p-0.5 transition-transform hover:scale-110" aria-label={`Rate ${n} of 5`}>
            {star}
          </button>
        ) : (
          <span key={n}>{star}</span>
        );
      })}
    </span>
  );
}
