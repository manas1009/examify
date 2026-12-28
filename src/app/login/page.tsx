import { redirect } from "next/navigation";
import { AuthLayout } from "@/components/auth-layout";
import { LoginForm } from "@/components/auth-forms";
import { dashboardPath, getCurrentUser } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in" };

const DEMO = [
  { role: "Admin", email: "admin@examify.io", password: "Admin@123" },
  { role: "Teacher", email: "teacher@examify.io", password: "Teacher@123" },
  { role: "Student", email: "student@examify.io", password: "Student@123" },
];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  await ensureSeeded();
  const user = await getCurrentUser();
  if (user) redirect(dashboardPath(user.role));
  const { next } = await searchParams;

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to your Examify workspace to continue where you left off."
      aside={
        <div>
          <span className="chip border-brand/40 bg-brand-soft text-brand">Secure session · hashed credentials</span>
          <h2 className="mt-4 font-display text-3xl font-bold leading-tight">
            One platform for <span className="text-gradient">authoring, grading & certification</span>
          </h2>
          <ul className="mt-6 space-y-3 text-sm text-muted">
            {[
              "Timed exam delivery with automatic submission",
              "Instant objective grading + teacher essay review",
              "Chart.js analytics for every attempt",
              "Verifiable PDF certificates with unique IDs",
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
      <LoginForm next={next} />
      <div className="mt-6 rounded-xl border border-line bg-[var(--surface-2)] p-4">
        <p className="mb-2 text-[0.68rem] font-bold uppercase tracking-[0.16em] text-muted">Demo credentials</p>
        <div className="space-y-1.5">
          {DEMO.map((account) => (
            <p key={account.email} className="font-mono text-xs text-muted">
              <span className="font-semibold text-fg">{account.role}</span> · {account.email} · {account.password}
            </p>
          ))}
        </div>
      </div>
    </AuthLayout>
  );
}
