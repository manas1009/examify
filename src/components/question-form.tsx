"use client";

import { useActionState, useState } from "react";
import { createQuestionAction, updateQuestionAction, type ActionState } from "@/app/actions/teacher";
import type { Category, Question } from "@/db/schema";

type Props = {
  categories: Category[];
  question?: Question;
  onDone?: () => void;
};

const inputBase = "field";

export function QuestionForm({ categories, question }: Props) {
  const editing = Boolean(question);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    editing ? updateQuestionAction : createQuestionAction,
    null,
  );
  const [type, setType] = useState<Question["type"]>(question?.type ?? "mcq");
  const [options, setOptions] = useState<string[]>(question?.options ?? ["", "", "", ""]);

  return (
    <form action={formAction} className="space-y-4">
      {question && <input type="hidden" name="questionId" value={question.id} />}
      {state?.error && (
        <p
          className="animate-pop rounded-xl border px-3.5 py-2.5 text-sm"
          style={{
            color: "var(--danger)",
            borderColor: "color-mix(in oklab, var(--danger), transparent 60%)",
            background: "color-mix(in oklab, var(--danger), transparent 90%)",
          }}
        >
          {state.error}
        </p>
      )}
      {state?.success && (
        <p
          className="animate-pop rounded-xl border px-3.5 py-2.5 text-sm"
          style={{
            color: "var(--success)",
            borderColor: "color-mix(in oklab, var(--success), transparent 60%)",
            background: "color-mix(in oklab, var(--success), transparent 90%)",
          }}
        >
          {state.success}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="q-type">Question type</label>
          <select
            id="q-type"
            name="type"
            className={inputBase}
            value={type}
            onChange={(event) => setType(event.target.value as Question["type"])}
          >
            <option value="mcq">Multiple choice</option>
            <option value="truefalse">True / False</option>
            <option value="fill_blank">Fill in the blank</option>
            <option value="essay">Essay</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="q-category">Category</label>
          <select id="q-category" name="categoryId" className={inputBase} defaultValue={question?.categoryId ?? ""}>
            <option value="">Uncategorised</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="q-difficulty">Difficulty</label>
          <select id="q-difficulty" name="difficulty" className={inputBase} defaultValue={question?.difficulty ?? "easy"}>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>
      </div>

      <div>
        <label className="label" htmlFor="q-text">Question text</label>
        <textarea
          id="q-text"
          name="questionText"
          className={`${inputBase} min-h-24`}
          defaultValue={question?.questionText ?? ""}
          placeholder="Ask a clear, unambiguous question. You may use `code` formatting."
          required
        />
      </div>

      {type === "mcq" && (
        <div className="rounded-xl border border-line bg-[var(--surface-2)] p-4">
          <p className="label">Answer options — tick the correct one</p>
          <div className="space-y-2">
            {options.map((option, index) => (
              <div key={index} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="correctOption"
                  value={String(index)}
                  defaultChecked={question?.correctAnswer === String(index)}
                  required
                  className="h-4 w-4 accent-[var(--brand)]"
                  aria-label={`Option ${String.fromCharCode(65 + index)} is correct`}
                />
                <input
                  name={`option${index}`}
                  className={inputBase}
                  placeholder={`Option ${String.fromCharCode(65 + index)}`}
                  value={option}
                  onChange={(event) => {
                    const next = [...options];
                    next[index] = event.target.value;
                    setOptions(next);
                  }}
                />
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">Empty options are discarded. At least two options are required.</p>
        </div>
      )}

      {type === "truefalse" && (
        <div>
          <label className="label" htmlFor="q-boolean">Correct answer</label>
          <select id="q-boolean" name="correctBoolean" className={inputBase} defaultValue={question?.correctAnswer ?? "true"}>
            <option value="true">True</option>
            <option value="false">False</option>
          </select>
        </div>
      )}

      {(type === "fill_blank" || type === "essay") && (
        <div>
          <label className="label" htmlFor="q-answer">
            {type === "fill_blank" ? "Expected answer" : "Marking guide (optional)"}
          </label>
          <input
            id="q-answer"
            name="correctAnswer"
            className={inputBase}
            defaultValue={question?.correctAnswer ?? ""}
            placeholder={type === "fill_blank" ? "input | read from console" : "Key points the answer must cover"}
          />
          {type === "fill_blank" && (
            <p className="mt-1.5 text-xs text-muted">Separate acceptable variants with a pipe (|).</p>
          )}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
        <div>
          <label className="label" htmlFor="q-points">Points</label>
          <input
            id="q-points"
            name="points"
            type="number"
            min={1}
            max={20}
            className={inputBase}
            defaultValue={question?.points ?? 1}
          />
        </div>
        <div>
          <label className="label" htmlFor="q-explanation">Explanation (shown during review)</label>
          <input
            id="q-explanation"
            name="explanation"
            className={inputBase}
            defaultValue={question?.explanation ?? ""}
            placeholder="Why is this the correct answer?"
          />
        </div>
      </div>

      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Saving…" : editing ? "Save changes" : "Add question to bank"}
      </button>
    </form>
  );
}
