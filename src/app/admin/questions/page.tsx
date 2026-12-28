import Link from "next/link";
import { and, asc, count, desc, eq, ilike, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { categories, examQuestions, questions, users } from "@/db/schema";
import { deleteQuestionAction } from "@/app/actions/teacher";
import { ConfirmButton } from "@/components/confirm-button";
import { Badge, DataTable, DifficultyBadge, EmptyState, PageHeader, SectionCard, StatCard, TypeBadge } from "@/components/ui";
import { getPlatformStats } from "@/lib/data";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Question bank" };

export default async function AdminQuestionsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string; category?: string }>;
}) {
  await requireRole(["admin"], "/admin/questions");
  const filters = await searchParams;

  const conditions: SQL[] = [];
  if (filters.type && ["mcq", "truefalse", "fill_blank", "essay"].includes(filters.type)) {
    conditions.push(eq(questions.type, filters.type as "mcq"));
  }
  if (filters.category) {
    const categoryId = Number(filters.category);
    if (Number.isFinite(categoryId)) conditions.push(eq(questions.categoryId, categoryId));
  }
  if (filters.q) conditions.push(ilike(questions.questionText, `%${filters.q}%`));

  const [stats, categoryRows, usage, rows] = await Promise.all([
    getPlatformStats(),
    db.select().from(categories).orderBy(asc(categories.name)),
    db
      .select({ questionId: examQuestions.questionId, total: count() })
      .from(examQuestions)
      .groupBy(examQuestions.questionId),
    db
      .select({ question: questions, categoryName: categories.name, authorName: users.name })
      .from(questions)
      .leftJoin(categories, eq(questions.categoryId, categories.id))
      .leftJoin(users, eq(questions.createdById, users.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(questions.createdAt))
      .limit(200),
  ]);

  const usageMap = new Map(usage.map((row) => [row.questionId, Number(row.total)]));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Content oversight"
        title="Question bank"
        subtitle="Every item on the platform with usage counts. Teachers author questions in their own workspace."
        actions={
          <>
            <Link href="/teacher/questions" className="btn btn-primary">Author questions</Link>
            <Link href="/admin/exams" className="btn btn-ghost">Exams</Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Total questions" value={stats.questions.total} icon="🧠" />
        <StatCard label="Multiple choice" value={stats.questions.mcq} icon="🔘" tone="accent" />
        <StatCard label="True / False" value={stats.questions.truefalse} icon="⚖️" tone="success" />
        <StatCard label="Fill in blank" value={stats.questions.fillBlank} icon="✏️" tone="warn" />
        <StatCard label="Essay" value={stats.questions.essay} icon="📝" tone="danger" />
      </div>

      <SectionCard title="Filter the bank" subtitle="Keyword, type and subject area">
        <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <label className="label" htmlFor="a-q">Keyword</label>
            <input id="a-q" name="q" className="field" defaultValue={filters.q ?? ""} placeholder="Search question text" />
          </div>
          <div>
            <label className="label" htmlFor="a-type">Type</label>
            <select id="a-type" name="type" className="field" defaultValue={filters.type ?? ""}>
              <option value="">All types</option>
              <option value="mcq">Multiple choice</option>
              <option value="truefalse">True / False</option>
              <option value="fill_blank">Fill in the blank</option>
              <option value="essay">Essay</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="a-category">Category</label>
            <select id="a-category" name="category" className="field" defaultValue={filters.category ?? ""}>
              <option value="">All categories</option>
              {categoryRows.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2 lg:col-span-4">
            <button type="submit" className="btn btn-primary">Apply filters</button>
            <Link href="/admin/questions" className="btn btn-ghost">Reset</Link>
            <span className="ml-auto text-xs text-muted">{rows.length} result(s)</span>
          </div>
        </form>
      </SectionCard>

      {rows.length === 0 ? (
        <EmptyState icon="🔍" title="No questions match" description="Try a different filter combination." />
      ) : (
        <SectionCard title="Bank contents" subtitle="Attachment count shows how many exams use each item">
          <DataTable headers={["Question", "Type", "Level", "Points", "Category", "Author", "Used in", ""]}>
            {rows.map(({ question, categoryName, authorName }) => (
              <tr key={question.id} className="transition hover:bg-[var(--surface-2)]">
                <td className="max-w-md px-4 py-3">
                  <p className="line-clamp-2 font-medium">{question.questionText}</p>
                  {question.options.length > 0 && (
                    <p className="mt-1 text-xs text-muted">
                      {question.options.length} options · correct {String.fromCharCode(65 + Number(question.correctAnswer))}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3"><TypeBadge type={question.type} /></td>
                <td className="px-4 py-3"><DifficultyBadge difficulty={question.difficulty} /></td>
                <td className="px-4 py-3 font-semibold">{question.points}</td>
                <td className="px-4 py-3 text-muted">{categoryName ?? "—"}</td>
                <td className="px-4 py-3 text-muted">{authorName ?? "—"}</td>
                <td className="px-4 py-3">
                  <Badge label={`${usageMap.get(question.id) ?? 0} exam(s)`} tone={usageMap.get(question.id) ? "published" : "draft"} />
                </td>
                <td className="px-4 py-3">
                  <form action={deleteQuestionAction}>
                    <input type="hidden" name="questionId" value={question.id} />
                    <ConfirmButton
                      message={`Delete question #${question.id}? This removes it from every exam.`}
                      className="btn btn-danger !px-3 !py-1.5 !text-xs"
                    >
                      Delete
                    </ConfirmButton>
                  </form>
                </td>
              </tr>
            ))}
          </DataTable>
        </SectionCard>
      )}
    </div>
  );
}
