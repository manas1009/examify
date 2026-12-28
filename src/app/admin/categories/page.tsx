import { asc, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, exams, questions } from "@/db/schema";
import { deleteCategoryAction } from "@/app/actions/teacher";
import { ConfirmButton } from "@/components/confirm-button";
import { CreateCategoryForm } from "@/components/admin-forms";
import { EmptyState, PageHeader, SectionCard } from "@/components/ui";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Categories" };

export default async function AdminCategoriesPage() {
  await requireRole(["admin"], "/admin/categories");

  const [rows, questionCounts, examCounts] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.name)),
    db.select({ categoryId: questions.categoryId, total: count() }).from(questions).groupBy(questions.categoryId),
    db.select({ categoryId: exams.categoryId, total: count() }).from(exams).groupBy(exams.categoryId),
  ]);

  const questionMap = new Map(questionCounts.map((row) => [row.categoryId, Number(row.total)]));
  const examMap = new Map(examCounts.map((row) => [row.categoryId, Number(row.total)]));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Taxonomy"
        title="Categories"
        subtitle="Subject areas used to organise the question bank and exam catalogue."
      />

      <SectionCard title="Create a category" subtitle="The slug is generated from the name">
        <CreateCategoryForm />
      </SectionCard>

      {rows.length === 0 ? (
        <EmptyState icon="🏷️" title="No categories yet" description="Create your first subject area above." />
      ) : (
        <SectionCard title="Subject areas" subtitle={`${rows.length} categories`}>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {rows.map((row) => (
              <article key={row.id} className="card hover-lift p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-semibold">{row.name}</h3>
                    <p className="font-mono text-[0.68rem] text-muted">/{row.slug}</p>
                  </div>
                  <span
                    className="h-9 w-9 shrink-0 rounded-xl"
                    style={{ background: `linear-gradient(135deg, ${row.color}, color-mix(in oklab, ${row.color}, white 45%))` }}
                    aria-hidden
                  />
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-muted">{row.description ?? "No description provided."}</p>
                <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border border-line bg-[var(--surface-2)] px-2.5 py-2">
                    <dt className="text-[0.6rem] uppercase tracking-wider text-muted">Questions</dt>
                    <dd className="font-semibold">{questionMap.get(row.id) ?? 0}</dd>
                  </div>
                  <div className="rounded-lg border border-line bg-[var(--surface-2)] px-2.5 py-2">
                    <dt className="text-[0.6rem] uppercase tracking-wider text-muted">Exams</dt>
                    <dd className="font-semibold">{examMap.get(row.id) ?? 0}</dd>
                  </div>
                </dl>
                <form action={deleteCategoryAction} className="mt-3">
                  <input type="hidden" name="categoryId" value={row.id} />
                  <ConfirmButton
                    message={`Delete “${row.name}”? Questions and exams keep existing but become uncategorised.`}
                    className="btn btn-danger w-full !py-1.5 !text-xs"
                  >
                    Delete category
                  </ConfirmButton>
                </form>
              </article>
            ))}
          </div>
        </SectionCard>
      )}
    </div>
  );
}
