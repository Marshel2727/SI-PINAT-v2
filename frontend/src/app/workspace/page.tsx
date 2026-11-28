import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { WorkspaceApp } from "@/components/WorkspaceApp";
import type { StudentDashboardPayload } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Workspace Mahasiswa — SI-PINAT TEKOM UNM",
};

export default async function WorkspacePage() {
  const cookieStore = await cookies();
  const hasSessionCookie =
    cookieStore.has("sipinat_session") || cookieStore.has("__Host-sipinat_session");
  if (!hasSessionCookie) {
    redirect("/login");
  }

  const backendUrl = (process.env.BACKEND_INTERNAL_URL || "http://127.0.0.1:8000").replace(
    /\/+$/,
    ""
  );
  const cookieHeader = cookieStore.toString();

  let initialData: StudentDashboardPayload | null = null;
  try {
    const res = await fetch(`${backendUrl}/api/me`, {
      headers: { cookie: cookieHeader },
      cache: "no-store",
    });
    if (res.ok) {
      const json = (await res.json()) as { ok?: boolean; data?: StudentDashboardPayload };
      if (json.ok && json.data) {
        initialData = json.data;
      }
    }
  } catch {
    initialData = null;
  }

  if (!initialData) {
    redirect("/login");
  }

  return <WorkspaceApp initialData={initialData} />;
}
