import { and, asc, count, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  answers,
  attempts,
  categories,
  certificates,
  examQuestions,
  exams,
  questions,
  users,
  type Exam,
} from "@/db/schema";

export type ExamAvailability = "open" | "upcoming" | "closed" | "exhausted" | "draft";

export type StudentExamRow = {
  exam: Exam;
  categoryName: string | null;
  categoryColor: string | null;
  questionCount: number;
  totalPoints: number;
  attemptsUsed: number;
  bestPercentage: number;
  passedBefore: boolean;
  availability: ExamAvailability;
  nextAttemptNumber: number;
};

export function examWindow(exam: Exam, reference = new Date()) {
  const start = exam.scheduledStart ? exam.scheduledStart.getTime() : Number.NEGATIVE_INFINITY;
  const end = exam.scheduledEnd ? exam.scheduledEnd.getTime() : Number.POSITIVE_INFINITY;
  return reference.getTime() >= start && reference.getTime() <= end;
}

export async function getStudentExamRows(studentId: number): Promise<StudentExamRow[]> {
  const examRows = await db
    .select({ exam: exams, categoryName: categories.name, categoryColor: categories.color })
    .from(exams)
    .leftJoin(categories, eq(exams.categoryId, categories.id))
    .orderBy(desc(exams.createdAt));

  const published = examRows.filter((row) => row.exam.status !== "draft");
  if (published.length === 0) return [];

  const examIds = published.map((row) => row.exam.id);

  const questionStats = await db
    .select({
      examId: examQuestions.examId,
      questionCount: count(),
      totalPoints: sql<number>`coalesce(sum(${examQuestions.points}), 0)`,
    })
    .from(examQuestions)
    .where(inArray(examQuestions.examId, examIds))
    .groupBy(examQuestions.examId);

  const attemptStats = await db
    .select({
      examId: attempts.examId,
      attemptsUsed: count(),
      bestPercentage: sql<number>`coalesce(max(${attempts.percentage}), 0)`,
      passedBefore: sql<boolean>`coalesce(bool_or(${attempts.passed}), false)`,
    })
    .from(attempts)
    .where(and(inArray(attempts.examId, examIds), eq(attempts.studentId, studentId)))
    .groupBy(attempts.examId);

  const statsByExam = new Map(questionStats.map((row) => [row.examId, row]));
  const attemptByExam = new Map(attemptStats.map((row) => [row.examId, row]));

  return published.map((row) => {
    const stats = statsByExam.get(row.exam.id);
    const attemptStat = attemptByExam.get(row.exam.id);
    const attemptsUsed = Number(attemptStat?.attemptsUsed ?? 0);
    const inWindow = examWindow(row.exam);
    let availability: ExamAvailability = "closed";
    if (row.exam.status === "draft") availability = "draft";
    else if (!inWindow) availability = new Date() < (row.exam.scheduledStart ?? new Date()) ? "upcoming" : "closed";
    else if (attemptsUsed >= row.exam.maxAttempts) availability = "exhausted";
    else availability = "open";

    return {
      exam: row.exam,
      categoryName: row.categoryName,
      categoryColor: row.categoryColor,
      questionCount: Number(stats?.questionCount ?? 0),
      totalPoints: Number(stats?.totalPoints ?? 0),
      attemptsUsed,
      bestPercentage: Number(attemptStat?.bestPercentage ?? 0),
      passedBefore: Boolean(attemptStat?.passedBefore),
      availability,
      nextAttemptNumber: attemptsUsed + 1,
    };
  });
}

export async function getStudentAttempts(studentId: number) {
  return db
    .select({
      attempt: attempts,
      examTitle: exams.title,
      examDuration: exams.durationMinutes,
      passingScore: exams.passingScore,
      categoryName: categories.name,
      certificateId: certificates.certificateId,
    })
    .from(attempts)
    .innerJoin(exams, eq(attempts.examId, exams.id))
    .leftJoin(categories, eq(exams.categoryId, categories.id))
    .leftJoin(certificates, eq(certificates.attemptId, attempts.id))
    .where(eq(attempts.studentId, studentId))
    .orderBy(desc(attempts.startedAt));
}

export async function getCategoryAccuracy(studentId: number) {
  const rows = await db
    .select({
      categoryName: sql<string>`coalesce(${categories.name}, 'Uncategorised')`,
      correct: sql<number>`sum(case when ${answers.isCorrect} then 1 else 0 end)`,
      total: count(),
    })
    .from(answers)
    .innerJoin(attempts, eq(answers.attemptId, attempts.id))
    .innerJoin(questions, eq(answers.questionId, questions.id))
    .leftJoin(categories, eq(questions.categoryId, categories.id))
    .where(and(eq(attempts.studentId, studentId), eq(answers.isGraded, true)))
    .groupBy(sql`coalesce(${categories.name}, 'Uncategorised')`)
    .orderBy(sql`coalesce(${categories.name}, 'Uncategorised')`);

  return rows
    .map((row) => {
      const total = Number(row.total);
      const correct = Number(row.correct);
      return {
        name: row.categoryName,
        correct,
        total,
        accuracy: total > 0 ? Math.round((correct / total) * 100) : 0,
      };
    })
    .filter((row) => row.total > 0);
}

export async function getAttemptReview(attemptId: number) {
  const [attemptRow] = await db
    .select({
      attempt: attempts,
      exam: exams,
      student: { id: users.id, name: users.name, email: users.email, rollNumber: users.rollNumber },
      categoryName: categories.name,
      certificateId: certificates.certificateId,
    })
    .from(attempts)
    .innerJoin(exams, eq(attempts.examId, exams.id))
    .innerJoin(users, eq(attempts.studentId, users.id))
    .leftJoin(categories, eq(exams.categoryId, categories.id))
    .leftJoin(certificates, eq(certificates.attemptId, attempts.id))
    .where(eq(attempts.id, attemptId))
    .limit(1);

  if (!attemptRow) return null;

  const answerRows = await db
    .select({
      answer: answers,
      question: questions,
      points: examQuestions.points,
      position: examQuestions.position,
    })
    .from(answers)
    .innerJoin(questions, eq(answers.questionId, questions.id))
    .leftJoin(
      examQuestions,
      and(eq(examQuestions.questionId, questions.id), eq(examQuestions.examId, attemptRow.exam.id)),
    )
    .where(eq(answers.attemptId, attemptId))
    .orderBy(asc(examQuestions.position), asc(questions.id));

  return { ...attemptRow, answers: answerRows };
}

export async function getGradingQueue(teacherId?: number) {
  const pendingAnswers = await db
    .select({
      attemptId: attempts.id,
      pending: count(),
    })
    .from(answers)
    .innerJoin(attempts, eq(answers.attemptId, attempts.id))
    .innerJoin(questions, eq(answers.questionId, questions.id))
    .where(and(eq(answers.isGraded, false), eq(questions.type, "essay")))
    .groupBy(attempts.id);

  const pendingMap = new Map(pendingAnswers.map((row) => [row.attemptId, Number(row.pending)]));
  const pendingIds = [...pendingMap.keys()];
  if (pendingIds.length === 0) return [];

  const rows = await db
    .select({
      attempt: attempts,
      examTitle: exams.title,
      examId: exams.id,
      examOwnerId: exams.createdById,
      studentName: users.name,
      studentEmail: users.email,
      rollNumber: users.rollNumber,
      submittedAt: attempts.submittedAt,
      score: attempts.score,
      maxScore: attempts.maxScore,
      percentage: attempts.percentage,
    })
    .from(attempts)
    .innerJoin(exams, eq(attempts.examId, exams.id))
    .innerJoin(users, eq(attempts.studentId, users.id))
    .where(and(inArray(attempts.id, pendingIds), eq(attempts.status, "submitted")))
    .orderBy(asc(attempts.submittedAt));

  return rows
    .filter((row) => (teacherId ? row.examOwnerId === teacherId || teacherId === undefined : true))
    .map((row) => ({ ...row, pendingEssays: pendingMap.get(row.attempt.id) ?? 0 }));
}

export async function getPlatformStats() {
  const [userCounts] = await db
    .select({
      total: count(),
      students: sql<number>`sum(case when ${users.role} = 'student' then 1 else 0 end)`,
      teachers: sql<number>`sum(case when ${users.role} = 'teacher' then 1 else 0 end)`,
      admins: sql<number>`sum(case when ${users.role} = 'admin' then 1 else 0 end)`,
    })
    .from(users);

  const [questionCounts] = await db
    .select({
      total: count(),
      mcq: sql<number>`sum(case when ${questions.type} = 'mcq' then 1 else 0 end)`,
      truefalse: sql<number>`sum(case when ${questions.type} = 'truefalse' then 1 else 0 end)`,
      fillBlank: sql<number>`sum(case when ${questions.type} = 'fill_blank' then 1 else 0 end)`,
      essay: sql<number>`sum(case when ${questions.type} = 'essay' then 1 else 0 end)`,
    })
    .from(questions);

  const [examCounts] = await db
    .select({
      total: count(),
      published: sql<number>`sum(case when ${exams.status} = 'published' then 1 else 0 end)`,
      draft: sql<number>`sum(case when ${exams.status} = 'draft' then 1 else 0 end)`,
      closed: sql<number>`sum(case when ${exams.status} = 'closed' then 1 else 0 end)`,
    })
    .from(exams);

  const [attemptCounts] = await db
    .select({
      total: count(),
      submitted: sql<number>`sum(case when ${attempts.status} <> 'in_progress' then 1 else 0 end)`,
      passed: sql<number>`sum(case when ${attempts.passed} then 1 else 0 end)`,
      avgScore: sql<number>`coalesce(avg(case when ${attempts.status} <> 'in_progress' then ${attempts.percentage} end), 0)`,
    })
    .from(attempts);

  const [certificateCount] = await db.select({ total: count() }).from(certificates);
  const [categoryCount] = await db.select({ total: count() }).from(categories);

  return {
    users: {
      total: Number(userCounts?.total ?? 0),
      students: Number(userCounts?.students ?? 0),
      teachers: Number(userCounts?.teachers ?? 0),
      admins: Number(userCounts?.admins ?? 0),
    },
    questions: {
      total: Number(questionCounts?.total ?? 0),
      mcq: Number(questionCounts?.mcq ?? 0),
      truefalse: Number(questionCounts?.truefalse ?? 0),
      fillBlank: Number(questionCounts?.fillBlank ?? 0),
      essay: Number(questionCounts?.essay ?? 0),
    },
    exams: {
      total: Number(examCounts?.total ?? 0),
      published: Number(examCounts?.published ?? 0),
      draft: Number(examCounts?.draft ?? 0),
      closed: Number(examCounts?.closed ?? 0),
    },
    attempts: {
      total: Number(attemptCounts?.total ?? 0),
      submitted: Number(attemptCounts?.submitted ?? 0),
      passed: Number(attemptCounts?.passed ?? 0),
      avgScore: Math.round(Number(attemptCounts?.avgScore ?? 0) * 10) / 10,
    },
    certificates: Number(certificateCount?.total ?? 0),
    categories: Number(categoryCount?.total ?? 0),
  };
}

export async function getDifficultyBreakdown() {
  const rows = await db
    .select({ difficulty: questions.difficulty, total: count() })
    .from(questions)
    .groupBy(questions.difficulty);
  return rows.map((row) => ({ difficulty: row.difficulty, total: Number(row.total) }));
}

export async function getExamPerformance() {
  const rows = await db
    .select({
      examId: exams.id,
      title: exams.title,
      status: exams.status,
      passingScore: exams.passingScore,
      attemptsTotal: count(attempts.id),
      avgPercentage: sql<number>`coalesce(avg(${attempts.percentage}), 0)`,
      passed: sql<number>`sum(case when ${attempts.passed} then 1 else 0 end)`,
    })
    .from(exams)
    .leftJoin(attempts, and(eq(attempts.examId, exams.id), sql`${attempts.status} <> 'in_progress'`))
    .groupBy(exams.id, exams.title, exams.status, exams.passingScore)
    .orderBy(asc(exams.title));

  return rows.map((row) => ({
    ...row,
    attemptsTotal: Number(row.attemptsTotal),
    avgPercentage: Math.round(Number(row.avgPercentage) * 10) / 10,
    passed: Number(row.passed),
    passRate: Number(row.attemptsTotal) > 0 ? Math.round((Number(row.passed) / Number(row.attemptsTotal)) * 100) : 0,
  }));
}

export async function getTeacherExamRows(teacherId?: number) {
  const rows = await db
    .select({
      exam: exams,
      categoryName: categories.name,
      ownerName: users.name,
    })
    .from(exams)
    .leftJoin(categories, eq(exams.categoryId, categories.id))
    .leftJoin(users, eq(exams.createdById, users.id))
    .leftJoin(examQuestions, eq(examQuestions.examId, exams.id))
    .groupBy(exams.id, categories.name, users.name)
    .orderBy(desc(exams.createdAt));

  const filtered = teacherId ? rows.filter((row) => row.exam.createdById === teacherId) : rows;
  if (filtered.length === 0) return [];
  const ids = filtered.map((row) => row.exam.id);

  const stats = await db
    .select({
      examId: examQuestions.examId,
      questionCount: count(),
      totalPoints: sql<number>`coalesce(sum(${examQuestions.points}), 0)`,
    })
    .from(examQuestions)
    .where(inArray(examQuestions.examId, ids))
    .groupBy(examQuestions.examId);

  const attemptStats = await db
    .select({ examId: attempts.examId, attemptCount: count() })
    .from(attempts)
    .where(inArray(attempts.examId, ids))
    .groupBy(attempts.examId);

  const statsMap = new Map(stats.map((row) => [row.examId, row]));
  const attemptMap = new Map(attemptStats.map((row) => [row.examId, row]));

  return filtered.map((row) => ({
    ...row,
    questionCount: Number(statsMap.get(row.exam.id)?.questionCount ?? 0),
    totalPoints: Number(statsMap.get(row.exam.id)?.totalPoints ?? 0),
    attemptCount: Number(attemptMap.get(row.exam.id)?.attemptCount ?? 0),
  }));
}

export async function getRecentActivity(limit = 8) {
  return db
    .select({
      id: attempts.id,
      studentName: users.name,
      examTitle: exams.title,
      percentage: attempts.percentage,
      passed: attempts.passed,
      status: attempts.status,
      submittedAt: attempts.submittedAt,
      startedAt: attempts.startedAt,
    })
    .from(attempts)
    .innerJoin(users, eq(attempts.studentId, users.id))
    .innerJoin(exams, eq(attempts.examId, exams.id))
    .where(sql`${attempts.status} <> 'in_progress'`)
    .orderBy(desc(attempts.submittedAt), desc(attempts.startedAt))
    .limit(limit);
}

export async function getAllUsers() {
  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      rollNumber: users.rollNumber,
      isActive: users.isActive,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(asc(users.role), asc(users.name));
}

export async function getCertificateList(studentId?: number) {
  const rows = await db
    .select({
      certificate: certificates,
      studentName: users.name,
      studentEmail: users.email,
      examTitle: exams.title,
      categoryName: categories.name,
    })
    .from(certificates)
    .innerJoin(users, eq(certificates.studentId, users.id))
    .innerJoin(exams, eq(certificates.examId, exams.id))
    .leftJoin(categories, eq(exams.categoryId, categories.id))
    .orderBy(desc(certificates.issuedAt));

  return studentId ? rows.filter((row) => row.certificate.studentId === studentId) : rows;
}
