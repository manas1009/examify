"use server";

import { redirect } from "next/navigation";
import { and, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { answers, attempts, examQuestions, exams } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { examWindow } from "@/lib/data";

export async function startAttemptAction(formData: FormData): Promise<void> {
  const user = await requireUser("/student/exams");
  const examId = Number(formData.get("examId"));
  const backTo = `/student/exams/${examId}`;

  if (!Number.isFinite(examId)) redirect("/student/exams?error=Invalid%20exam%20reference");

  const [exam] = await db.select().from(exams).where(eq(exams.id, examId)).limit(1);
  if (!exam) redirect("/student/exams?error=Exam%20not%20found");
  if (exam.status !== "published") redirect(`${backTo}?error=This%20exam%20is%20not%20published%20yet`);
  if (!examWindow(exam)) {
    redirect(`${backTo}?error=This%20exam%20is%20outside%20its%20scheduled%20availability%20window`);
  }

  const [existing] = await db
    .select()
    .from(attempts)
    .where(
      and(
        eq(attempts.examId, examId),
        eq(attempts.studentId, user.id),
        eq(attempts.status, "in_progress"),
      ),
    )
    .limit(1);

  if (existing) redirect(`/student/attempt/${existing.id}`);

  const [{ value: used }] = await db
    .select({ value: count() })
    .from(attempts)
    .where(and(eq(attempts.examId, examId), eq(attempts.studentId, user.id)));

  const attemptsUsed = Number(used);
  if (attemptsUsed >= exam.maxAttempts) {
    redirect(`${backTo}?error=You%20have%20already%20used%20all%20${exam.maxAttempts}%20attempt(s)%20for%20this%20exam`);
  }

  const startedAt = new Date();
  const expiresAt = new Date(startedAt.getTime() + exam.durationMinutes * 60_000);

  const [attempt] = await db
    .insert(attempts)
    .values({
      examId,
      studentId: user.id,
      attemptNumber: attemptsUsed + 1,
      status: "in_progress",
      startedAt,
      expiresAt,
      maxScore: 0,
    })
    .returning();

  const questionRows = await db
    .select({ questionId: examQuestions.questionId })
    .from(examQuestions)
    .where(eq(examQuestions.examId, examId))
    .orderBy(examQuestions.position);

  if (questionRows.length > 0) {
    await db
      .insert(answers)
      .values(questionRows.map((row) => ({ attemptId: attempt.id, questionId: row.questionId, response: "" })));
  }

  redirect(`/student/attempt/${attempt.id}`);
}
