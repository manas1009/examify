import { redirect } from "next/navigation";
import { dashboardPath, requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DashboardRedirect() {
  const user = await requireUser("/dashboard");
  redirect(dashboardPath(user.role));
}
