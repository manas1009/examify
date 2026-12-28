"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, type UserRole } from "@/db/schema";
import {
  dashboardPath,
  endSession,
  hashPassword,
  normaliseEmail,
  startSession,
  validateEmail,
  validatePassword,
  verifyPassword,
} from "@/lib/auth";

export type AuthState = { error?: string; success?: string } | null;

export async function signInAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "");

  if (!email || !password) return { error: "Email and password are both required." };
  if (!validateEmail(email)) return { error: "Please enter a valid email address." };

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, normaliseEmail(email)))
    .limit(1);

  if (!user || !verifyPassword(password, user.passwordHash)) {
    return { error: "Invalid email or password. Please try again." };
  }
  if (!user.isActive) {
    return { error: "This account has been deactivated. Contact your administrator." };
  }

  await startSession(user);
  const target = next && next.startsWith("/") ? next : dashboardPath(user.role);
  redirect(target);
}

export async function signUpAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const name = String(formData.get("name") ?? "").trim();
  const email = normaliseEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");
  const roleInput = String(formData.get("role") ?? "student");
  const rollNumber = String(formData.get("rollNumber") ?? "").trim();

  if (name.length < 3) return { error: "Please enter your full name (at least 3 characters)." };
  if (!validateEmail(email)) return { error: "Please enter a valid email address." };
  if (roleInput !== "student" && roleInput !== "teacher") {
    return { error: "Invalid role selection." };
  }
  const passwordIssue = validatePassword(password);
  if (passwordIssue) return { error: passwordIssue };
  if (password !== confirm) return { error: "Passwords do not match." };

  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing) return { error: "An account with this email already exists. Try signing in instead." };

  const role = roleInput as UserRole;
  const [created] = await db
    .insert(users)
    .values({
      name,
      email,
      passwordHash: hashPassword(password),
      role,
      rollNumber: rollNumber || null,
    })
    .returning();

  await startSession(created);
  redirect(dashboardPath(role));
}

export async function signOutAction(): Promise<void> {
  await endSession();
  redirect("/login");
}
