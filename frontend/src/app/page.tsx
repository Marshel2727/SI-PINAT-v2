import { cookies } from "next/headers";
import { PublicLandingPage } from "@/components/PublicLandingPage";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const cookieStore = await cookies();
  const hasStudentSession =
    cookieStore.has("sipinat_session") || cookieStore.has("__Host-sipinat_session");
  const hasAdminSession =
    cookieStore.has("sipinat_admin_session") || cookieStore.has("__Host-sipinat_admin_session");

  const sessionRole: "student" | "admin" | null = hasStudentSession
    ? "student"
    : hasAdminSession
      ? "admin"
      : null;

  return <PublicLandingPage sessionRole={sessionRole} />;
}
