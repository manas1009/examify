import { eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, certificates, exams, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { buildCertificatePdf } from "@/lib/certificate";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ certificateId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ ok: false, error: "Not authenticated" }, { status: 401 });

  const { certificateId } = await params;
  const [row] = await db
    .select({
      certificate: certificates,
      studentName: users.name,
      studentEmail: users.email,
      examTitle: exams.title,
      duration: exams.durationMinutes,
      categoryName: categories.name,
    })
    .from(certificates)
    .innerJoin(users, eq(certificates.studentId, users.id))
    .innerJoin(exams, eq(certificates.examId, exams.id))
    .leftJoin(categories, eq(exams.categoryId, categories.id))
    .where(eq(certificates.certificateId, certificateId))
    .limit(1);

  if (!row) return Response.json({ ok: false, error: "Certificate not found" }, { status: 404 });

  const canDownload =
    user.role === "admin" || user.role === "teacher" || row.certificate.studentId === user.id;
  if (!canDownload) {
    return Response.json({ ok: false, error: "You do not have access to this certificate." }, { status: 403 });
  }

  const pdf = await buildCertificatePdf({
    certificateId: row.certificate.certificateId,
    studentName: row.studentName,
    studentEmail: row.studentEmail,
    examTitle: row.examTitle,
    categoryName: row.categoryName,
    score: row.certificate.score,
    maxScore: row.certificate.maxScore,
    percentage: row.certificate.percentage,
    issuedAt: row.certificate.issuedAt,
    durationMinutes: row.duration,
  });

  const fileName = `examify-certificate-${certificateId}.pdf`;
  return new Response(pdf as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}
