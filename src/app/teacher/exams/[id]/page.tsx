import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, count, eq, ilike, notInArray, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { attempts, categories, examQuestions, exams, questions } from "@/db/schema";
import {
  attachQuestionAction,
  detachQuestionAction,
  moveQuestionAction,
  setExamStatusAction,
  updateQuestionPointsAction,
} from "@/app/actions/teacher";
import { ExamForm } from "@/components/exam-form";
import { ConfirmButton } from "@/components/confirm-button";
import { Badge, DifficultyBadge, EmptyState, PageHeader, SectionCard, TypeBadge, formatDateTime } from "@/components/ui";
import { questionTypeLabel } from "@/lib/grading";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ExamEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; q?: string; type?: string }>;
}) {
  await requireRole(["teacher", "admin"], "/teacher/exams");
  const [{ id }, { error, q, type }] = await Promise.all([params, searchParams]);
  const examId = Number(id);
  if (!Number.isFinite(examId)) notFound();

  const [row] = await db
    .select({ exam: exams, categoryName: categories.name })
    .from(exams)
    .leftJoin(categories, eq(exams.categoryId, categories.id))
    .where(eq(exams.id, examId))
    .limit(1);
  if (!row) notFound();

  const attached = await db
    .select({ link: examQuestions, question: questions, categoryName: categories.name })
    .from(examQuestions)
    .innerJoin(questions, eq(examQuestions.questionId, questions.id))
    .leftJoin(categories, eq(questions.categoryId, categories.id))
    .where(eq(examQuestions.examId, examId))
    .orderBy(asc(examQuestions.position));

  const attachedIds = attached.map((item) => item.question.id);

  const pickerConditions: SQL[] = [];
  if (attachedIds.length > 0) pickerConditions.push(notInArray(questions.id, attachedIds));
  if (q) pickerConditions.push(ilike(questions.questionText, `%${q}%`));
  if (type && ["mcq", "truefalse", "fill_blank", "essay"].includes(type)) {
    pickerConditions.push(eq(questions.type, type as "mcq"));
  }

  const [categoryRows, available, [{ value: attemptCount }]] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.name)),
    db
      .select({ question: questions, categoryName: categories.name })
      .from(questions)
      .leftJoin(categories, eq(questions.categoryId, categories.id))
      .where(pickerConditions.length > 0 ? and(...pickerConditions) : undefined)
      .orderBy(asc(questions.type), asc(questions.id))
      .limit(24),
    db.select({ value: count() }).from(attempts).where(eq(attempts.examId, examId)),
  ]);

  const totalPoints = attached.reduce((sum, item) => sum + item.link.points, 0);
  const typeCounts = attached.reduce<Record<string, number>>((acc, item) => {
    acc[item.question.type] = (acc[item.question.type] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Exam editor"
        title={row.exam.title}
        subtitle={row.exam.description ?? undefined}
        actions={
          <>
            <Link href="/teacher/exams" className="btn btn-ghost">← All exams</Link>
            {row.exam.status !== "published" ? (
              <form action={setExamStatusAction}>
                <input type="hidden" name="examId" value={row.exam.id} />
                <input type="hidden" name="status" value="published" />
                <button type="submit" className="btn btn-primary" disabled={attached.length === 0}>
                  Publish exam
                </button>
              </form>
            ) : (
              <form action={setExamStatusAction}>
                <input type="hidden" name="examId" value={row.exam.id} />
                <input type="hidden" name="status" value="closed" />
                <button type="submit" className="btn btn-danger">Close exam</button>
              </form>
            )}
          </>
        }
      />

      {error && (
        <p
          className="animate-pop rounded-xl border px-4 py-3 text-sm"
          style={{
            color: "var(--danger)",
            borderColor: "color-mix(in oklab, var(--danger), transparent 60%)",
            background: "color-mix(in oklab, var(--danger), transparent 90%)",
          }}
        >
          {error}
        </p>
      )}

      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <SectionCard title="Exam configuration" subtitle="Metadata, timing and rules">
            <ExamForm categories={categoryRows} exam={row.exam} />
          </SectionCard>

          <SectionCard
            title={`Attached questions (${attached.length})`}
            subtitle={`${totalPoints} total points · drag-free ordering with the arrows`}
          >
            {attached.length === 0 ? (
              <EmptyState
                icon="🧩"
                title="No questions attached"
                description="Use the question picker on the right to attach items. An exam needs at least one question before it can be published."
              />
            ) : (
              <ol className="space-y-3">
                {attached.map((item, index) => (
                  <li key={item.link.id} className="rounded-xl border border-line bg-[var(--surface-2)] p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--brand-soft)] text-xs font-bold text-brand">
                          {index + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="line-clamp-2 text-sm font-medium">{item.question.questionText}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <TypeBadge type={item.question.type} />
                            <DifficultyBadge difficulty={item.question.difficulty} />
                            <span className="chip">{item.categoryName ?? "Uncategorised"}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <form action={moveQuestionAction}>
                          <input type="hidden" name="examId" value={row.exam.id} />
                          <input type="hidden" name="examQuestionId" value={item.link.id} />
                          <input type="hidden" name="direction" value="up" />
                          <button type="submit" className="btn btn-ghost !px-2.5 !py-1.5 !text-xs" disabled={index === 0}>
                            ↑
                          </button>
                        </form>
                        <form action={moveQuestionAction}>
                          <input type="hidden" name="examId" value={row.exam.id} />
                          <input type="hidden" name="examQuestionId" value={item.link.id} />
                          <input type="hidden" name="direction" value="down" />
                          <button
                            type="submit"
                            className="btn btn-ghost !px-2.5 !py-1.5 !text-xs"
                            disabled={index === attached.length - 1}
                          >
                            ↓
                          </button>
                        </form>
                        <form action={updateQuestionPointsAction} className="flex items-center gap-1.5">
                          <input type="hidden" name="examId" value={row.exam.id} />
                          <input type="hidden" name="examQuestionId" value={item.link.id} />
                          <input
                            name="points"
                            type="number"
                            min={1}
                            max={50}
                            defaultValue={item.link.points}
                            className="field !w-20 !py-1.5"
                            aria-label="Points for this question"
                          />
                          <button type="submit" className="btn btn-ghost !px-2.5 !py-1.5 !text-xs">
                            Set pts
                          </button>
                        </form>
                        <form action={detachQuestionAction}>
                          <input type="hidden" name="examId" value={row.exam.id} />
                          <input type="hidden" name="questionId" value={item.question.id} />
                          <ConfirmButton
                            message="Remove this question from the exam?"
                            className="btn btn-danger !px-2.5 !py-1.5 !text-xs"
                          >
                            Remove
                          </ConfirmButton>
                        </form>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </SectionCard>
        </div>

        <div className="space-y-4">
          <SectionCard title="Composition snapshot" subtitle="Live totals for this exam">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              {[
                ["Questions", attached.length],
                ["Total points", totalPoints],
                ["Duration", `${row.exam.durationMinutes} min`],
                ["Pass mark", `${row.exam.passingScore}%`],
                ["Attempts", row.exam.maxAttempts],
                ["Recorded attempts", Number(attemptCount)],
              ].map(([label, value]) => (
                <div key={String(label)} className="rounded-lg border border-line bg-[var(--surface-2)] px-3 py-2">
                  <dt className="text-[0.62rem] uppercase tracking-wider text-muted">{label}</dt>
                  <dd className="mt-0.5 font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 space-y-2">
              {Object.entries(typeCounts).length === 0 ? (
                <p className="text-sm text-muted">No composition yet.</p>
              ) : (
                Object.entries(typeCounts).map(([key, value]) => (
                  <div key={key} className="flex items-center justify-between text-sm">
                    <span className="text-muted">{questionTypeLabel(key as "mcq")}</span>
                    <Badge label={`${value} item${value === 1 ? "" : "s"}`} tone="published" />
                  </div>
                ))
              )}
            </div>
            <p className="mt-4 text-xs text-muted">
              Schedule: {formatDateTime(row.exam.scheduledStart)} → {formatDateTime(row.exam.scheduledEnd)}
            </p>
          </SectionCard>

          <SectionCard title="Question picker" subtitle="Attach items from the shared bank">
            <form method="get" className="mb-4 space-y-3">
              <div>
                <label className="label" htmlFor="p-q">Search</label>
                <input id="p-q" name="q" className="field" defaultValue={q ?? ""} placeholder="Search question text" />
              </div>
              <div>
                <label className="label" htmlFor="p-type">Type</label>
                <select id="p-type" name="type" className="field" defaultValue={type ?? ""}>
                  <option value="">All types</option>
                  <option value="mcq">Multiple choice</option>
                  <option value="truefalse">True / False</option>
                  <option value="fill_blank">Fill in the blank</option>
                  <option value="essay">Essay</option>
                </select>
              </div>
              <button type="submit" className="btn btn-ghost w-full">Search bank</button>
            </form>

            {available.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">
                No further questions available.{" "}
                <Link href="/teacher/questions" className="font-semibold text-brand hover:underline">
                  Add more to the bank
                </Link>
                .
              </p>
            ) : (
              <ul className="max-h-[26rem] space-y-2.5 overflow-y-auto pr-1">
                {available.map(({ question, categoryName }) => (
                  <li key={question.id} className="rounded-xl border border-line bg-[var(--surface-2)] p-3">
                    <p className="line-clamp-2 text-sm">{question.questionText}</p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <TypeBadge type={question.type} />
                        <span className="chip">{question.points} pts</span>
                        <span className="chip">{categoryName ?? "Uncategorised"}</span>
                      </div>
                      <form action={attachQuestionAction}>
                        <input type="hidden" name="examId" value={row.exam.id} />
                        <input type="hidden" name="questionId" value={question.id} />
                        <button type="submit" className="btn btn-primary !px-2.5 !py-1.5 !text-xs">
                          Attach
                        </button>
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
