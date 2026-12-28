import Link from "next/link";
import { and, asc, desc, eq, ilike, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { categories, questions, users } from "@/db/schema";
import { deleteQuestionAction } from "@/app/actions/teacher";
import { QuestionForm } from "@/components/question-form";
import { ConfirmButton } from "@/components/confirm-button";
import { Badge, DataTable, DifficultyBadge, EmptyState, PageHeader, SectionCard, TypeBadge } from "@/components/ui";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Question bank" };

export default async function TeacherQuestionsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; category?: string; difficulty?: string; q?: string }>;
}) {
  const user = await requireRole(["teacher", "admin"], "/teacher/questions");
  const filters = await searchParams;

  const conditions: SQL[] = [];
  if (filters.type && ["mcq", "truefalse", "fill_blank", "essay"].includes(filters.type)) {
    conditions.push(eq(questions.type, filters.type as "mcq"));
  }
  if (filters.difficulty && ["easy", "medium", "hard"].includes(filters.difficulty)) {
    conditions.push(eq(questions.difficulty, filters.difficulty as "easy"));
  }
  if (filters.category) {
    const categoryId = Number(filters.category);
    if (Number.isFinite(categoryId)) conditions.push(eq(questions.categoryId, categoryId));
  }
  if (filters.q) conditions.push(ilike(questions.questionText, `%${filters.q}%`));

  const [categoryRows, rows] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.name)),
    db
      .select({ question: questions, categoryName: categories.name, authorName: users.name })
      .from(questions)
      .leftJoin(categories, eq(questions.categoryId, categories.id))
      .leftJoin(users, eq(questions.createdById, users.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(questions.createdAt))
      .limit(150),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Content authoring"
        title="Question bank"
        subtitle="Create and curate MCQ, True/False, Fill-in-the-Blank and Essay items with categories, difficulty and points."
        actions={<Link href="/teacher/exams" className="btn btn-ghost">Go to exams</Link>}
      />

      <details className="card group p-5" open>
        <summary className="cursor-pointer list-none">
          <span className="font-display text-base font-semibold">➕ Create a new question</span>
          <span className="ml-2 text-xs text-muted">objective items grade automatically · essays flow to the grading queue</span>
        </summary>
        <div className="mt-5">
          <QuestionForm categories={categoryRows} />
        </div>
      </details>

      <SectionCard title={`Filter & browse (${rows.length})`} subtitle="Filter by type, subject area, difficulty or keyword">
        <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <label className="label" htmlFor="f-q">Keyword</label>
            <input id="f-q" name="q" className="field" defaultValue={filters.q ?? ""} placeholder="Search question text" />
          </div>
          <div>
            <label className="label" htmlFor="f-type">Type</label>
            <select id="f-type" name="type" className="field" defaultValue={filters.type ?? ""}>
              <option value="">All types</option>
              <option value="mcq">Multiple choice</option>
              <option value="truefalse">True / False</option>
              <option value="fill_blank">Fill in the blank</option>
              <option value="essay">Essay</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="f-category">Category</label>
            <select id="f-category" name="category" className="field" defaultValue={filters.category ?? ""}>
              <option value="">All categories</option>
              {categoryRows.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="f-difficulty">Difficulty</label>
            <select id="f-difficulty" name="difficulty" className="field" defaultValue={filters.difficulty ?? ""}>
              <option value="">All levels</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
          <div className="flex items-end gap-2 lg:col-span-5">
            <button type="submit" className="btn btn-primary">Apply filters</button>
            <Link href="/teacher/questions" className="btn btn-ghost">Reset</Link>
          </div>
        </form>
      </SectionCard>

      {rows.length === 0 ? (
        <EmptyState
          icon="🧠"
          title="No questions match"
          description="Adjust the filters above or add a new question to the bank."
        />
      ) : (
        <SectionCard title="Question bank" subtitle="Expand a question to edit it inline">
          <DataTable headers={["Question", "Type", "Difficulty", "Points", "Category", "Author", ""]}>
            {rows.map(({ question, categoryName, authorName }) => (
              <tr key={question.id} className="align-top">
                <td className="max-w-md px-4 py-3">
                  <p className="line-clamp-2 font-medium">{question.questionText}</p>
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs font-semibold text-brand">Edit question</summary>
                    <div className="mt-3 rounded-xl border border-line bg-[var(--surface-2)] p-4">
                      <QuestionForm categories={categoryRows} question={question} />
                    </div>
                  </details>
                </td>
                <td className="px-4 py-3"><TypeBadge type={question.type} /></td>
                <td className="px-4 py-3"><DifficultyBadge difficulty={question.difficulty} /></td>
                <td className="px-4 py-3 font-semibold">{question.points}</td>
                <td className="px-4 py-3 text-muted">{categoryName ?? "—"}</td>
                <td className="px-4 py-3 text-muted">{authorName ?? "—"}</td>
                <td className="px-4 py-3">
                  <form action={deleteQuestionAction}>
                    <input type="hidden" name="questionId" value={question.id} />
                    <ConfirmButton
                      message={`Delete question #${question.id}? This also removes it from every exam.`}
                      className="btn btn-danger !px-3 !py-1.5 !text-xs"
                    >
                      Delete
                    </ConfirmButton>
                  </form>
                </td>
              </tr>
            ))}
          </DataTable>
          <p className="mt-3 flex items-center gap-2 text-xs text-muted">
            <Badge label="Note" tone="published" /> Deleting a question removes its historical answers too.
          </p>
        </SectionCard>
      )}
    </div>
  );
}
