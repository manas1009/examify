import type { ReactNode } from "react";
import { and, count, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { answers, attempts, exams, questions } from "@/db/schema";
import { AppShell, type NavItem } from "@/components/app-shell";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function TeacherLayout({ children }: { children: ReactNode }) {
  const user = await requireRole(["teacher", "admin"], "/teacher");

  const [questionCount] = await db.select({ value: count() }).from(questions);
  const [ownedExams] = await db
    .select({ value: count() })
    .from(exams)
    .where(eq(exams.createdById, user.id));
  const [pendingGrading] = await db
    .select({ value: count() })
    .from(answers)
    .innerJoin(attempts, eq(answers.attemptId, attempts.id))
    .innerJoin(exams, eq(attempts.examId, exams.id))
    .where(and(eq(answers.isGraded, false), sql`${attempts.status} <> 'in_progress'`));

  const nav: NavItem[] = [
    { href: "/teacher", label: "Overview", icon: "🏠" },
    { href: "/teacher/questions", label: "Question bank", icon: "🧠", badge: Number(questionCount?.value ?? 0) },
    { href: "/teacher/exams", label: "My exams", icon: "🗂️", badge: Number(ownedExams?.value ?? 0) },
    { href: "/teacher/grading", label: "Grading queue", icon: "✍️", badge: Number(pendingGrading?.value ?? 0) },
  ];

  return (
    <AppShell user={{ name: user.name, email: user.email, role: user.role, rollNumber: user.rollNumber }} nav={nav}>
      {children}
    </AppShell>
  );
}
