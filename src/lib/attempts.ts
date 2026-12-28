import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { answers, attempts, certificates, examQuestions, exams, questions, users } from "@/db/schema";
import { generateCertificateId, gradeObjective, percentage } from "@/lib/grading";

export type SubmitResult = {
  ok: boolean;
  error?: string;
  attemptId: number;
  status?: string;
  percentage?: number;
  passed?: boolean;
  certificateId?: string | null;
  redirect?: string;
};

type AttemptRow = typeof attempts.$inferSelect;

async function loadExamPoints(examId: number) {
  const rows = await db
    .select({ questionId: examQuestions.questionId, points: examQuestions.points })
    .from(examQuestions)
    .where(eq(examQuestions.examId, examId));
  return rows;
}

async function issueCertificate(attempt: AttemptRow): Promise<string | null> {
  const [exam] = await db.select().from(exams).where(eq(exams.id, attempt.examId)).limit(1);
  const [student] = await db.select().from(users).where(eq(users.id, attempt.studentId)).limit(1);
  if (!exam || !student) return null;

  const existing = await db
    .select({ id: certificates.id })
    .from(certificates)
    .where(eq(certificates.attemptId, attempt.id))
    .limit(1);
  if (existing.length > 0) return attempt.certificateId;

  const certificateId = generateCertificateId();
  await db.insert(certificates).values({
    certificateId,
    attemptId: attempt.id,
    studentId: attempt.studentId,
    examId: attempt.examId,
    percentage: attempt.percentage,
    score: attempt.score,
    maxScore: attempt.maxScore,
  });
  await db.update(attempts).set({ certificateId }).where(eq(attempts.id, attempt.id));
  return certificateId;
}

/** Recompute the aggregate score from stored answers and finalise (or re-open) the attempt. */
export async function finaliseAttempt(attemptId: number): Promise<SubmitResult> {
  const [attempt] = await db.select().from(attempts).where(eq(attempts.id, attemptId)).limit(1);
  if (!attempt) return { ok: false, error: "Attempt not found", attemptId };

  const [exam] = await db.select().from(exams).where(eq(exams.id, attempt.examId)).limit(1);
  if (!exam) return { ok: false, error: "Exam not found", attemptId };

  const points = await loadExamPoints(attempt.examId);
  const maxScore = points.reduce((sum, row) => sum + row.points, 0);

  const answerRows = await db
    .select({ answer: answers, question: questions })
    .from(answers)
    .innerJoin(questions, eq(answers.questionId, questions.id))
    .where(eq(answers.attemptId, attemptId));

  const score = answerRows.reduce((sum, row) => sum + row.answer.pointsAwarded, 0);
  const ungradedEssays = answerRows.filter((row) => row.question.type === "essay" && !row.answer.isGraded);
  const pct = percentage(score, maxScore);
  const complete = ungradedEssays.length === 0;
  const passed = complete && pct >= exam.passingScore;

  let certificateId = attempt.certificateId;
  if (complete && passed) {
    certificateId =
      (await issueCertificate({
        ...attempt,
        score,
        maxScore,
        percentage: pct,
        passed,
      })) ?? certificateId;
  }

  await db
    .update(attempts)
    .set({
      status: complete ? "graded" : "submitted",
      score,
      maxScore,
      percentage: pct,
      passed,
      gradedAt: complete ? new Date() : null,
      certificateId,
    })
    .where(eq(attempts.id, attemptId));

  return {
    ok: true,
    attemptId,
    status: complete ? "graded" : "submitted",
    percentage: pct,
    passed,
    certificateId,
    redirect: `/student/results/${attemptId}`,
  };
}

/** Persist responses, grade objective answers, then finalise if nothing needs manual review. */
export async function submitAttempt(options: {
  attemptId: number;
  studentId: number;
  responses: Record<string, string>;
  autoSubmitted?: boolean;
}): Promise<SubmitResult> {
  const [attempt] = await db.select().from(attempts).where(eq(attempts.id, options.attemptId)).limit(1);
  if (!attempt || attempt.studentId !== options.studentId) {
    return { ok: false, error: "Attempt not found.", attemptId: options.attemptId };
  }
  if (attempt.status !== "in_progress") {
    return { ok: true, attemptId: attempt.id, status: attempt.status, redirect: `/student/results/${attempt.id}` };
  }

  const [exam] = await db.select().from(exams).where(eq(exams.id, attempt.examId)).limit(1);
  if (!exam) return { ok: false, error: "Exam not found.", attemptId: attempt.id };

  const points = await loadExamPoints(attempt.examId);
  const validIds = new Set(points.map((row) => String(row.questionId)));

  const entries = Object.entries(options.responses ?? {}).filter(([qid]) => validIds.has(qid));
  for (const [questionId, response] of entries) {
    await db
      .update(answers)
      .set({ response: String(response ?? "").slice(0, 8000), updatedAt: new Date() })
      .where(and(eq(answers.attemptId, attempt.id), eq(answers.questionId, Number(questionId))));
  }

  const answerRows = await db
    .select({ answer: answers, question: questions })
    .from(answers)
    .innerJoin(questions, eq(answers.questionId, questions.id))
    .where(eq(answers.attemptId, attempt.id));

  for (const row of answerRows) {
    if (row.question.type === "essay") continue;
    const outcome = gradeObjective(row.question, row.answer.response);
    await db
      .update(answers)
      .set({
        isCorrect: outcome.isCorrect,
        pointsAwarded: outcome.pointsAwarded,
        isGraded: true,
        updatedAt: new Date(),
      })
      .where(eq(answers.id, row.answer.id));
  }

  await db
    .update(attempts)
    .set({
      submittedAt: new Date(),
      autoSubmitted: Boolean(options.autoSubmitted),
    })
    .where(eq(attempts.id, attempt.id));

  return finaliseAttempt(attempt.id);
}

/** Autosave during a live attempt. */
export async function saveResponses(options: {
  attemptId: number;
  studentId: number;
  responses: Record<string, string>;
}): Promise<{ ok: boolean; error?: string }> {
  const [attempt] = await db.select().from(attempts).where(eq(attempts.id, options.attemptId)).limit(1);
  if (!attempt || attempt.studentId !== options.studentId) return { ok: false, error: "Attempt not found." };
  if (attempt.status !== "in_progress") return { ok: false, error: "This attempt has already been submitted." };

  const points = await loadExamPoints(attempt.examId);
  const validIds = new Set(points.map((row) => String(row.questionId)));
  const entries = Object.entries(options.responses ?? {}).filter(([qid]) => validIds.has(qid));

  for (const [questionId, response] of entries) {
    await db
      .update(answers)
      .set({ response: String(response ?? "").slice(0, 8000), updatedAt: new Date() })
      .where(and(eq(answers.attemptId, attempt.id), eq(answers.questionId, Number(questionId))));
  }
  return { ok: true };
}

/** Auto-submit an attempt whose deadline has passed. */
export async function expireIfDue(attempt: AttemptRow, studentId: number): Promise<AttemptRow> {
  if (attempt.status !== "in_progress") return attempt;
  if (attempt.expiresAt.getTime() > Date.now()) return attempt;

  const saved = await db
    .select({ questionId: answers.questionId, response: answers.response })
    .from(answers)
    .where(eq(answers.attemptId, attempt.id));

  const responses: Record<string, string> = {};
  for (const row of saved) responses[String(row.questionId)] = row.response ?? "";

  const result = await submitAttempt({
    attemptId: attempt.id,
    studentId,
    responses,
    autoSubmitted: true,
  });
  if (!result.ok) return attempt;

  const [refreshed] = await db.select().from(attempts).where(eq(attempts.id, attempt.id)).limit(1);
  return refreshed ?? attempt;
}

export async function getRunnerPayload(attemptId: number, studentId: number) {
  const [row] = await db
    .select({ attempt: attempts, exam: exams })
    .from(attempts)
    .innerJoin(exams, eq(attempts.examId, exams.id))
    .where(and(eq(attempts.id, attemptId), eq(attempts.studentId, studentId)))
    .limit(1);
  if (!row) return null;

  const questionRows = await db
    .select({
      id: questions.id,
      type: questions.type,
      difficulty: questions.difficulty,
      questionText: questions.questionText,
      options: questions.options,
      points: examQuestions.points,
      position: examQuestions.position,
    })
    .from(answers)
    .innerJoin(questions, eq(answers.questionId, questions.id))
    .innerJoin(
      examQuestions,
      and(eq(examQuestions.questionId, questions.id), eq(examQuestions.examId, row.exam.id)),
    )
    .where(eq(answers.attemptId, attemptId))
    .orderBy(examQuestions.position);

  const answerRows = await db
    .select({ questionId: answers.questionId, response: answers.response })
    .from(answers)
    .where(eq(answers.attemptId, attemptId));

  const savedResponses: Record<string, string> = {};
  for (const item of answerRows) savedResponses[String(item.questionId)] = item.response ?? "";

  return { ...row, questions: questionRows, savedResponses };
}


