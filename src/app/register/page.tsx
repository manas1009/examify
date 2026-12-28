import { redirect } from "next/navigation";
import { AuthLayout } from "@/components/auth-layout";
import { RegisterForm } from "@/components/auth-forms";
import { dashboardPath, getCurrentUser } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create account" };

export default async function RegisterPage() {
  await ensureSeeded();
  const user = await getCurrentUser();
  if (user) redirect(dashboardPath(user.role));

  return (
    <AuthLayout
      title="Create your Examify account"
      subtitle="Register as a student to sit exams, or as a teacher to author and grade them."
      aside={
        <div>
          <span className="chip border-brand/40 bg-brand-soft text-brand">Validation built in</span>
          <h2 className="mt-4 font-display text-3xl font-bold leading-tight">
            Your progress is tracked <span className="text-gradient">attempt by attempt</span>
          </h2>
          <ul className="mt-6 space-y-3 text-sm text-muted">
            {[
              "Unique email enforcement with hashed (scrypt) passwords",
              "Attempt limits and configurable passing scores per exam",
              "Score history, category accuracy and trend analytics",
              "Automatic certificate issue when you clear the pass mark",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span className="mt-0.5 text-brand">✓</span>
                {item}
              </li>
            ))}
          </ul>
        </div>
      }
    >
      <RegisterForm />
    </AuthLayout>
  );
}
