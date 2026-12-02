"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Inbox, MailPlus, CalendarDays, TrendingUp, UserX, ArrowRight, Settings, Users, Briefcase } from "lucide-react";
import { useAuth } from "@/components/admin/AuthProvider";
import { Avatar, Card, EmptyState, PriorityBadge, PRIORITY, Skeleton, STATUS, StatusBadge, shortInterest, timeAgo } from "@/components/admin/ui";
import { DailyBarChart, InterestBars } from "@/components/admin/charts";
import { can, getContactStats, getDailyCounts, listContacts, toEntries } from "@/lib/admin-api";

const EASE = [0.22, 1, 0.36, 1];

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default function DashboardPage() {
  const { user } = useAuth();
  const router = useRouter();
  const allowed = can(user, "contact");
  const [stats, setStats] = useState(null);
  const [daily, setDaily] = useState(null);
  const [recent, setRecent] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!allowed) return;
    getContactStats().then(setStats).catch((e) => setError(e.message));
    listContacts({ limit: 5 }).then((r) => setRecent(r.data || [])).catch(() => setRecent([]));
    getDailyCounts(30).then(setDaily).catch(() => setDaily([]));
  }, [allowed]);

  const firstName = (user?.name || user?.email || "").split(" ")[0];

  if (!allowed) {
    return (
      <div>
        <h1 className="font-display text-3xl text-ink-900 sm:text-4xl">{greeting()}, {firstName}</h1>
        <Card className="mt-8">
          <EmptyState
            icon={Inbox}
            title="No access to contact messages"
            text="Your account doesn't include the Contact messages section. Ask a super admin to switch it on."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {can(user, "candidates") && <Link href="/admin/candidates" className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white"><Briefcase className="h-4 w-4" /> Candidates</Link>}
                {can(user, "users-view") && <Link href="/admin/users" className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white"><Users className="h-4 w-4" /> Users</Link>}
                <Link href="/admin/settings" className="inline-flex h-10 items-center gap-2 rounded-xl border border-brand-100 px-4 text-sm font-semibold text-ink-800"><Settings className="h-4 w-4" /> Settings</Link>
              </div>
            }
          />
        </Card>
      </div>
    );
  }

  const byStatus = Object.fromEntries(toEntries(stats?.by_status).map((e) => [e.key, e.count]));
  const byInterest = toEntries(stats?.by_interest)
    .sort((a, b) => b.count - a.count)
    .map((e) => ({ interest: e.key || "Not specified", count: e.count }));
  const interestTotal = byInterest.reduce((a, b) => a + b.count, 0);
  const openPriority = Object.fromEntries(toEntries(stats?.open_by_priority).map((e) => [e.key, e.count]));
  const newCount = byStatus.new || 0;

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-brand-500">{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1 className="mt-1 font-display text-3xl text-ink-900 sm:text-4xl">
            {greeting()}, {firstName} <span className="inline-block origin-[70%_70%] animate-[wave_2s_ease-in-out_1]">👋</span>
          </h1>
          <p className="mt-1 text-ink-700/70">
            {stats ? (newCount ? <>You have <b className="text-ink-900">{newCount} new</b> {newCount === 1 ? "enquiry" : "enquiries"} waiting.</> : "You're all caught up.") : "Loading your overview…"}
          </p>
        </div>
        <Link href="/admin/messages?status=new" className="inline-flex h-11 items-center gap-2 self-start rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white shadow-lg shadow-brand-600/20 hover:bg-brand-700 sm:self-auto">
          <Inbox className="h-4 w-4" /> Open inbox
        </Link>
      </div>

      {error && <p className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <div className="mt-8 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile i={0} loading={!stats} icon={MailPlus} label="New enquiries" value={newCount} sub="Awaiting a first response" accent href="/admin/messages?status=new" />
        <StatTile i={1} loading={!stats} icon={CalendarDays} label="Today" value={stats?.today ?? 0} sub={`${stats?.last_7_days ?? 0} in the last 7 days`} />
        <StatTile i={2} loading={!stats} icon={TrendingUp} label="Last 30 days" value={stats?.last_30_days ?? 0} sub={`${stats?.total ?? 0} all time`} />
        <StatTile i={3} loading={!stats} icon={UserX} label="Unassigned" value={stats?.unassigned_open ?? 0} sub="Open and not assigned" href="/admin/messages?assigned_to=none" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="p-6 xl:col-span-2">
          <h2 className="font-display text-xl text-ink-900">Messages per day</h2>
          <p className="text-sm text-ink-700/60">Last 30 days (excluding spam)</p>
          <div className="mt-4">{daily ? <DailyBarChart data={daily} /> : <Skeleton className="h-52 w-full" />}</div>
        </Card>

        <Card className="p-6">
          <h2 className="font-display text-xl text-ink-900">By interest</h2>
          <p className="text-sm text-ink-700/60">What people are asking about</p>
          <div className="mt-6">
            {!stats ? (
              <div className="space-y-5">{[0, 1, 2, 3].map((k) => <Skeleton key={k} className="h-8 w-full" />)}</div>
            ) : byInterest.length ? (
              <InterestBars data={byInterest} total={interestTotal} onSelect={(i) => i !== "Not specified" && router.push(`/admin/messages?interested_in=${encodeURIComponent(i)}`)} />
            ) : (
              <p className="text-sm text-ink-700/55">No data yet.</p>
            )}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="font-display text-xl text-ink-900">Pipeline</h2>
          <p className="text-sm text-ink-700/60">Messages by status</p>
          <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {Object.keys(STATUS).map((k) => (
              <li key={k}>
                <Link href={`/admin/messages?status=${k}`} className="block rounded-xl border border-brand-100 p-3 transition-colors hover:bg-brand-50">
                  <StatusBadge status={k} />
                  <p className="mt-2 font-display text-2xl tabular-nums text-ink-900">{stats ? byStatus[k] || 0 : "–"}</p>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-6">
          <h2 className="font-display text-xl text-ink-900">Open by priority</h2>
          <p className="text-sm text-ink-700/60">New and in-progress messages</p>
          <ul className="mt-5 grid grid-cols-2 gap-3">
            {Object.keys(PRIORITY).reverse().map((k) => (
              <li key={k}>
                <Link href={`/admin/messages?priority=${k}`} className="block rounded-xl border border-brand-100 p-3 transition-colors hover:bg-brand-50">
                  <PriorityBadge priority={k} />
                  <p className="mt-2 font-display text-2xl tabular-nums text-ink-900">{stats ? openPriority[k] || 0 : "–"}</p>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="mt-6 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5">
          <div>
            <h2 className="font-display text-xl text-ink-900">Latest enquiries</h2>
            <p className="text-sm text-ink-700/60">The five most recent messages</p>
          </div>
          <Link href="/admin/messages" className="group inline-flex items-center gap-1 text-sm font-semibold text-brand-500 hover:text-brand-700">
            View all <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
        {!recent ? (
          <div className="space-y-3 px-6 pb-6">{[0, 1, 2].map((k) => <Skeleton key={k} className="h-14 w-full" />)}</div>
        ) : recent.length === 0 ? (
          <EmptyState title="No messages yet" text="Submissions from the website's contact form will appear here." />
        ) : (
          <ul className="divide-y divide-brand-100 border-t border-brand-100">
            {recent.map((m, i) => (
              <motion.li key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i, ease: EASE }}>
                <Link href={`/admin/messages/${m.id}`} className="flex items-center gap-4 px-6 py-4 transition-colors hover:bg-brand-50/60">
                  <Avatar name={m.full_name} size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className={`truncate text-sm ${m.status === "new" ? "font-bold text-ink-900" : "font-semibold text-ink-800"}`}>{m.full_name}</p>
                      <span className="hidden truncate text-xs text-ink-700/50 sm:inline">{m.company}</span>
                    </div>
                    <p className="truncate text-sm text-ink-700/60">{m.message}</p>
                  </div>
                  {m.interested_in && <span className="hidden max-w-[160px] truncate rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-500 md:inline">{shortInterest(m.interested_in)}</span>}
                  <StatusBadge status={m.status} />
                  <span className="hidden w-16 text-right text-xs text-ink-700/50 sm:block">{timeAgo(m.created_at)}</span>
                </Link>
              </motion.li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function StatTile({ i, loading, icon: Icon, label, value, sub, accent, href }) {
  const body = (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: i * 0.06, duration: 0.5, ease: EASE }}
      className={`group relative h-full overflow-hidden rounded-2xl p-5 transition-all hover:-translate-y-0.5 ${
        accent ? "bg-ink-950 text-white shadow-xl shadow-brand-900/20" : "border border-brand-100 bg-white shadow-sm shadow-brand-900/5 hover:shadow-md"
      }`}
    >
      {accent && <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#f07e1a]/30 blur-2xl" />}
      <div className="relative flex items-center justify-between">
        <p className={`text-sm font-semibold ${accent ? "text-white/70" : "text-ink-700/70"}`}>{label}</p>
        <span className={`grid h-9 w-9 place-items-center rounded-xl ${accent ? "bg-[#f07e1a] text-white" : "bg-brand-50 text-brand-600"}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      {loading ? (
        <Skeleton className={`mt-4 h-9 w-20 ${accent ? "bg-white/10" : ""}`} />
      ) : (
        <p className={`relative mt-3 font-display text-4xl tabular-nums ${accent ? "text-white" : "text-ink-900"}`}>{value}</p>
      )}
      <p className={`relative mt-1 text-xs ${accent ? "text-white/55" : "text-ink-700/55"}`}>{loading ? "" : sub}</p>
    </motion.div>
  );
  return href ? <Link href={href} className="block">{body}</Link> : body;
}
