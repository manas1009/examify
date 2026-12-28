import { notFound, redirect } from "next/navigation";
import { ExamRunner } from "@/components/exam-runner";
import { expireIfDue, getRunnerPayload } from "@/lib/attempts";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Live exam" };

export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole(["student"], "/student/exams");
  const { id } = await params;
  const attemptId = Number(id);
  if (!Number.isFinite(attemptId)) notFound();

  const payload = await getRunnerPayload(attemptId, user.id);
  if (!payload) notFound();

  const attempt = await expireIfDue(payload.attempt, user.id);
  if (attempt.status !== "in_progress") redirect(`/student/results/${attemptId}`);

  return (
    <ExamRunner
      attemptId={attempt.id}
      attemptNumber={attempt.attemptNumber}
      maxAttempts={payload.exam.maxAttempts}
      examTitle={payload.exam.title}
      examDescription={payload.exam.description}
      passingScore={payload.exam.passingScore}
      shuffle={payload.exam.shuffleQuestions}
      expiresAt={attempt.expiresAt.toISOString()}
      questions={payload.questions.map((question) => ({
        id: question.id,
        type: question.type,
        difficulty: question.difficulty,
        questionText: question.questionText,
        options: question.options ?? [],
        points: question.points,
      }))}
      savedResponses={payload.savedResponses}
    />
  );
}
