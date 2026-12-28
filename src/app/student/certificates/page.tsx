import Link from "next/link";
import { EmptyState, PageHeader, SectionCard, StatCard, formatDate } from "@/components/ui";
import { getCertificateList } from "@/lib/data";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "My certificates" };

export default async function StudentCertificatesPage() {
  const user = await requireRole(["student"], "/student/certificates");
  const rows = await getCertificateList(user.id);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Achievements"
        title="My certificates"
        subtitle="Every certificate carries a unique Examify ID that can be verified by anyone."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Certificates earned" value={rows.length} hint="passing attempts only" icon="🎓" />
        <StatCard
          label="Best score"
          value={`${rows.length > 0 ? Math.max(...rows.map((row) => row.certificate.percentage)) : 0}%`}
          hint="across certified attempts"
          icon="🏆"
          tone="success"
        />
        <StatCard
          label="Latest issue"
          value={rows.length > 0 ? formatDate(rows[0].certificate.issuedAt) : "—"}
          hint="most recent credential"
          icon="📅"
          tone="accent"
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon="🎓"
          title="No certificates yet"
          description="Clear the pass mark of any published exam and your certificate will be generated instantly with a unique verifiable ID."
          ctaHref="/student/exams"
          ctaLabel="Take an exam"
        />
      ) : (
        <SectionCard title="Issued credentials" subtitle="Download the PDF or verify the ID">
          <div className="grid gap-4 md:grid-cols-2">
            {rows.map((row) => (
              <article
                key={row.certificate.id}
                className="hover-lift relative overflow-hidden rounded-2xl border p-5"
                style={{
                  borderColor: "color-mix(in oklab, var(--brand), transparent 55%)",
                  background:
                    "linear-gradient(135deg, color-mix(in oklab, var(--brand), transparent 92%), color-mix(in oklab, var(--accent), transparent 94%))",
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[0.62rem] font-bold uppercase tracking-[0.2em] text-muted">Certificate of achievement</p>
                    <h3 className="mt-1.5 font-display text-lg font-bold leading-snug">{row.examTitle}</h3>
                    <p className="mt-1 text-xs text-muted">{row.categoryName ?? "General"}</p>
                  </div>
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[linear-gradient(135deg,var(--brand),var(--accent))] text-lg font-bold text-white">
                    🎓
                  </span>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
                  {[
                    ["Certificate ID", row.certificate.certificateId],
                    ["Score", `${row.certificate.percentage}%`],
                    ["Issued", formatDate(row.certificate.issuedAt)],
                    ["Marks", `${row.certificate.score}/${row.certificate.maxScore}`],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-lg border border-line bg-[var(--surface)] px-2.5 py-2">
                      <dt className="text-[0.6rem] uppercase tracking-wider text-muted">{label}</dt>
                      <dd className="mt-0.5 font-mono font-semibold">{value}</dd>
                    </div>
                  ))}
                </dl>

                <div className="mt-4 flex items-center gap-2">
                  <a href={`/api/certificates/${row.certificate.certificateId}`} className="btn btn-primary flex-1">
                    Download PDF
                  </a>
                  <Link href={`/student/results/${row.certificate.attemptId}`} className="btn btn-ghost">
                    Review
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </SectionCard>
      )}
    </div>
  );
}
