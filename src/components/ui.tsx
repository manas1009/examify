import Link from "next/link";
import type { ReactNode } from "react";
import type { Difficulty, ExamStatus, QuestionType } from "@/db/schema";
import { questionTypeLabel } from "@/lib/grading";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="relative grid h-9 w-9 place-items-center rounded-xl bg-[linear-gradient(135deg,var(--brand),var(--accent))] text-[15px] font-bold text-white shadow-[var(--glow)]">
        E
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block font-display text-[1.05rem] font-bold">Examify</span>
          <span className="block text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-muted">
            Smarter Exams
          </span>
        </span>
      )}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
  eyebrow,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="animate-rise flex flex-wrap items-end justify-between gap-4 pb-1">
      <div>
        {eyebrow && (
          <p className="mb-1.5 text-[0.68rem] font-bold uppercase tracking-[0.2em] text-brand">{eyebrow}</p>
        )}
        <h1 className="font-display text-2xl font-bold sm:text-[1.75rem]">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function SectionCard({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card animate-rise p-5 ${className}`}>
      {(title || action) && (
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            {title && <h2 className="font-display text-base font-semibold">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "brand",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: string;
  tone?: "brand" | "success" | "warn" | "danger" | "accent";
}) {
  const toneVar = `var(--${tone === "accent" ? "accent" : tone === "brand" ? "brand" : tone})`;
  return (
    <div className="card hover-lift animate-rise relative overflow-hidden p-5">
      <div
        className="absolute -right-6 -top-8 h-24 w-24 rounded-full opacity-25 blur-2xl"
        style={{ background: toneVar }}
      />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-[0.68rem] font-bold uppercase tracking-[0.16em] text-muted">{label}</p>
          <p className="mt-2 font-display text-3xl font-bold leading-none">{value}</p>
          {hint && <p className="mt-2 text-xs text-muted">{hint}</p>}
        </div>
        {icon && (
          <span
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg"
            style={{ background: `color-mix(in oklab, ${toneVar}, transparent 84%)` }}
            aria-hidden
          >
            {icon}
          </span>
        )}
      </div>
    </div>
  );
}

export function Progress({ value, tone = "brand" }: { value: number; tone?: "brand" | "success" | "warn" | "danger" }) {
  const clamped = Math.max(0, Math.min(100, value));
  const toneVar = `var(--${tone})`;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
      <div
        className="h-full rounded-full transition-[width] duration-700 ease-out"
        style={{ width: `${clamped}%`, backgroundImage: `linear-gradient(90deg, ${toneVar}, color-mix(in oklab, ${toneVar}, white 35%))` }}
      />
    </div>
  );
}

const statusTone: Record<string, string> = {
  published: "var(--success)",
  draft: "var(--warn)",
  closed: "var(--danger)",
  graded: "var(--success)",
  submitted: "var(--accent)",
  in_progress: "var(--warn)",
  passed: "var(--success)",
  failed: "var(--danger)",
  pending: "var(--warn)",
};

export function Badge({ label, tone }: { label: string; tone?: string }) {
  const color = tone ? (statusTone[tone] ?? "var(--brand)") : "var(--brand)";
  return (
    <span
      className="chip"
      style={{
        color,
        borderColor: `color-mix(in oklab, ${color}, transparent 62%)`,
        background: `color-mix(in oklab, ${color}, transparent 88%)`,
      }}
    >
      {label}
    </span>
  );
}

export function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  return <Badge label={difficulty.toUpperCase()} tone={difficulty === "easy" ? "passed" : difficulty === "medium" ? "pending" : "failed"} />;
}

export function TypeBadge({ type }: { type: QuestionType }) {
  return <Badge label={questionTypeLabel(type)} tone="published" />;
}

export function ExamStatusBadge({ status }: { status: ExamStatus }) {
  return <Badge label={status} tone={status} />;
}

export function EmptyState({
  title,
  description,
  ctaHref,
  ctaLabel,
  icon = "📭",
}: {
  title: string;
  description: string;
  ctaHref?: string;
  ctaLabel?: string;
  icon?: string;
}) {
  return (
    <div className="card animate-rise flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[var(--surface-2)] text-2xl" aria-hidden>
        {icon}
      </span>
      <h3 className="font-display text-base font-semibold">{title}</h3>
      <p className="max-w-md text-sm text-muted">{description}</p>
      {ctaHref && ctaLabel && (
        <Link href={ctaHref} className="btn btn-primary mt-2">
          {ctaLabel}
        </Link>
      )}
    </div>
  );
}

export function DataTable({ headers, children }: { headers: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-[var(--surface-2)]">
          <tr>
            {headers.map((header) => (
              <th
                key={header}
                className="whitespace-nowrap px-4 py-3 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--line)]">{children}</tbody>
      </table>
    </div>
  );
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const initials = name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full font-display text-xs font-bold text-white"
      style={{
        width: size,
        height: size,
        backgroundImage: "linear-gradient(135deg, var(--brand), var(--accent))",
      }}
    >
      {initials}
    </span>
  );
}

export function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}
