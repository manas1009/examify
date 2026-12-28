"use client";

import { useActionState } from "react";
import { createExamAction, updateExamAction, type ActionState } from "@/app/actions/teacher";
import type { Category, Exam } from "@/db/schema";

function toLocalInput(value: Date | null): string {
  if (!value) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`;
}

export function ExamForm({ categories, exam }: { categories: Category[]; exam?: Exam }) {
  const editing = Boolean(exam);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    editing ? updateExamAction : createExamAction,
    null,
  );

  const tone = state?.error ? "var(--danger)" : state?.success ? "var(--success)" : null;

  return (
    <form action={formAction} className="space-y-4">
      {exam && <input type="hidden" name="examId" value={exam.id} />}
      {tone && (
        <p
          className="animate-pop rounded-xl border px-3.5 py-2.5 text-sm"
          style={{
            color: tone,
            borderColor: `color-mix(in oklab, ${tone}, transparent 60%)`,
            background: `color-mix(in oklab, ${tone}, transparent 90%)`,
          }}
        >
          {state?.error ?? state?.success}
        </p>
      )}

      <div>
        <label className="label" htmlFor="e-title">Exam title</label>
        <input id="e-title" name="title" className="field" required defaultValue={exam?.title ?? ""} placeholder="Python Full Stack Fundamentals" />
      </div>

      <div>
        <label className="label" htmlFor="e-description">Description / instructions</label>
        <textarea
          id="e-description"
          name="description"
          className="field min-h-20"
          defaultValue={exam?.description ?? ""}
          placeholder="Tell students what this exam covers."
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="label" htmlFor="e-category">Category</label>
          <select id="e-category" name="categoryId" className="field" defaultValue={exam?.categoryId ?? ""}>
            <option value="">Uncategorised</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="e-duration">Duration (minutes)</label>
          <input id="e-duration" name="durationMinutes" type="number" min={1} max={300} className="field" defaultValue={exam?.durationMinutes ?? 30} />
        </div>
        <div>
          <label className="label" htmlFor="e-passing">Passing score (%)</label>
          <input id="e-passing" name="passingScore" type="number" min={1} max={100} className="field" defaultValue={exam?.passingScore ?? 50} />
        </div>
        <div>
          <label className="label" htmlFor="e-attempts">Attempt limit</label>
          <input id="e-attempts" name="maxAttempts" type="number" min={1} max={10} className="field" defaultValue={exam?.maxAttempts ?? 1} />
        </div>
        <div>
          <label className="label" htmlFor="e-start">Opens at</label>
          <input id="e-start" name="scheduledStart" type="datetime-local" className="field" defaultValue={toLocalInput(exam?.scheduledStart ?? null)} />
        </div>
        <div>
          <label className="label" htmlFor="e-end">Closes at</label>
          <input id="e-end" name="scheduledEnd" type="datetime-local" className="field" defaultValue={toLocalInput(exam?.scheduledEnd ?? null)} />
        </div>
      </div>

      <label className="flex items-center gap-2.5 text-sm">
        <input
          type="checkbox"
          name="shuffleQuestions"
          defaultChecked={exam?.shuffleQuestions ?? false}
          className="h-4 w-4 accent-[var(--brand)]"
        />
        Shuffle question order for each attempt
      </label>

      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Saving…" : editing ? "Save exam" : "Create exam & add questions →"}
      </button>
    </form>
  );
}
