"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { LayoutDashboard, Inbox, Users, Briefcase, Mail, Settings, LogOut, Menu, X, Search, ExternalLink, ChevronDown, Database } from "lucide-react";
import { useAuth } from "@/components/admin/AuthProvider";
import { Avatar, cx } from "@/components/admin/ui";
import { API_URL, can, getContactStats, toEntries } from "@/lib/admin-api";
import { PanelContext } from "@/components/admin/PanelContext";

// `access`: the API access key needed to see the item (superadmins see everything)
const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, access: "contact" },
  { href: "/admin/messages", label: "Messages", icon: Inbox, badge: true, access: "contact" },
  { href: "/admin/candidates", label: "Candidates", icon: Briefcase, access: "candidates" },
  { href: "/admin/users", label: "Users", icon: Users, access: "users-view" },
  { href: "/admin/newsletter", label: "Newsletter", icon: Mail, access: "subscribers" },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export default function PanelLayout({ children }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [newCount, setNewCount] = useState(0);

  useEffect(() => {
    if (!loading && !user) router.replace("/login?next=/admin");
  }, [loading, user, router]);

  const canContact = can(user, "contact");

  const refreshCounts = useCallback(() => {
    if (!canContact) return;
    getContactStats()
      .then((s) => setNewCount(toEntries(s.by_status).find((e) => e.key === "new")?.count || 0))
      .catch(() => {});
  }, [canContact]);

  useEffect(() => {
    if (user) refreshCounts();
  }, [user, refreshCounts]);

  // keep the badge fresh while the panel is open
  useEffect(() => {
    if (!user) return;
    const t = setInterval(refreshCounts, 60000);
    return () => clearInterval(t);
  }, [user, refreshCounts]);

  useEffect(() => setMobileOpen(false), [pathname]);

  if (loading || !user) {
    return (
      <div className="grid min-h-dvh place-items-center bg-brand-50">
        <div className="flex flex-col items-center gap-4">
          <Image src="/brand/akira-logo.png" alt="" width={632} height={548} className="h-14 w-auto animate-pulse" />
          <span className="h-1 w-24 overflow-hidden rounded-full bg-brand-100">
            <span className="block h-full w-1/2 animate-[admin-loader_1.1s_ease-in-out_infinite] rounded-full bg-brand-600" />
          </span>
        </div>
      </div>
    );
  }

  const onLogout = async () => {
    await logout();
    router.replace("/login?next=/admin");
  };

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-5 py-6">
        <span className="rounded-xl bg-white px-2.5 py-1.5 shadow-lg shadow-black/20">
          <Image src="/brand/akira-logo.png" alt="Akira Consulting" width={632} height={548} className="h-8 w-auto" />
        </span>
        <div className="leading-tight">
          <p className="font-display text-lg text-white">Akira</p>
          <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-brand-300">Admin panel</p>
        </div>
      </div>

      <nav className="mt-2 flex-1 space-y-1 px-3">
        {NAV.filter((n) => !n.access || can(user, n.access)).map((n) => {
          const active = n.href === "/admin" ? pathname === "/admin" : pathname.startsWith(n.href);
          const Icon = n.icon;
          return (
            <Link
              key={n.href}
              href={n.href}
              className={cx(
                "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
                active ? "text-white" : "text-white/55 hover:bg-white/5 hover:text-white",
              )}
            >
              {active && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-xl bg-white/10 ring-1 ring-inset ring-white/10" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
              {active && <motion.span layoutId="nav-bar" className="absolute -left-3 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-[#f07e1a]" />}
              <Icon className="relative h-[18px] w-[18px]" />
              <span className="relative flex-1">{n.label}</span>
              {n.badge && newCount > 0 && (
                <span className="relative rounded-full bg-[#f07e1a] px-2 py-0.5 text-[11px] font-bold text-white">{newCount}</span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="m-3 rounded-2xl border border-white/10 bg-white/5 p-3">
        <div className="flex items-center gap-2 text-xs text-white/60">
          <Database className="h-3.5 w-3.5 shrink-0 text-[#f07e1a]" />
          <span className="truncate" title={API_URL}>API · {API_URL.replace(/^https?:\/\//, "")}</span>
        </div>
        <Link href="/" target="_blank" className="mt-2 flex items-center gap-2 text-xs font-semibold text-brand-200 hover:text-white">
          <ExternalLink className="h-3.5 w-3.5" /> View website
        </Link>
      </div>

      <div className="flex items-center gap-3 border-t border-white/10 px-4 py-4">
        <Avatar name={user.name || user.email} image={user.avatar} size={38} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{user.name}</p>
          <p className="truncate text-xs capitalize text-white/50">{user.role === "superadmin" ? "Super admin" : user.role}</p>
        </div>
        <button onClick={onLogout} className="grid h-9 w-9 place-items-center rounded-xl text-white/60 hover:bg-white/10 hover:text-white" aria-label="Sign out" title="Sign out">
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </div>
  );

  return (
    <PanelContext.Provider value={{ newCount, refreshCounts }}>
      <div className="min-h-dvh bg-brand-50/60">
        {/* desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 overflow-hidden bg-ink-950 lg:block">
          <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-brand-500/25 blur-3xl" />
          <div className="relative h-full">{sidebar}</div>
        </aside>

        {/* mobile drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <div className="fixed inset-0 z-40 lg:hidden">
              <motion.div className="absolute inset-0 bg-ink-950/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileOpen(false)} />
              <motion.aside
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", stiffness: 380, damping: 38 }}
                className="absolute inset-y-0 left-0 w-72 bg-ink-950"
              >
                <button onClick={() => setMobileOpen(false)} className="absolute right-3 top-6 grid h-9 w-9 place-items-center rounded-xl text-white/70 hover:bg-white/10" aria-label="Close menu">
                  <X className="h-5 w-5" />
                </button>
                {sidebar}
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        <div className="lg:pl-64">
          <Topbar user={user} onMenu={() => setMobileOpen(true)} onLogout={onLogout} />
          <main className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-10">{children}</main>
        </div>
      </div>
    </PanelContext.Provider>
  );
}

function Topbar({ user, onMenu, onLogout }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [menu, setMenu] = useState(false);

  const onSearch = (e) => {
    e.preventDefault();
    router.push(`/admin/messages?q=${encodeURIComponent(q)}`);
  };

  return (
    <header className="sticky top-0 z-20 border-b border-brand-100 bg-white/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-10">
        <button onClick={onMenu} className="grid h-10 w-10 place-items-center rounded-xl text-ink-800 hover:bg-brand-50 lg:hidden" aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </button>
        <form onSubmit={onSearch} className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-700/40" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search messages, names, companies…"
            aria-label="Search messages"
            className="h-10 w-full rounded-xl border border-transparent bg-brand-50 pl-10 pr-3 text-sm text-ink-900 placeholder:text-ink-700/40 focus:border-brand-200 focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-100"
          />
        </form>
        <div className="relative ml-auto">
          <button onClick={() => setMenu((m) => !m)} className="flex items-center gap-2 rounded-xl p-1 pr-2 hover:bg-brand-50" aria-expanded={menu} aria-haspopup="menu">
            <Avatar name={user.name || user.email} image={user.avatar} size={34} />
            <span className="hidden text-sm font-semibold text-ink-900 sm:block">{(user.name || user.email).split(" ")[0]}</span>
            <ChevronDown className="h-4 w-4 text-ink-700/50" />
          </button>
          <AnimatePresence>
            {menu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
                <motion.div
                  role="menu"
                  initial={{ opacity: 0, y: -6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.97 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 z-20 mt-2 w-60 overflow-hidden rounded-2xl border border-brand-100 bg-white shadow-xl shadow-brand-900/10"
                >
                  <div className="border-b border-brand-100 px-4 py-3">
                    <p className="text-sm font-semibold text-ink-900">{user.name}</p>
                    <p className="truncate text-xs text-ink-700/60">{user.email}</p>
                  </div>
                  <Link href="/admin/settings" onClick={() => setMenu(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm text-ink-800 hover:bg-brand-50" role="menuitem">
                    <Settings className="h-4 w-4" /> Account settings
                  </Link>
                  <button onClick={onLogout} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50" role="menuitem">
                    <LogOut className="h-4 w-4" /> Sign out
                  </button>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
