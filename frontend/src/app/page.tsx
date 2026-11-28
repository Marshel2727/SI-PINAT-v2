import { cookies } from "next/headers";
import { PublicLandingPage } from "@/components/PublicLandingPage";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const cookieStore = await cookies();
  const hasSessionCookie =
    cookieStore.has("sipinat_session") || cookieStore.has("__Host-sipinat_session");

  return <PublicLandingPage isAuthenticated={hasSessionCookie} />;
}
