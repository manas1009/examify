"use client";

import { useActionState } from "react";
import { createUserAction } from "@/app/actions/admin";
import { createCategoryAction } from "@/app/actions/teacher";
import type { ActionState } from "@/app/actions/teacher";

function Alert({ state }: { state: ActionState }) {
  if (!state?.error && !state?.success) return null;
  const tone = state.error ? "var(--danger)" : "var(--success)";
  return (
    <p
      className="animate-pop rounded-xl border px-3.5 py-2.5 text-sm"
      style={{
        color: tone,
        borderColor: `color-mix(in oklab, ${tone}, transparent 60%)`,
        background: `color-mix(in oklab, ${tone}, transparent 90%)`,
      }}
    >
      {state.error ?? state.success}
    </p>
  );
}

export function CreateUserForm() {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(createUserAction, null);
  return (
    <form action={formAction} className="space-y-3.5">
      <Alert state={state} />
      <div className="grid gap-3.5 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="u-name">Full name</label>
          <input id="u-name" name="name" className="field" required placeholder="Jordan Blake" />
        </div>
        <div>
          <label className="label" htmlFor="u-roll">Roll / staff number</label>
          <input id="u-roll" name="rollNumber" className="field" placeholder="STU-2026-021" />
        </div>
        <div>
          <label className="label" htmlFor="u-email">Email</label>
          <input id="u-email" name="email" type="email" className="field" required placeholder="jordan@examify.io" />
        </div>
        <div>
          <label className="label" htmlFor="u-password">Temporary password</label>
          <input id="u-password" name="password" className="field" required placeholder="Min 6 chars, 1 letter, 1 number" />
        </div>
        <div>
          <label className="label" htmlFor="u-role">Role</label>
          <select id="u-role" name="role" className="field" defaultValue="student">
            <option value="student">Student</option>
            <option value="teacher">Teacher</option>
            <option value="admin">Administrator</option>
          </select>
        </div>
      </div>
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? "Creating…" : "Create user"}
      </button>
    </form>
  );
}

export function CreateCategoryForm() {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(createCategoryAction, null);
  return (
    <form action={formAction} className="space-y-3.5">
      <Alert state={state} />
      <div className="grid gap-3.5 sm:grid-cols-[1.4fr_2fr_auto_auto]">
        <div>
          <label className="label" htmlFor="c-name">Category name</label>
          <input id="c-name" name="name" className="field" required placeholder="Cloud & DevOps" />
        </div>
        <div>
          <label className="label" htmlFor="c-description">Description</label>
          <input id="c-description" name="description" className="field" placeholder="What this subject area covers" />
        </div>
        <div>
          <label className="label" htmlFor="c-color">Accent</label>
          <input id="c-color" name="color" type="color" defaultValue="#7c6cff" className="field !p-1 !h-[38px] !w-16" />
        </div>
        <div className="flex items-end">
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Saving…" : "Add"}
          </button>
        </div>
      </div>
    </form>
  );
}
