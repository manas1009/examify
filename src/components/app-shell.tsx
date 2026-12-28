"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { signOutAction } from "@/app/actions/auth";
import { Avatar } from "@/components/ui";
import { Logo } from "@/components/ui";
import { ThemeToggle } from "@/components/theme-toggle";

export type NavItem = { href: string; label: string; icon: string; badge?: number };

const roleLabel: Record<string, string> = {
  admin: "Administrator",
  teacher: "Teacher",
  student: "Student",
};

export function AppShell({
  user,
  nav,
  children,
}: {
  user: { name: string; email: string; role: string; rollNumber: string | null };
  nav: NavItem[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const navList = (
    <nav className="flex flex-col gap-1">
      {nav.map((item) => {
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setOpen(false)}
            className="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all"
            style={
              active
                ? {
                    backgroundImage: "linear-gradient(100deg, color-mix(in oklab, var(--brand), transparent 82%), transparent)",
                    color: "var(--fg)",
                    boxShadow: "inset 2px 0 0 var(--brand)",
                  }
                : { color: "var(--muted)" }
            }
          >
            <span
              className="grid h-8 w-8 place-items-center rounded-lg text-base transition-transform group-hover:scale-105"
              style={{
                background: active ? "var(--brand-soft)" : "var(--surface-2)",
              }}
              aria-hidden
            >
              {item.icon}
            </span>
            <span className="flex-1">{item.label}</span>
            {typeof item.badge === "number" && item.badge > 0 && (
              <span
                className="rounded-full px-2 py-0.5 text-[0.65rem] font-bold"
                style={{ background: "var(--brand-soft)", color: "var(--brand)" }}
              >
                {item.badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="relative flex min-h-screen">
      <div className="aurora" aria-hidden />

      {/* Desktop sidebar */}
      <aside className="sticky top-0 z-20 hidden h-screen w-[17rem] shrink-0 flex-col border-r border-line bg-[var(--bg-soft)]/70 px-4 py-5 backdrop-blur-xl lg:flex">
        <Link href="/" className="mb-6 block px-1">
          <Logo />
        </Link>
        <p className="mb-2 px-3 text-[0.62rem] font-bold uppercase tracking-[0.2em] text-muted">
          {roleLabel[user.role]} workspace
        </p>
        {navList}
        <div className="mt-auto space-y-3 pt-4">
          <div className="card flex items-center gap-3 p-3">
            <Avatar name={user.name} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-[0.7rem] text-muted">{user.email}</p>
            </div>
          </div>
          <form action={signOutAction}>
            <button type="submit" className="btn btn-ghost w-full">
              <span aria-hidden>⏻</span> Sign out
            </button>
          </form>
        </div>
      </aside>

      {/* Main column */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-[var(--bg)]/80 px-4 py-3 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="btn btn-ghost !px-3 lg:hidden"
              onClick={() => setOpen((v) => !v)}
              aria-label="Toggle navigation"
              aria-expanded={open}
            >
              <span aria-hidden>☰</span>
            </button>
            <div className="lg:hidden">
              <Logo compact />
            </div>
            <div className="hidden lg:block">
              <p className="font-display text-sm font-semibold">Examify Examination Platform</p>
              <p className="text-[0.7rem] text-muted">Smarter Exams. Better Outcomes.</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <div className="hidden items-center gap-2 rounded-xl border border-line bg-[var(--surface)] px-3 py-1.5 sm:flex">
              <Avatar name={user.name} size={28} />
              <div className="leading-tight">
                <p className="text-xs font-semibold">{user.name}</p>
                <p className="text-[0.62rem] uppercase tracking-wider text-muted">{roleLabel[user.role]}</p>
              </div>
            </div>
            <form action={signOutAction} className="lg:hidden">
              <button type="submit" className="btn btn-ghost !px-3" aria-label="Sign out">
                <span aria-hidden>⏻</span>
              </button>
            </form>
          </div>
        </header>

        {open && (
          <div className="animate-pop border-b border-line bg-[var(--bg-soft)] px-4 py-4 lg:hidden">
            {navList}
          </div>
        )}

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>

        <footer className="border-t border-line px-6 py-4 text-center text-xs text-muted">
          Examify · Examination Management Platform · IDPY-ED-002
        </footer>
      </div>
    </div>
  );
}
