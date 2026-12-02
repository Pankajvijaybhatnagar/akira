"use client";

import { useState } from "react";
import { cx, shortInterest } from "./ui";

/*
 * Dashboard charts. Single series each, so one brand hue (no legend needed; the card title names it),
 * thin bars with 4px rounded data-ends on the baseline, 2px gaps, recessive grid, hover tooltip,
 * and a table view for screen readers / exact numbers.
 */

const BAR = "#1a276c"; // brand-600
const BAR_HOVER = "#3e4f9e"; // brand-500

const fmtDay = (key, opts = { day: "numeric", month: "short" }) => new Date(`${key}T00:00:00`).toLocaleDateString("en-GB", opts);

export function DailyBarChart({ data }) {
  const [hover, setHover] = useState(null);
  const [table, setTable] = useState(false);
  const max = Math.max(4, ...data.map((d) => d.count));
  const niceMax = Math.ceil(max / 2) * 2;
  const ticks = [0, niceMax / 2, niceMax];
  const W = 640;
  const H = 200;
  const padL = 28;
  const padB = 24;
  const plotW = W - padL;
  const plotH = H - padB - 8;
  const slot = plotW / data.length;
  const barW = Math.max(4, slot - 2 - slot * 0.3);

  return (
    <div>
      <div className="mb-2 flex justify-end">
        <button onClick={() => setTable((t) => !t)} className="text-xs font-semibold text-brand-500 hover:text-brand-700">
          {table ? "Show chart" : "Show as table"}
        </button>
      </div>
      {table ? (
        <div className="max-h-56 overflow-y-auto rounded-xl border border-brand-100">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-brand-50 text-left text-xs uppercase tracking-wider text-ink-700/60">
              <tr><th className="px-3 py-2">Date</th><th className="px-3 py-2 text-right">Messages</th></tr>
            </thead>
            <tbody>
              {[...data].reverse().map((d) => (
                <tr key={d.date} className="border-t border-brand-100">
                  <td className="px-3 py-1.5 text-ink-800">{fmtDay(d.date, { weekday: "short", day: "numeric", month: "short" })}</td>
                  <td className="px-3 py-1.5 text-right font-semibold tabular-nums text-ink-900">{d.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full overflow-visible" role="img" aria-label={`Messages per day over the last ${data.length} days`}>
            {ticks.map((t) => {
              const y = 8 + plotH - (t / niceMax) * plotH;
              return (
                <g key={t}>
                  <line x1={padL} x2={W} y1={y} y2={y} stroke="#e6e9f6" strokeWidth="1" strokeDasharray={t === 0 ? "" : "3 4"} />
                  <text x={padL - 8} y={y} textAnchor="end" dominantBaseline="middle" fontSize="11" fill="#2b387d" fillOpacity="0.55">{t}</text>
                </g>
              );
            })}
            {data.map((d, i) => {
              const h = d.count ? Math.max(4, (d.count / niceMax) * plotH) : 0;
              const x = padL + i * slot + (slot - barW) / 2;
              const y = 8 + plotH - h;
              const r = Math.min(4, barW / 2, h);
              return (
                <g key={d.date} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                  <rect x={padL + i * slot} y={0} width={slot} height={H - padB} fill="transparent" />
                  {hover === i && <rect x={padL + i * slot} y={8} width={slot} height={plotH} fill="#f4f6fc" />}
                  {h > 0 && (
                    <path
                      d={`M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + barW - r} Q${x + barW},${y} ${x + barW},${y + r} V${y + h} Z`}
                      fill={hover === i ? BAR_HOVER : BAR}
                    />
                  )}
                  {(i % 7 === 0 || i === data.length - 1) && (
                    <text x={padL + i * slot + slot / 2} y={H - 6} textAnchor="middle" fontSize="11" fill="#2b387d" fillOpacity="0.55">
                      {i === data.length - 1 ? "Today" : fmtDay(d.date)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          {hover !== null && (
            <div
              className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-xl bg-ink-950 px-3 py-2 text-xs text-white shadow-xl"
              style={{ left: `${((padL + hover * slot + slot / 2) / W) * 100}%` }}
            >
              <p className="text-white/60">{fmtDay(data[hover].date, { weekday: "short", day: "numeric", month: "short" })}</p>
              <p className="font-semibold">{data[hover].count} message{data[hover].count === 1 ? "" : "s"}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function InterestBars({ data, total, onSelect }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <ul className="space-y-4">
      {data.map((d) => {
        const pct = total ? Math.round((d.count / total) * 100) : 0;
        return (
          <li key={d.interest}>
            <button onClick={() => onSelect?.(d.interest)} className="group w-full text-left" title={`${d.interest}: ${d.count} (${pct}%)`}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate font-medium text-ink-800 group-hover:text-brand-500">{shortInterest(d.interest)}</span>
                <span className="shrink-0 tabular-nums text-ink-700/60">
                  <b className="font-semibold text-ink-900">{d.count}</b> · {pct}%
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-brand-50">
                <div className={cx("h-full rounded-full transition-all duration-700 group-hover:opacity-80")} style={{ width: `${(d.count / max) * 100}%`, background: BAR }} />
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
