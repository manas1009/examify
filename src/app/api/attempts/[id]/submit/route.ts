import { getCurrentUser } from "@/lib/auth";
import { submitAttempt } from "@/lib/attempts";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ ok: false, error: "Not authenticated" }, { status: 401 });

  const { id } = await params;
  const attemptId = Number(id);
  if (!Number.isFinite(attemptId)) {
    return Response.json({ ok: false, error: "Invalid attempt id" }, { status: 400 });
  }

  let body: { responses?: Record<string, string>; autoSubmitted?: boolean };
  try {
    body = (await request.json()) as { responses?: Record<string, string>; autoSubmitted?: boolean };
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }

  const result = await submitAttempt({
    attemptId,
    studentId: user.id,
    responses: body.responses ?? {},
    autoSubmitted: Boolean(body.autoSubmitted),
  });

  return Response.json(result, { status: result.ok ? 200 : 400 });
}
