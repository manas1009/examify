"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signInAction, signUpAction, type AuthState } from "@/app/actions/auth";

function Alert({ state }: { state: AuthState }) {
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
      role="status"
    >
      {state.error ?? state.success}
    </p>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(signInAction, null);

  return (
    <form action={formAction} className="space-y-4">
      <Alert state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <div>
        <label className="label" htmlFor="email">Email address</label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@examify.io"
          className="field"
        />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          placeholder="••••••••"
          className="field"
        />
      </div>
      <button type="submit" className="btn btn-primary w-full !py-2.5" disabled={pending}>
        {pending ? "Signing in…" : "Sign in to Examify"}
      </button>
      <p className="text-center text-sm text-muted">
        New to Examify?{" "}
        <Link href="/register" className="font-semibold text-brand hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm() {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(signUpAction, null);

  return (
    <form action={formAction} className="space-y-4">
      <Alert state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="name">Full name</label>
          <input id="name" name="name" type="text" required placeholder="Aarav Mehta" className="field" />
        </div>
        <div>
          <label className="label" htmlFor="rollNumber">Roll / staff number</label>
          <input id="rollNumber" name="rollNumber" type="text" placeholder="STU-2026-014" className="field" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="reg-email">Email address</label>
        <input id="reg-email" name="email" type="email" required placeholder="you@examify.io" className="field" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="reg-password">Password</label>
          <input
            id="reg-password"
            name="password"
            type="password"
            required
            minLength={6}
            placeholder="At least 6 chars, 1 letter, 1 number"
            className="field"
          />
        </div>
        <div>
          <label className="label" htmlFor="confirmPassword">Confirm password</label>
          <input id="confirmPassword" name="confirmPassword" type="password" required className="field" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="role">Register as</label>
        <select id="role" name="role" className="field" defaultValue="student">
          <option value="student">Student — sit exams and track progress</option>
          <option value="teacher">Teacher — author questions and grade essays</option>
        </select>
        <p className="mt-1.5 text-xs text-muted">
          Administrator accounts are provisioned by an existing admin from the Users workspace.
        </p>
      </div>
      <button type="submit" className="btn btn-primary w-full !py-2.5" disabled={pending}>
        {pending ? "Creating account…" : "Create my account"}
      </button>
      <p className="text-center text-sm text-muted">
        Already registered?{" "}
        <Link href="/login" className="font-semibold text-brand hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
