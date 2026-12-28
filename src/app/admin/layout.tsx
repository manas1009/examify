import type { ReactNode } from "react";
import { count, eq, sql, and } from "drizzle-orm";
import { db } from "@/db";
import { answers, attempts, exams, questions } from "@/db/schema";
import { AppShell, type NavItem } from "@/components/app-shell";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireRole(["admin"], "/admin");

  const [questionCount] = await db.select({ value: count() }).from(questions);
  const [examCount] = await db.select({ value: count() }).from(exams);
  const [pendingGrading] = await db
    .select({ value: count() })
    .from(answers)
    .innerJoin(attempts, eq(answers.attemptId, attempts.id))
    .where(and(eq(answers.isGraded, false), sql`${attempts.status} <> 'in_progress'`));

  const nav: NavItem[] = [
    { href: "/admin", label: "Platform overview", icon: "📊" },
    { href: "/admin/users", label: "Users & roles", icon: "👥" },
    { href: "/admin/categories", label: "Categories", icon: "🏷️" },
    { href: "/admin/questions", label: "Question bank", icon: "🧠", badge: Number(questionCount?.value ?? 0) },
    { href: "/admin/exams", label: "Exams", icon: "🗂️", badge: Number(examCount?.value ?? 0) },
    { href: "/teacher/grading", label: "Grading queue", icon: "✍️", badge: Number(pendingGrading?.value ?? 0) },
  ];

  return (
    <AppShell user={{ name: user.name, email: user.email, role: user.role, rollNumber: user.rollNumber }} nav={nav}>
      {children}
    </AppShell>
  );
}
