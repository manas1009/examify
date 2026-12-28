"use client";

import { useActionState } from "react";
import { gradeEssayAction, type ActionState } from "@/app/actions/teacher";

export function EssayGrader({
  attemptId,
  answerId,
  maxPoints,
  awarded,
  feedback,
}: {
  attemptId: number;
  answerId: number;
  maxPoints: number;
  awarded: number;
  feedback: string | null;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(gradeEssayAction, null);
  const tone = state?.error ? "var(--danger)" : state?.success ? "var(--success)" : null;

  return (
    <form action={formAction} className="mt-3 space-y-2.5 rounded-lg border border-line bg-[var(--surface)] p-3.5">
      <input type="hidden" name="attemptId" value={attemptId} />
      <input type="hidden" name="answerId" value={answerId} />
      {tone && <p style={{ color: tone }} className="text-xs font-medium">{state?.error ?? state?.success}</p>}
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-32">
          <label className="label" htmlFor={`points-${answerId}`}>Marks (0–{maxPoints})</label>
          <input
            id={`points-${answerId}`}
            name="points"
            type="number"
            min={0}
            max={maxPoints}
            step="0.5"
            defaultValue={awarded}
            className="field"
            required
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Saving…" : "Save marks"}
        </button>
      </div>
      <div>
        <label className="label" htmlFor={`feedback-${answerId}`}>Feedback to the student</label>
        <textarea
          id={`feedback-${answerId}`}
          name="feedback"
          className="field min-h-20"
          defaultValue={feedback ?? ""}
          placeholder="Explain what was strong and what is missing."
        />
      </div>
    </form>
  );
}
