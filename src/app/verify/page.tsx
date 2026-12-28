import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { certificates, exams, users } from "@/db/schema";
import { Logo, PageHeader, SectionCard, StatCard, formatDate } from "@/components/ui";
import { ensureSeeded } from "@/lib/seed";

export const dynamic = "force-dynamic";
export const metadata = { title: "Verify a certificate" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  await ensureSeeded();
  const { id } = await searchParams;
  const trimmed = (id ?? "").trim().toUpperCase();

  const record = trimmed
    ? (
        await db
          .select({
            certificate: certificates,
            studentName: users.name,
            examTitle: exams.title,
            passingScore: exams.passingScore,
          })
          .from(certificates)
          .innerJoin(users, eq(certificates.studentId, users.id))
          .innerJoin(exams, eq(certificates.examId, exams.id))
          .where(eq(certificates.certificateId, trimmed))
          .limit(1)
      )[0]
    : undefined;

  return (
    <div className="relative min-h-screen">
      <div className="aurora" aria-hidden />
      <header className="relative z-10 mx-auto flex max-w-4xl items-center justify-between px-5 py-5">
        <Link href="/">
          <Logo />
        </Link>
        <Link href="/login" className="btn btn-ghost">Sign in</Link>
      </header>

      <main className="relative z-10 mx-auto max-w-4xl space-y-6 px-5 pb-16">
        <PageHeader
          eyebrow="Public verification"
          title="Verify a certificate"
          subtitle="Enter an Examify certificate ID to confirm that a credential was genuinely issued by this platform."
        />

        <SectionCard title="Certificate lookup" subtitle="Format: EXM-YYYY-XXXXXXXX">
          <form method="get" className="flex flex-wrap items-end gap-3">
            <div className="min-w-[16rem] flex-1">
              <label className="label" htmlFor="cert-id">Certificate ID</label>
              <input
                id="cert-id"
                name="id"
                className="field font-mono"
                placeholder="EXM-2026-A1B2C3D4"
                defaultValue={trimmed}
              />
            </div>
            <button type="submit" className="btn btn-primary">Verify</button>
          </form>
        </SectionCard>

        {trimmed && (
          record ? (
            <SectionCard title="Credential found" subtitle="Details held in the examination record">
              <div className="grid gap-4 sm:grid-cols-3">
                <StatCard label="Holder" value={record.studentName} icon="👤" />
                <StatCard label="Score" value={`${record.certificate.percentage}%`} hint={`${record.certificate.score}/${record.certificate.maxScore} marks`} icon="🎯" tone="success" />
                <StatCard label="Issued" value={formatDate(record.certificate.issuedAt)} icon="📅" tone="accent" />
              </div>
              <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                {[
                  ["Certificate ID", record.certificate.certificateId],
                  ["Examination", record.examTitle],
                  ["Pass mark", `${record.passingScore}%`],
                  ["Status", "Verified · authentic"],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-line bg-[var(--surface-2)] px-4 py-3">
                    <dt className="text-[0.62rem] font-bold uppercase tracking-wider text-muted">{label}</dt>
                    <dd className="mt-1 font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>
            </SectionCard>
          ) : (
            <p
              className="animate-pop rounded-xl border px-4 py-3 text-sm"
              style={{
                color: "var(--danger)",
                borderColor: "color-mix(in oklab, var(--danger), transparent 60%)",
                background: "color-mix(in oklab, var(--danger), transparent 90%)",
              }}
            >
              No certificate matches “{trimmed}”. Please double-check the ID and try again.
            </p>
          )
        )}
      </main>
    </div>
  );
}
