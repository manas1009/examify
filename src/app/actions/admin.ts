"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, type UserRole } from "@/db/schema";
import { hashPassword, requireRole, validateEmail, validatePassword } from "@/lib/auth";
import type { ActionState } from "@/app/actions/teacher";

export async function createUserAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole(["admin"], "/admin/users");
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const role = String(formData.get("role") ?? "student") as UserRole;
  const rollNumber = String(formData.get("rollNumber") ?? "").trim();

  if (name.length < 3) return { error: "Name must be at least 3 characters." };
  if (!validateEmail(email)) return { error: "Please enter a valid email address." };
  if (!["admin", "teacher", "student"].includes(role)) return { error: "Invalid role." };
  const passwordIssue = validatePassword(password);
  if (passwordIssue) return { error: passwordIssue };

  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing) return { error: "A user with this email already exists." };

  await db.insert(users).values({
    name,
    email,
    passwordHash: hashPassword(password),
    role,
    rollNumber: rollNumber || null,
  });

  revalidatePath("/admin/users");
  revalidatePath("/admin");
  return { success: `${name} was created as ${role}.` };
}

export async function updateUserAction(formData: FormData): Promise<void> {
  await requireRole(["admin"], "/admin/users");
  const userId = Number(formData.get("userId"));
  const intent = String(formData.get("intent") ?? "");
  if (!Number.isFinite(userId)) return;

  if (intent === "toggle-active") {
    const [target] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!target) return;
    await db.update(users).set({ isActive: !target.isActive }).where(eq(users.id, userId));
  } else if (intent === "set-role") {
    const role = String(formData.get("role") ?? "") as UserRole;
    if (!["admin", "teacher", "student"].includes(role)) return;
    await db.update(users).set({ role }).where(eq(users.id, userId));
  } else if (intent === "reset-password") {
    const password = String(formData.get("password") ?? "");
    const passwordIssue = validatePassword(password);
    if (passwordIssue) return;
    await db.update(users).set({ passwordHash: hashPassword(password) }).where(eq(users.id, userId));
  }

  revalidatePath("/admin/users");
  revalidatePath("/admin");
}

export async function deleteUserAction(formData: FormData): Promise<void> {
  const current = await requireRole(["admin"], "/admin/users");
  const userId = Number(formData.get("userId"));
  if (!Number.isFinite(userId)) return;
  if (userId === current.id) return;
  await db.delete(users).where(eq(users.id, userId));
  revalidatePath("/admin/users");
  revalidatePath("/admin");
}
