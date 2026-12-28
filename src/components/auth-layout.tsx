import Link from "next/link";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { Logo } from "@/components/ui";
import { ThemeToggle } from "@/components/theme-toggle";
import { dashboardPath, getCurrentUser } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";

export const dynamic = "force-dynamic";

export function AuthLayout({
  title,
  subtitle,
  children,
  aside,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  aside: ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen items-stretch">
      <div className="aurora" aria-hidden />
      <div className="relative z-10 hidden w-[46%] flex-col justify-between border-r border-line bg-[var(--bg-soft)]/60 p-10 backdrop-blur-xl lg:flex">
        <Link href="/">
          <Logo />
        </Link>
        <div className="animate-rise">{aside}</div>
        <p className="text-xs text-muted">© {new Date().getFullYear()} Examify · Smarter Exams. Better Outcomes.</p>
      </div>
      <div className="relative z-10 flex flex-1 flex-col">
        <div className="flex items-center justify-between px-5 py-5 lg:justify-end">
          <Link href="/" className="lg:hidden">
            <Logo compact />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/" className="btn btn-ghost">Back to site</Link>
          </div>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 pb-12">
          <div className="animate-rise w-full max-w-lg">
            <div className="card p-7">
              <h1 className="font-display text-2xl font-bold">{title}</h1>
              <p className="mt-1.5 mb-6 text-sm text-muted">{subtitle}</p>
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export async function redirectIfSignedIn() {
  const user = await getCurrentUser();
  if (user) redirect(dashboardPath(user.role));
}
