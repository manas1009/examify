"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  answers,
  attempts,
  categories,
  examQuestions,
  exams,
  questions,
  type Difficulty,
  type ExamStatus,
  type QuestionType,
} from "@/db/schema";
import { requireRole } from "@/lib/auth";
import { finaliseAttempt } from "@/lib/attempts";

export type ActionState = { error?: string; success?: string } | null;

const QUESTION_TYPES: QuestionType[] = ["mcq", "truefalse", "fill_blank", "essay"];
const DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard"];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}

function toDate(value: string): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/* ---------------------------------------------------------------- questions */
function parseQuestionForm(formData: FormData) {
  const type = String(formData.get("type") ?? "mcq") as QuestionType;
  const difficulty = String(formData.get("difficulty") ?? "easy") as Difficulty;
  const questionText = String(formData.get("questionText") ?? "").trim();
  const explanation = String(formData.get("explanation") ?? "").trim();
  const points = Number(formData.get("points") ?? 1);
  const categoryIdRaw = String(formData.get("categoryId") ?? "");
  const categoryId = categoryIdRaw ? Number(categoryIdRaw) : null;

  const options =
    type === "mcq"
      ? [0, 1, 2, 3]
          .map((index) => String(formData.get(`option${index}`) ?? "").trim())
          .filter((value) => value.length > 0)
      : [];

  let correctAnswer = "";
  if (type === "mcq") {
    const selectedIndex = formData.get("correctOption");
    correctAnswer = selectedIndex === null ? "" : String(selectedIndex);
  } else if (type === "truefalse") {
    correctAnswer = String(formData.get("correctBoolean") ?? "true").toLowerCase();
  } else {
    correctAnswer = String(formData.get("correctAnswer") ?? "").trim();
  }

  return { type, difficulty, questionText, explanation, points, categoryId, options, correctAnswer };
}

function validateQuestion(payload: ReturnType<typeof parseQuestionForm>): string | null {
  if (payload.questionText.length < 10) return "The question text must be at least 10 characters long.";
  if (!QUESTION_TYPES.includes(payload.type)) return "Invalid question type.";
  if (!DIFFICULTIES.includes(payload.difficulty)) return "Invalid difficulty level.";
  if (!Number.isFinite(payload.points) || payload.points < 1 || payload.points > 20) {
    return "Points must be between 1 and 20.";
  }
  if (payload.categoryId !== null && !Number.isFinite(payload.categoryId)) return "Invalid category.";

  if (payload.type === "mcq") {
    if (payload.options.length < 2) return "Provide at least two answer options for a multiple choice question.";
    const index = Number(payload.correctAnswer);
    if (!Number.isInteger(index) || index < 0 || index >= payload.options.length) {
      return "Select which option is the correct answer.";
    }
    return null;
  }
  if (payload.type === "truefalse") {
    if (payload.correctAnswer !== "true" && payload.correctAnswer !== "false") {
      return "Select True or False as the correct answer.";
    }
    return null;
  }
  if (payload.type === "fill_blank") {
    if (!payload.correctAnswer) return "Provide the expected answer (use | to list acceptable variants).";
    return null;
  }
  return null;
}

export async function createQuestionAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireRole(["teacher", "admin"], "/teacher/questions");
  const payload = parseQuestionForm(formData);
  const issue = validateQuestion(payload);
  if (issue) return { error: issue };

  const [created] = await db
    .insert(questions)
    .values({
      categoryId: payload.categoryId,
      createdById: user.id,
      type: payload.type,
      difficulty: payload.difficulty,
      questionText: payload.questionText,
      options: payload.options,
      correctAnswer: payload.correctAnswer,
      points: Math.round(payload.points),
      explanation: payload.explanation || null,
    })
    .returning();

  revalidatePath("/teacher/questions");
  revalidatePath("/admin/questions");
  return { success: `Question #${created.id} added to the bank.` };
}

export async function updateQuestionAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole(["teacher", "admin"], "/teacher/questions");
  const questionId = Number(formData.get("questionId"));
  if (!Number.isFinite(questionId)) return { error: "Invalid question reference." };

  const payload = parseQuestionForm(formData);
  const issue = validateQuestion(payload);
  if (issue) return { error: issue };

  await db
    .update(questions)
    .set({
      categoryId: payload.categoryId,
      type: payload.type,
      difficulty: payload.difficulty,
      questionText: payload.questionText,
      options: payload.options,
      correctAnswer: payload.correctAnswer,
      points: Math.round(payload.points),
      explanation: payload.explanation || null,
    })
    .where(eq(questions.id, questionId));

  revalidatePath("/teacher/questions");
  revalidatePath("/admin/questions");
  return { success: `Question #${questionId} updated.` };
}

export async function deleteQuestionAction(formData: FormData): Promise<void> {
  await requireRole(["teacher", "admin"], "/teacher/questions");
  const questionId = Number(formData.get("questionId"));
  if (!Number.isFinite(questionId)) return;
  await db.delete(questions).where(eq(questions.id, questionId));
  revalidatePath("/teacher/questions");
  revalidatePath("/admin/questions");
  revalidatePath("/teacher/exams");
}

/* --------------------------------------------------------------------- exams */
export async function createExamAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireRole(["teacher", "admin"], "/teacher/exams");
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const categoryIdRaw = String(formData.get("categoryId") ?? "");
  const durationMinutes = Number(formData.get("durationMinutes") ?? 30);
  const passingScore = Number(formData.get("passingScore") ?? 50);
  const maxAttempts = Number(formData.get("maxAttempts") ?? 1);
  const scheduledStart = toDate(String(formData.get("scheduledStart") ?? ""));
  const scheduledEnd = toDate(String(formData.get("scheduledEnd") ?? ""));
  const shuffleQuestions = formData.get("shuffleQuestions") === "on";

  if (title.length < 5) return { error: "Exam title must be at least 5 characters." };
  if (!Number.isFinite(durationMinutes) || durationMinutes < 1 || durationMinutes > 300) {
    return { error: "Duration must be between 1 and 300 minutes." };
  }
  if (!Number.isFinite(passingScore) || passingScore < 1 || passingScore > 100) {
    return { error: "Passing score must be between 1 and 100 percent." };
  }
  if (!Number.isFinite(maxAttempts) || maxAttempts < 1 || maxAttempts > 10) {
    return { error: "Attempt limit must be between 1 and 10." };
  }
  if (scheduledStart && scheduledEnd && scheduledStart >= scheduledEnd) {
    return { error: "The closing time must be after the opening time." };
  }

  const [created] = await db
    .insert(exams)
    .values({
      title,
      description: description || null,
      categoryId: categoryIdRaw ? Number(categoryIdRaw) : null,
      createdById: user.id,
      durationMinutes: Math.round(durationMinutes),
      passingScore: Math.round(passingScore),
      maxAttempts: Math.round(maxAttempts),
      scheduledStart,
      scheduledEnd,
      shuffleQuestions,
    })
    .returning();

  revalidatePath("/teacher/exams");
  revalidatePath("/admin/exams");
  redirect(`/teacher/exams/${created.id}`);
}

export async function updateExamAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole(["teacher", "admin"], "/teacher/exams");
  const examId = Number(formData.get("examId"));
  if (!Number.isFinite(examId)) return { error: "Invalid exam reference." };

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const categoryIdRaw = String(formData.get("categoryId") ?? "");
  const durationMinutes = Number(formData.get("durationMinutes") ?? 30);
  const passingScore = Number(formData.get("passingScore") ?? 50);
  const maxAttempts = Number(formData.get("maxAttempts") ?? 1);
  const scheduledStart = toDate(String(formData.get("scheduledStart") ?? ""));
  const scheduledEnd = toDate(String(formData.get("scheduledEnd") ?? ""));
  const shuffleQuestions = formData.get("shuffleQuestions") === "on";

  if (title.length < 5) return { error: "Exam title must be at least 5 characters." };
  if (!Number.isFinite(durationMinutes) || durationMinutes < 1 || durationMinutes > 300) {
    return { error: "Duration must be between 1 and 300 minutes." };
  }
  if (!Number.isFinite(passingScore) || passingScore < 1 || passingScore > 100) {
    return { error: "Passing score must be between 1 and 100 percent." };
  }
  if (!Number.isFinite(maxAttempts) || maxAttempts < 1 || maxAttempts > 10) {
    return { error: "Attempt limit must be between 1 and 10." };
  }
  if (scheduledStart && scheduledEnd && scheduledStart >= scheduledEnd) {
    return { error: "The closing time must be after the opening time." };
  }

  await db
    .update(exams)
    .set({
      title,
      description: description || null,
      categoryId: categoryIdRaw ? Number(categoryIdRaw) : null,
      durationMinutes: Math.round(durationMinutes),
      passingScore: Math.round(passingScore),
      maxAttempts: Math.round(maxAttempts),
      scheduledStart,
      scheduledEnd,
      shuffleQuestions,
      updatedAt: new Date(),
    })
    .where(eq(exams.id, examId));

  revalidatePath(`/teacher/exams/${examId}`);
  revalidatePath("/teacher/exams");
  revalidatePath("/student/exams");
  return { success: "Exam saved successfully." };
}

export async function setExamStatusAction(formData: FormData): Promise<void> {
  await requireRole(["teacher", "admin"], "/teacher/exams");
  const examId = Number(formData.get("examId"));
  const status = String(formData.get("status") ?? "") as ExamStatus;
  if (!Number.isFinite(examId) || !["draft", "published", "closed"].includes(status)) return;

  if (status === "published") {
    const [{ value: count }] = await db
      .select({ value: sql<number>`count(*)` })
      .from(examQuestions)
      .where(eq(examQuestions.examId, examId));
    if (Number(count) === 0) redirect(`/teacher/exams/${examId}?error=Attach%20at%20least%20one%20question%20before%20publishing`);
  }

  await db.update(exams).set({ status, updatedAt: new Date() }).where(eq(exams.id, examId));
  revalidatePath("/teacher/exams");
  revalidatePath("/admin/exams");
  revalidatePath("/student/exams");
  revalidatePath(`/teacher/exams/${examId}`);
}

export async function deleteExamAction(formData: FormData): Promise<void> {
  await requireRole(["teacher", "admin"], "/teacher/exams");
  const examId = Number(formData.get("examId"));
  if (!Number.isFinite(examId)) return;
  await db.delete(exams).where(eq(exams.id, examId));
  revalidatePath("/teacher/exams");
  revalidatePath("/admin/exams");
  redirect("/teacher/exams");
}

export async function attachQuestionAction(formData: FormData): Promise<void> {
  await requireRole(["teacher", "admin"], "/teacher/exams");
  const examId = Number(formData.get("examId"));
  const questionId = Number(formData.get("questionId"));
  if (!Number.isFinite(examId) || !Number.isFinite(questionId)) return;

  const [existing] = await db
    .select({ id: examQuestions.id })
    .from(examQuestions)
    .where(and(eq(examQuestions.examId, examId), eq(examQuestions.questionId, questionId)))
    .limit(1);
  if (existing) {
    redirect(`/teacher/exams/${examId}?error=That%20question%20is%20already%20attached`);
  }

  const [{ value: position }] = await db
    .select({ value: sql<number>`coalesce(max(${examQuestions.position}), -1)` })
    .from(examQuestions)
    .where(eq(examQuestions.examId, examId));

  const [question] = await db.select().from(questions).where(eq(questions.id, questionId)).limit(1);

  await db.insert(examQuestions).values({
    examId,
    questionId,
    position: Number(position) + 1,
    points: question?.points ?? 1,
  });

  await recomputeMaxScore(examId);
  revalidatePath(`/teacher/exams/${examId}`);
  revalidatePath("/student/exams");
}

export async function detachQuestionAction(formData: FormData): Promise<void> {
  await requireRole(["teacher", "admin"], "/teacher/exams");
  const examId = Number(formData.get("examId"));
  const questionId = Number(formData.get("questionId"));
  if (!Number.isFinite(examId) || !Number.isFinite(questionId)) return;

  await db
    .delete(examQuestions)
    .where(and(eq(examQuestions.examId, examId), eq(examQuestions.questionId, questionId)));

  const remaining = await db
    .select({ id: examQuestions.id })
    .from(examQuestions)
    .where(eq(examQuestions.examId, examId))
    .orderBy(asc(examQuestions.position));
  for (const [index, row] of remaining.entries()) {
    await db.update(examQuestions).set({ position: index }).where(eq(examQuestions.id, row.id));
  }

  await recomputeMaxScore(examId);
  revalidatePath(`/teacher/exams/${examId}`);
}

export async function moveQuestionAction(formData: FormData): Promise<void> {
  await requireRole(["teacher", "admin"], "/teacher/exams");
  const examId = Number(formData.get("examId"));
  const examQuestionId = Number(formData.get("examQuestionId"));
  const direction = String(formData.get("direction") ?? "up");
  if (!Number.isFinite(examId) || !Number.isFinite(examQuestionId)) return;

  const ordered = await db
    .select()
    .from(examQuestions)
    .where(eq(examQuestions.examId, examId))
    .orderBy(asc(examQuestions.position));

  const index = ordered.findIndex((row) => row.id === examQuestionId);
  if (index === -1) return;
  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= ordered.length) return;

  const a = ordered[index];
  const b = ordered[swapWith];
  await db.update(examQuestions).set({ position: b.position }).where(eq(examQuestions.id, a.id));
  await db.update(examQuestions).set({ position: a.position }).where(eq(examQuestions.id, b.id));
  revalidatePath(`/teacher/exams/${examId}`);
}

export async function updateQuestionPointsAction(formData: FormData): Promise<void> {
  await requireRole(["teacher", "admin"], "/teacher/exams");
  const examId = Number(formData.get("examId"));
  const examQuestionId = Number(formData.get("examQuestionId"));
  const points = Number(formData.get("points") ?? 1);
  if (!Number.isFinite(examId) || !Number.isFinite(examQuestionId)) return;
  if (!Number.isFinite(points) || points < 1 || points > 50) return;

  await db.update(examQuestions).set({ points: Math.round(points) }).where(eq(examQuestions.id, examQuestionId));
  await recomputeMaxScore(examId);
  revalidatePath(`/teacher/exams/${examId}`);
}

async function recomputeMaxScore(examId: number): Promise<void> {
  const [{ value: total }] = await db
    .select({ value: sql<number>`coalesce(sum(${examQuestions.points}), 0)` })
    .from(examQuestions)
    .where(eq(examQuestions.examId, examId));
  await db
    .update(attempts)
    .set({ maxScore: Number(total) })
    .where(and(eq(attempts.examId, examId), eq(attempts.status, "in_progress")));
}

/* ------------------------------------------------------------------ grading */
export async function gradeEssayAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole(["teacher", "admin"], "/teacher/grading");
  const attemptId = Number(formData.get("attemptId"));
  const answerId = Number(formData.get("answerId"));
  const pointsInput = Number(formData.get("points"));
  const feedback = String(formData.get("feedback") ?? "").trim();

  if (!Number.isFinite(attemptId) || !Number.isFinite(answerId)) return { error: "Invalid grading reference." };
  if (!Number.isFinite(pointsInput) || pointsInput < 0) return { error: "Awarded marks cannot be negative." };

  const [attempt] = await db.select().from(attempts).where(eq(attempts.id, attemptId)).limit(1);
  if (!attempt) return { error: "Attempt not found." };

  const [answer] = await db.select().from(answers).where(eq(answers.id, answerId)).limit(1);
  if (!answer || answer.attemptId !== attemptId) return { error: "Answer not found for this attempt." };

  const [linked] = await db
    .select({ points: examQuestions.points })
    .from(examQuestions)
    .where(and(eq(examQuestions.examId, attempt.examId), eq(examQuestions.questionId, answer.questionId)))
    .limit(1);

  const maxPoints = linked?.points ?? 0;
  const awarded = Math.min(Number(pointsInput), maxPoints);

  await db
    .update(answers)
    .set({
      pointsAwarded: awarded,
      isCorrect: maxPoints > 0 && awarded >= maxPoints,
      isGraded: true,
      feedback: feedback || null,
      updatedAt: new Date(),
    })
    .where(eq(answers.id, answerId));

  await finaliseAttempt(attemptId);

  revalidatePath("/teacher/grading");
  revalidatePath(`/teacher/grading/${attemptId}`);
  revalidatePath(`/student/results/${attemptId}`);
  revalidatePath("/student/results");
  revalidatePath("/student");

  const [updated] = await db.select().from(attempts).where(eq(attempts.id, attemptId)).limit(1);
  return {
    success: `Saved ${awarded}/${maxPoints} marks. Attempt is now ${updated?.status ?? "updated"} at ${updated?.percentage ?? 0}%.`,
  };
}

/* --------------------------------------------------------------- categories */
export async function createCategoryAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole(["admin"], "/admin/categories");
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const color = String(formData.get("color") ?? "#6366f1");

  if (name.length < 3) return { error: "Category name must be at least 3 characters." };
  const slug = slugify(name);
  const [existing] = await db.select({ id: categories.id }).from(categories).where(eq(categories.slug, slug)).limit(1);
  if (existing) return { error: "A category with a similar name already exists." };

  await db.insert(categories).values({ name, slug, description: description || null, color });
  revalidatePath("/admin/categories");
  revalidatePath("/teacher/questions");
  return { success: `Category “${name}” created.` };
}

export async function deleteCategoryAction(formData: FormData): Promise<void> {
  await requireRole(["admin"], "/admin/categories");
  const categoryId = Number(formData.get("categoryId"));
  if (!Number.isFinite(categoryId)) return;
  await db.delete(categories).where(eq(categories.id, categoryId));
  revalidatePath("/admin/categories");
  revalidatePath("/teacher/questions");
}
