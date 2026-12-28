import type { ReactNode } from "react";
import { and, count, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { answers, attempts, questions } from "@/db/schema";
import { AppShell, type NavItem } from "@/components/app-shell";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function StudentLayout({ children }: { children: ReactNode }) {
  const user = await requireRole(["student"], "/student");

  const [pending] = await db
    .select({ value: count() })
    .from(attempts)
    .where(and(eq(attempts.studentId, user.id), eq(attempts.status, "submitted")));

  const [inProgress] = await db
    .select({ value: count() })
    .from(attempts)
    .where(and(eq(attempts.studentId, user.id), eq(attempts.status, "in_progress")));

  const [ungradedEssays] = await db
    .select({ value: count() })
    .from(answers)
    .innerJoin(attempts, eq(answers.attemptId, attempts.id))
    .where(and(eq(attempts.studentId, user.id), eq(answers.isGraded, false), sql`${attempts.status} <> 'in_progress'`));

  const nav: NavItem[] = [
    { href: "/student", label: "Dashboard", icon: "🏠" },
    { href: "/student/exams", label: "Available exams", icon: "📝", badge: Number(inProgress?.value ?? 0) },
    { href: "/student/results", label: "Results & review", icon: "📈", badge: Number(ungradedEssays?.value ?? 0) },
    { href: "/student/certificates", label: "Certificates", icon: "🎓" },
  ];

  return (
    <AppShell
      user={{ name: user.name, email: user.email, role: user.role, rollNumber: user.rollNumber }}
      nav={nav}
    >
      {children}
    </AppShell>
  );
}
