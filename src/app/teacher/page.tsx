import Link from "next/link";
import { ComparisonBars, StatusDoughnut } from "@/components/charts";
import {
  Badge,
  DataTable,
  PageHeader,
  Progress,
  SectionCard,
  StatCard,
  formatDateTime,
} from "@/components/ui";
import { getExamPerformance, getGradingQueue, getTeacherExamRows } from "@/lib/data";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Teacher overview" };

export default async function TeacherOverview() {
  const user = await requireRole(["teacher", "admin"], "/teacher");
  const [examRows, performance, queue] = await Promise.all([
    getTeacherExamRows(user.role === "teacher" ? user.id : undefined),
    getExamPerformance(),
    getGradingQueue(user.role === "teacher" ? user.id : undefined),
  ]);

  const totalAttempts = examRows.reduce((sum, row) => sum + row.attemptCount, 0);
  const totalQuestions = examRows.reduce((sum, row) => sum + row.questionCount, 0);
  const published = examRows.filter((row) => row.exam.status === "published").length;

  const gradedPerformance = performance.filter((row) => row.attemptsTotal > 0);
  const passedTotal = gradedPerformance.reduce((sum, row) => sum + row.passed, 0);
  const failedTotal = gradedPerformance.reduce((sum, row) => sum + row.attemptsTotal - row.passed, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Teacher workspace"
        title={`Welcome, ${user.name.split(" ")[0]}`}
        subtitle="Author questions, compose and schedule exams, then grade essay responses with feedback."
        actions={
          <>
            <Link href="/teacher/questions" className="btn btn-primary">New question</Link>
            <Link href="/teacher/exams" className="btn btn-ghost">New exam</Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="My exams" value={examRows.length} hint={`${published} published`} icon="🗂️" />
        <StatCard label="Questions attached" value={totalQuestions} hint="across my exams" icon="🧠" tone="accent" />
        <StatCard label="Attempts recorded" value={totalAttempts} hint="objective + essay grading" icon="📝" tone="success" />
        <StatCard
          label="Essays to grade"
          value={queue.length}
          hint="awaiting manual review"
          icon="✍️"
          tone="warn"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <SectionCard title="Average score by exam" subtitle="Graded attempts vs. configured pass mark" className="xl:col-span-2">
          <ComparisonBars
            labels={performance.map((row) => (row.title.length > 18 ? `${row.title.slice(0, 17)}…` : row.title))}
            series={[
              { label: "Average %", data: performance.map((row) => row.avgPercentage), color: "#7c6cff" },
              { label: "Pass mark %", data: performance.map((row) => row.passingScore), color: "#35d8e6" },
            ]}
            max={100}
          />
        </SectionCard>
        <SectionCard title="Outcome split" subtitle="Across all graded attempts">
          {gradedPerformance.length > 0 ? (
            <StatusDoughnut passed={passedTotal} failed={failedTotal} pending={queue.length} />
          ) : (
            <p className="py-16 text-center text-sm text-muted">No graded attempts yet.</p>
          )}
        </SectionCard>
      </div>

      <SectionCard
        title="My exams"
        subtitle="Publishing state, composition and participation"
        action={<Link href="/teacher/exams" className="btn btn-ghost !py-1.5 !text-xs">Manage all</Link>}
      >
        {examRows.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">
            You have not created any exams yet.{" "}
            <Link href="/teacher/exams" className="font-semibold text-brand hover:underline">
              Create your first exam
            </Link>
            .
          </p>
        ) : (
          <DataTable headers={["Exam", "Status", "Questions", "Points", "Attempts", ""]}>
            {examRows.map((row) => (
              <tr key={row.exam.id} className="transition hover:bg-[var(--surface-2)]">
                <td className="px-4 py-3">
                  <p className="font-medium">{row.exam.title}</p>
                  <p className="text-xs text-muted">{row.categoryName ?? "General"}</p>
                </td>
                <td className="px-4 py-3">
                  <Badge label={row.exam.status} tone={row.exam.status} />
                </td>
                <td className="px-4 py-3">{row.questionCount}</td>
                <td className="px-4 py-3">{row.totalPoints}</td>
                <td className="px-4 py-3">{row.attemptCount}</td>
                <td className="px-4 py-3 text-right">
                  <Link href={`/teacher/exams/${row.exam.id}`} className="btn btn-ghost !px-3 !py-1.5 !text-xs">
                    Edit
                  </Link>
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </SectionCard>

      <SectionCard title="Latest submissions" subtitle="Most recent graded attempts on the platform">
        <LatestActivity />
      </SectionCard>
    </div>
  );
}

async function LatestActivity() {
  const { getRecentActivity } = await import("@/lib/data");
  const activity = await getRecentActivity(8);
  if (activity.length === 0) {
    return <p className="py-8 text-center text-sm text-muted">No submissions recorded yet.</p>;
  }
  return (
    <DataTable headers={["Student", "Exam", "Result", "Score", "When"]}>
      {activity.map((item) => (
        <tr key={item.id} className="transition hover:bg-[var(--surface-2)]">
          <td className="px-4 py-3 font-medium">{item.studentName}</td>
          <td className="px-4 py-3 text-muted">{item.examTitle}</td>
          <td className="px-4 py-3">
            <Badge label={item.passed ? "Passed" : "Failed"} tone={item.passed ? "passed" : "failed"} />
          </td>
          <td className="px-4 py-3">
            <span className="font-semibold">{item.percentage}%</span>
            <div className="mt-1 w-24">
              <Progress value={item.percentage} tone={item.passed ? "success" : "danger"} />
            </div>
          </td>
          <td className="px-4 py-3 text-xs text-muted">{formatDateTime(item.submittedAt ?? item.startedAt)}</td>
        </tr>
      ))}
    </DataTable>
  );
}
