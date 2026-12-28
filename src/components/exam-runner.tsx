"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Difficulty, QuestionType } from "@/db/schema";
import { questionTypeLabel } from "@/lib/grading";

export type RunnerQuestion = {
  id: number;
  type: QuestionType;
  difficulty: Difficulty;
  questionText: string;
  options: string[];
  points: number;
};

type Props = {
  attemptId: number;
  attemptNumber: number;
  maxAttempts: number;
  examTitle: string;
  examDescription: string | null;
  passingScore: number;
  shuffle: boolean;
  expiresAt: string;
  questions: RunnerQuestion[];
  savedResponses: Record<string, string>;
};

const difficultyTone: Record<Difficulty, string> = {
  easy: "var(--success)",
  medium: "var(--warn)",
  hard: "var(--danger)",
};

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0 ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

export function ExamRunner({
  attemptId,
  attemptNumber,
  maxAttempts,
  examTitle,
  examDescription,
  passingScore,
  shuffle,
  expiresAt,
  questions,
  savedResponses,
}: Props) {
  const router = useRouter();
  const ordered = useMemo(
    () => (shuffle ? shuffleArray(questions) : questions),
    [shuffle, questions],
  );

  const [responses, setResponses] = useState<Record<string, string>>(savedResponses);
  const [index, setIndex] = useState(0);
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000)),
  );
  const [submitting, setSubmitting] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const submittedRef = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const current = ordered[index];
  const answeredCount = ordered.filter((q) => (responses[String(q.id)] ?? "").trim().length > 0).length;
  const progress = ordered.length > 0 ? Math.round((answeredCount / ordered.length) * 100) : 0;

  const doSubmit = useCallback(
    async (autoSubmitted: boolean) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      setError(null);
      try {
        const response = await fetch(`/api/attempts/${attemptId}/submit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ responses, autoSubmitted }),
        });
        const payload = (await response.json()) as { ok: boolean; redirect?: string; error?: string };
        if (!response.ok || !payload.ok) {
          setError(payload.error ?? "Submission failed. Please retry.");
          submittedRef.current = false;
          setSubmitting(false);
          return;
        }
        router.push(payload.redirect ?? `/student/results/${attemptId}`);
      } catch {
        setError("Network error while submitting. Please check your connection and retry.");
        submittedRef.current = false;
        setSubmitting(false);
      }
    },
    [attemptId, responses, router],
  );

  const scheduleSave = useCallback(
    (next: Record<string, string>) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(async () => {
        try {
          const response = await fetch(`/api/attempts/${attemptId}/save`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ responses: next }),
          });
          if (response.ok) setSavedAt(new Date().toLocaleTimeString());
        } catch {
          /* keep silent — next keystroke retries */
        }
      }, 900);
    },
    [attemptId],
  );

  const setResponse = useCallback(
    (questionId: number, value: string) => {
      setResponses((prev) => {
        const next = { ...prev, [String(questionId)]: value };
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave],
  );

  useEffect(() => {
    const timer = setInterval(() => {
      const next = Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
      setRemaining(next);
      if (next === 0) {
        clearInterval(timer);
        void doSubmit(true);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [expiresAt, doSubmit]);

  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, []);

  const danger = remaining <= 60;

  return (
    <div className="grid gap-5 xl:grid-cols-[1.65fr_1fr]">
      <section className="card animate-rise p-6">
        <header className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
          <div>
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.18em] text-brand">Attempt #{attemptNumber} of {maxAttempts}</p>
            <h1 className="mt-1 font-display text-xl font-bold">{examTitle}</h1>
            {examDescription && <p className="mt-1 max-w-xl text-sm text-muted">{examDescription}</p>}
          </div>
          <span className="chip">Pass mark {passingScore}%</span>
        </header>

        {current ? (
          <div key={current.id} className="animate-pop">
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip" style={{ color: "var(--brand)" }}>
                Question {index + 1} of {ordered.length}
              </span>
              <span className="chip">{questionTypeLabel(current.type)}</span>
              <span className="chip" style={{ color: difficultyTone[current.difficulty] }}>
                {current.difficulty}
              </span>
              <span className="chip">{current.points} pt{current.points === 1 ? "" : "s"}</span>
            </div>

            <p className="mt-5 whitespace-pre-wrap font-display text-lg font-semibold leading-relaxed">
              {current.questionText}
            </p>

            <div className="mt-6">
              {current.type === "mcq" && (
                <div className="space-y-2.5">
                  {current.options.map((option, optionIndex) => {
                    const selected = responses[String(current.id)] === String(optionIndex);
                    return (
                      <button
                        type="button"
                        key={optionIndex}
                        onClick={() => setResponse(current.id, String(optionIndex))}
                        className="flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-all"
                        style={{
                          borderColor: selected ? "var(--brand)" : "var(--line)",
                          background: selected ? "var(--brand-soft)" : "var(--surface-2)",
                        }}
                      >
                        <span
                          className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold"
                          style={{
                            background: selected ? "var(--brand)" : "var(--surface)",
                            color: selected ? "#fff" : "var(--muted)",
                          }}
                        >
                          {String.fromCharCode(65 + optionIndex)}
                        </span>
                        {option}
                      </button>
                    );
                  })}
                </div>
              )}

              {current.type === "truefalse" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    { value: "true", label: "True" },
                    { value: "false", label: "False" },
                  ].map((option) => {
                    const selected = responses[String(current.id)] === option.value;
                    return (
                      <button
                        type="button"
                        key={option.value}
                        onClick={() => setResponse(current.id, option.value)}
                        className="rounded-xl border px-4 py-3.5 text-sm font-semibold transition-all"
                        style={{
                          borderColor: selected ? "var(--brand)" : "var(--line)",
                          background: selected ? "var(--brand-soft)" : "var(--surface-2)",
                        }}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {current.type === "fill_blank" && (
                <div>
                  <label className="label" htmlFor={`fill-${current.id}`}>Your answer</label>
                  <input
                    id={`fill-${current.id}`}
                    className="field"
                    placeholder="Type the missing word or phrase"
                    value={responses[String(current.id)] ?? ""}
                    onChange={(event) => setResponse(current.id, event.target.value)}
                  />
                </div>
              )}

              {current.type === "essay" && (
                <div>
                  <div className="flex items-center justify-between">
                    <label className="label" htmlFor={`essay-${current.id}`}>Extended response</label>
                    <span className="text-xs text-muted">
                      {(responses[String(current.id)] ?? "").trim().split(/\s+/).filter(Boolean).length} words
                    </span>
                  </div>
                  <textarea
                    id={`essay-${current.id}`}
                    className="field min-h-56 leading-relaxed"
                    placeholder="Structure your answer with clear reasoning, examples and a short conclusion."
                    value={responses[String(current.id)] ?? ""}
                    onChange={(event) => setResponse(current.id, event.target.value)}
                  />
                  <p className="mt-2 text-xs text-muted">
                    Essay responses are reviewed by your teacher before final results are released.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setIndex((value) => Math.max(0, value - 1))}
                  disabled={index === 0}
                >
                  ← Previous
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setIndex((value) => Math.min(ordered.length - 1, value + 1))}
                  disabled={index === ordered.length - 1}
                >
                  Next →
                </button>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setShowConfirm(true)}
                disabled={submitting}
              >
                Submit attempt
              </button>
            </div>
          </div>
        ) : (
          <p className="py-10 text-center text-sm text-muted">This exam has no questions attached.</p>
        )}
      </section>

      <aside className="space-y-4">
        <div
          className="card animate-rise p-5 text-center"
          style={danger ? { borderColor: "color-mix(in oklab, var(--danger), transparent 55%)" } : undefined}
        >
          <p className="text-[0.65rem] font-bold uppercase tracking-[0.18em] text-muted">Time remaining</p>
          <p
            className="mt-2 font-display text-4xl font-extrabold tabular-nums"
            style={{ color: danger ? "var(--danger)" : "var(--fg)" }}
          >
            {formatClock(remaining)}
          </p>
          <p className="mt-2 text-xs text-muted">
            {danger ? "Final minute — the attempt submits automatically at 00:00." : "Automatic submission on expiry."}
          </p>
        </div>

        <div className="card animate-rise p-5">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold">Progress</span>
            <span className="text-muted">
              {answeredCount}/{ordered.length} answered
            </span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
            <div
              className="h-full rounded-full bg-[linear-gradient(90deg,var(--brand),var(--accent))] transition-[width] duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>

          <p className="mt-5 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-muted">Navigator</p>
          <div className="mt-3 grid grid-cols-6 gap-2">
            {ordered.map((question, questionIndex) => {
              const answered = (responses[String(question.id)] ?? "").trim().length > 0;
              const active = questionIndex === index;
              return (
                <button
                  type="button"
                  key={question.id}
                  onClick={() => setIndex(questionIndex)}
                  className="grid h-9 place-items-center rounded-lg text-xs font-bold transition-all"
                  style={{
                    background: active ? "var(--brand)" : answered ? "var(--brand-soft)" : "var(--surface-2)",
                    color: active ? "#fff" : answered ? "var(--brand)" : "var(--muted)",
                    border: `1px solid ${active ? "var(--brand)" : "var(--line)"}`,
                  }}
                  aria-label={`Go to question ${questionIndex + 1}`}
                >
                  {questionIndex + 1}
                </button>
              );
            })}
          </div>

          <p className="mt-4 text-xs text-muted">
            {savedAt ? `Progress autosaved at ${savedAt}` : "Answers autosave automatically as you type."}
          </p>
        </div>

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

        <div className="card animate-rise p-5">
          <p className="text-[0.65rem] font-bold uppercase tracking-[0.16em] text-muted">Unanswered</p>
          <p className="mt-2 text-sm">
            {ordered.length - answeredCount === 0
              ? "Everything is answered — you are ready to submit."
              : `${ordered.length - answeredCount} question(s) still blank. They will be marked incorrect.`}
          </p>
        </div>
      </aside>

      {showConfirm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="card animate-pop w-full max-w-md p-6">
            <h2 className="font-display text-lg font-bold">Submit this attempt?</h2>
            <p className="mt-2 text-sm text-muted">
              You answered {answeredCount} of {ordered.length} questions. Objective answers are graded immediately;
              {ordered.some((question) => question.type === "essay") ? " essay responses go to the teacher grading queue." : " your score will be released instantly."}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => setShowConfirm(false)} disabled={submitting}>
                Keep working
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void doSubmit(false)}
                disabled={submitting}
              >
                {submitting ? "Grading…" : "Confirm submission"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
