import Link from "next/link";
import { ComparisonBars, StatusDoughnut, TrendLine } from "@/components/charts";
import {
  Badge,
  DataTable,
  PageHeader,
  Progress,
  SectionCard,
  StatCard,
  formatDateTime,
} from "@/components/ui";
import { getDifficultyBreakdown, getExamPerformance, getPlatformStats, getRecentActivity } from "@/lib/data";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin overview" };

export default async function AdminOverview() {
  await requireRole(["admin"], "/admin");
  const [stats, performance, difficulty, activity] = await Promise.all([
    getPlatformStats(),
    getExamPerformance(),
    getDifficultyBreakdown(),
    getRecentActivity(10),
  ]);

  const passRate =
    stats.attempts.submitted > 0 ? Math.round((stats.attempts.passed / stats.attempts.submitted) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Platform overview"
        subtitle="Live statistics across users, content, examinations and certification."
        actions={
          <>
            <Link href="/admin/users" className="btn btn-ghost">Manage users</Link>
            <Link href="/admin/exams" className="btn btn-primary">Manage exams</Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Registered users"
          value={stats.users.total}
          hint={`${stats.users.students} students · ${stats.users.teachers} teachers · ${stats.users.admins} admins`}
          icon="👥"
        />
        <StatCard
          label="Question bank"
          value={stats.questions.total}
          hint={`${stats.questions.mcq} MCQ · ${stats.questions.essay} essay`}
          icon="🧠"
          tone="accent"
        />
        <StatCard
          label="Exams"
          value={stats.exams.total}
          hint={`${stats.exams.published} published · ${stats.exams.draft} draft`}
          icon="🗂️"
          tone="success"
        />
        <StatCard
          label="Certificates issued"
          value={stats.certificates}
          hint={`${passRate}% pass rate`}
          icon="🎓"
          tone="warn"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <SectionCard title="Average score per exam" subtitle="Graded attempts against the pass mark" className="xl:col-span-2">
          <ComparisonBars
            labels={performance.map((row) => (row.title.length > 18 ? `${row.title.slice(0, 17)}…` : row.title))}
            series={[
              { label: "Average %", data: performance.map((row) => row.avgPercentage), color: "#7c6cff" },
              { label: "Pass mark %", data: performance.map((row) => row.passingScore), color: "#35d8e6" },
              { label: "Pass rate %", data: performance.map((row) => row.passRate), color: "#34d399" },
            ]}
            max={100}
          />
        </SectionCard>
        <SectionCard title="Attempt outcomes" subtitle="Pass / fail across graded attempts">
          <StatusDoughnut passed={stats.attempts.passed} failed={stats.attempts.submitted - stats.attempts.passed} pending={0} />
        </SectionCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <SectionCard title="Question mix by difficulty" subtitle="Balance of the shared bank" className="xl:col-span-2">
          <div className="space-y-4">
            {difficulty.map((row) => {
              const share = stats.questions.total > 0 ? (row.total / stats.questions.total) * 100 : 0;
              return (
                <div key={row.difficulty}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="capitalize">{row.difficulty}</span>
                    <span className="text-muted">
                      {row.total} questions · {Math.round(share)}%
                    </span>
                  </div>
                  <div className="mt-1.5">
                    <Progress value={share} tone={row.difficulty === "easy" ? "success" : row.difficulty === "medium" ? "warn" : "danger"} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["MCQ", stats.questions.mcq],
              ["True/False", stats.questions.truefalse],
              ["Fill in blank", stats.questions.fillBlank],
              ["Essay", stats.questions.essay],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-xl border border-line bg-[var(--surface-2)] px-3 py-2.5 text-center">
                <p className="font-display text-xl font-bold">{value}</p>
                <p className="text-[0.62rem] uppercase tracking-wider text-muted">{label}</p>
              </div>
            ))}
          </div>
        </SectionCard>
        <SectionCard title="Platform pulse" subtitle="Key operating metrics">
          <TrendLine
            labels={performance.map((row) => (row.title.length > 14 ? `${row.title.slice(0, 13)}…` : row.title))}
            values={performance.map((row) => row.attemptsTotal)}
            label="Attempts"
            max={Math.max(5, ...performance.map((row) => row.attemptsTotal))}
          />
          <dl className="mt-4 grid grid-cols-2 gap-3">
            {[
              ["Total attempts", stats.attempts.total],
              ["Average score", `${stats.attempts.avgScore}%`],
              ["Categories", stats.categories],
              ["Closed exams", stats.exams.closed],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-lg border border-line bg-[var(--surface-2)] px-3 py-2">
                <dt className="text-[0.62rem] uppercase tracking-wider text-muted">{label}</dt>
                <dd className="mt-0.5 font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </SectionCard>
      </div>

      <SectionCard title="Recent examination activity" subtitle="Latest submissions across the platform">
        {activity.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">No submissions yet.</p>
        ) : (
          <DataTable headers={["Student", "Exam", "Score", "Result", "When"]}>
            {activity.map((item) => (
              <tr key={item.id} className="transition hover:bg-[var(--surface-2)]">
                <td className="px-4 py-3 font-medium">{item.studentName}</td>
                <td className="px-4 py-3 text-muted">{item.examTitle}</td>
                <td className="px-4 py-3">
                  <span className="font-semibold">{item.percentage}%</span>
                  <div className="mt-1 w-24">
                    <Progress value={item.percentage} tone={item.passed ? "success" : "danger"} />
                  </div>
                </td>
                <td className="px-4 py-3">
                  <Badge label={item.passed ? "Passed" : "Failed"} tone={item.passed ? "passed" : "failed"} />
                </td>
                <td className="px-4 py-3 text-xs text-muted">{formatDateTime(item.submittedAt ?? item.startedAt)}</td>
              </tr>
            ))}
          </DataTable>
        )}
      </SectionCard>
    </div>
  );
}
