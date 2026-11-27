"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AdminShell } from "@/components/AdminShell";
import { adminFetch } from "@/lib/adminApi";
import type { AdminProfile } from "@/lib/adminTypes";

export default function AdminPanelLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;
    adminFetch<{ admin: AdminProfile }>("/me")
      .then((data) => {
        if (!cancelled) {
          setAdmin(data.admin);
          setChecking(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          router.replace("/admin/login");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  if (checking || !admin) {
    return (
      <main className="admin-login-shell">
        <div className="admin-card" style={{ padding: "18px 24px", textAlign: "center" }}>
          <strong style={{ color: "var(--navy)" }}>Memuat sesi admin…</strong>
        </div>
      </main>
    );
  }

  return (
    <AdminShell admin={admin} onAdminChange={setAdmin}>
      {children}
    </AdminShell>
  );
}
