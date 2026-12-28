import { ComparisonBars, SkillRadar } from "@/components/charts";
import { Badge, Progress, SectionCard } from "@/components/ui";
import type { QuestionType } from "@/db/schema";
import { questionTypeLabel, normaliseText } from "@/lib/grading";
import { getAttemptReview } from "@/lib/data";

type ReviewData = NonNullable<Awaited<ReturnType<typeof getAttemptReview>>>;

function optionText(options: string[] | null, value: string): string {
  if (!options || options.length === 0) return value;
  const index = Number(value);
  if (!Number.isNaN(index) && options[index] !== undefined) return `${String.fromCharCode(65 + index)}. ${options[index]}`;
  return value;
}

export function AttemptReview({ review, showStudent = false }: { review: ReviewData; showStudent?: boolean }) {
  const { attempt, exam, answers: answerRows } = review;

  const gradedRows = answerRows.filter((row) => row.answer.isGraded);
  const correct = gradedRows.filter((row) => row.answer.isCorrect).length;
  const incorrect = gradedRows.filter((row) => !row.answer.isCorrect && row.answer.response.trim().length > 0).length;
  const blank = gradedRows.filter((row) => row.answer.response.trim().length === 0).length;
  const ungraded = answerRows.filter((row) => !row.answer.isGraded);
  const accuracy = gradedRows.length > 0 ? Math.round((correct / gradedRows.length) * 100) : 0;

  const minutesTaken =
    attempt.submittedAt && attempt.startedAt
      ? Math.max(0, Math.round((attempt.submittedAt.getTime() - attempt.startedAt.getTime()) / 60000))
      : 0;

  const typeBuckets = new Map<QuestionType, { correct: number; total: number; points: number; max: number }>();
  for (const row of answerRows) {
    const bucket = typeBuckets.get(row.question.type) ?? { correct: 0, total: 0, points: 0, max: 0 };
    bucket.total += 1;
    bucket.max += row.points ?? row.question.points;
    bucket.points += row.answer.pointsAwarded;
    if (row.answer.isCorrect) bucket.correct += 1;
    typeBuckets.set(row.question.type, bucket);
  }
  const typeLabels = [...typeBuckets.keys()].map((type) => questionTypeLabel(type));
  const typeCorrect = [...typeBuckets.values()].map((bucket) => bucket.correct);
  const typeIncorrect = [...typeBuckets.values()].map((bucket) => bucket.total - bucket.correct);

  const categoryBuckets = new Map<string, { correct: number; total: number }>();
  for (const row of answerRows) {
    if (!row.answer.isGraded) continue;
    const key = review.categoryName ?? "This exam";
    const bucket = categoryBuckets.get(key) ?? { correct: 0, total: 0 };
    bucket.total += 1;
    if (row.answer.isCorrect) bucket.correct += 1;
    categoryBuckets.set(key, bucket);
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Score", value: `${attempt.score}/${attempt.maxScore}`, hint: `${exam.passingScore}% needed to pass`, icon: "🧮" },
          { label: "Percentage", value: `${attempt.percentage}%`, hint: attempt.passed ? "Pass mark cleared" : "Below pass mark", icon: "🎯" },
          { label: "Accuracy", value: `${accuracy}%`, hint: `${correct} of ${gradedRows.length} graded correct`, icon: "✅" },
          { label: "Time used", value: `${minutesTaken} min`, hint: `allowed ${exam.durationMinutes} min`, icon: "⏱️" },
        ].map((item) => (
          <div key={item.label} className="card animate-rise p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[0.65rem] font-bold uppercase tracking-[0.16em] text-muted">{item.label}</p>
                <p className="mt-2 font-display text-2xl font-bold">{item.value}</p>
                <p className="mt-1 text-xs text-muted">{item.hint}</p>
              </div>
              <span className="text-xl" aria-hidden>{item.icon}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <SectionCard title="Correctness by question type" subtitle="Graded objective items" className="xl:col-span-2">
          <ComparisonBars
            labels={typeLabels}
            series={[
              { label: "Correct", data: typeCorrect, color: "#34d399" },
              { label: "Incorrect", data: typeIncorrect, color: "#fb7185" },
            ]}
          />
        </SectionCard>
        <SectionCard title="Category accuracy" subtitle="Graded answers grouped by subject">
          {categoryBuckets.size > 0 ? (
            <SkillRadar
              labels={[...categoryBuckets.keys()]}
              values={[...categoryBuckets.values()].map((bucket) =>
                bucket.total > 0 ? Math.round((bucket.correct / bucket.total) * 100) : 0,
              )}
            />
          ) : (
            <p className="py-16 text-center text-sm text-muted">Grading pending.</p>
          )}
        </SectionCard>
      </div>

      {ungraded.length > 0 && (
        <div
          className="animate-pop rounded-xl border px-4 py-3 text-sm"
          style={{
            color: "var(--warn)",
            borderColor: "color-mix(in oklab, var(--warn), transparent 60%)",
            background: "color-mix(in oklab, var(--warn), transparent 90%)",
          }}
        >
          {ungraded.length} essay response(s) are awaiting manual grading. Scores shown so far cover objective
          questions only and will update once your teacher releases the final marks.
        </div>
      )}

      <SectionCard
        title="Answer-by-answer review"
        subtitle={`${answerRows.length} questions · ${showStudent ? "your" : "student"} responses compared with the answer key`}
      >
        <ol className="space-y-4">
          {answerRows.map((row, rowIndex) => {
            const isEssay = row.question.type === "essay";
            const matches =
              !isEssay && normaliseText(row.answer.response) === normaliseText(row.question.correctAnswer);
            return (
              <li key={row.answer.id} className="rounded-xl border border-line bg-[var(--surface-2)] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-xs font-bold"
                      style={{
                        background: !row.answer.isGraded
                          ? "color-mix(in oklab, var(--warn), transparent 80%)"
                          : row.answer.isCorrect
                            ? "color-mix(in oklab, var(--success), transparent 80%)"
                            : "color-mix(in oklab, var(--danger), transparent 80%)",
                        color: !row.answer.isGraded
                          ? "var(--warn)"
                          : row.answer.isCorrect
                            ? "var(--success)"
                            : "var(--danger)",
                      }}
                    >
                      {rowIndex + 1}
                    </span>
                    <div>
                      <p className="whitespace-pre-wrap font-medium">{row.question.questionText}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Badge label={questionTypeLabel(row.question.type)} tone="published" />
                        <Badge label={`${row.question.difficulty}`} tone={row.question.difficulty === "easy" ? "passed" : row.question.difficulty === "medium" ? "pending" : "failed"} />
                        <span className="chip">{row.points ?? row.question.points} pts</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-lg font-bold">
                      {row.answer.pointsAwarded}/{row.points ?? row.question.points}
                    </p>
                    <p className="text-[0.68rem] uppercase tracking-wider text-muted">
                      {!row.answer.isGraded ? "Ungraded" : row.answer.isCorrect ? "Correct" : row.answer.response ? "Incorrect" : "No answer"}
                    </p>
                  </div>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-line bg-[var(--surface)] px-3 py-2.5">
                    <p className="text-[0.62rem] font-bold uppercase tracking-wider text-muted">Your response</p>
                    <p className="mt-1 text-sm">
                      {row.answer.response.trim().length === 0
                        ? "— left blank —"
                        : row.question.type === "mcq"
                          ? optionText(row.question.options, row.answer.response)
                          : row.answer.response}
                    </p>
                  </div>
                  <div className="rounded-lg border border-line bg-[var(--surface)] px-3 py-2.5">
                    <p className="text-[0.62rem] font-bold uppercase tracking-wider text-muted">
                      {isEssay ? "Marking guide" : "Correct answer"}
                    </p>
                    <p className="mt-1 text-sm">
                      {isEssay
                        ? row.question.correctAnswer || "Teacher judged against the marking guide."
                        : row.question.type === "mcq"
                          ? optionText(row.question.options, row.question.correctAnswer)
                          : row.question.correctAnswer}
                    </p>
                  </div>
                </div>

                {row.answer.feedback && (
                  <div
                    className="mt-3 rounded-lg border px-3 py-2.5 text-sm"
                    style={{
                      borderColor: "color-mix(in oklab, var(--accent), transparent 60%)",
                      background: "color-mix(in oklab, var(--accent), transparent 92%)",
                    }}
                  >
                    <p className="text-[0.62rem] font-bold uppercase tracking-wider" style={{ color: "var(--accent)" }}>
                      Teacher feedback
                    </p>
                    <p className="mt-1">{row.answer.feedback}</p>
                  </div>
                )}

                {!isEssay && !matches && row.question.explanation && (
                  <p className="mt-3 text-xs text-muted">
                    <span className="font-semibold text-fg">Why: </span>
                    {row.question.explanation}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      </SectionCard>

      <SectionCard title="Points by question type" subtitle="Marks earned against available marks">
        <div className="space-y-4">
          {[...typeBuckets.entries()].map(([type, bucket]) => {
            const share = bucket.max > 0 ? (bucket.points / bucket.max) * 100 : 0;
            return (
              <div key={type}>
                <div className="flex items-center justify-between text-sm">
                  <span>{questionTypeLabel(type)}</span>
                  <span className="text-muted">
                    {bucket.points}/{bucket.max} pts · {bucket.correct}/{bucket.total} correct
                  </span>
                </div>
                <div className="mt-1.5">
                  <Progress value={share} tone={share >= 60 ? "success" : share >= 30 ? "warn" : "danger"} />
                </div>
              </div>
            );
          })}
        </div>
      </SectionCard>
    </div>
  );
}
