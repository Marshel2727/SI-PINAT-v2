"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { ChevronsRight, Download, RefreshCw, Users } from "lucide-react";
import {
  adminFetch,
  AdminApiError,
  buildAdminExportUrl,
  formatAdminDate,
  preferenceStatusLabel,
  workflowStatusBadgeClass,
  workflowStatusLabel,
} from "@/lib/adminApi";
import type { AdminDashboardPayload } from "@/lib/adminTypes";
import { CountUpNumber } from "@/lib/useCountUp";
import { AdminDashboardSkeleton } from "@/components/AdminSkeleton";

export default function AdminDashboardPage() {
  const tableHeadingId = useId();
  const [data, setData] = useState<AdminDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function loadDashboard() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await adminFetch<AdminDashboardPayload>("/dashboard");
      setData(res);
    } catch (err) {
      setErrorMsg(
        err instanceof AdminApiError ? err.message : "Gagal memuat ringkasan dashboard."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDashboard();
  }, []);

  if (loading && !data) {
    return <AdminDashboardSkeleton />;
  }

  if (errorMsg && !data) {
    return (
      <div className="notice notice-danger" role="alert">
        {errorMsg}
      </div>
    );
  }

  if (!data) return null;

  const { summary, topDistribution, preferenceStats, recentAssessments } = data;
  const completedPct =
    summary.totalStudents > 0
      ? Math.round((summary.completedCount / summary.totalStudents) * 100)
      : 0;
  const prefTotal =
    preferenceStats.sangatSesuai +
    preferenceStats.evaluasiMinat +
    preferenceStats.tanpaPreferensi;
  const maxTrackCount = Math.max(0, ...topDistribution.map((track) => track.count));

  return (
    <>
      <div className="admin-page-head">
        <div>
          <span className="admin-eyebrow">Panel Administrator</span>
          <h1 className="admin-page-title">Ringkasan Asesmen</h1>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => void loadDashboard()}
            disabled={loading}
          >
            <RefreshCw size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>Muat Ulang</span>
          </button>
          <a className="btn btn-gold btn-sm" href={buildAdminExportUrl()}>
            <Download size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>Ekspor .XLSX</span>
          </a>
          <Link href="/admin/mahasiswa" className="btn btn-primary btn-sm">
            <Users size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>Mahasiswa</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <section className="admin-kpi-grid" aria-label="Ringkasan KPI">
        <article className="admin-kpi-card">
          <span className="admin-kpi-label">Total Mahasiswa</span>
          <strong className="admin-kpi-value mono">
            <CountUpNumber value={summary.totalStudents} durationMs={560} />
          </strong>
          <span className="admin-kpi-meta">TEKOM: {summary.tekomStudents}</span>
        </article>
        <article className="admin-kpi-card">
          <span className="admin-kpi-label">Asesmen Selesai</span>
          <strong className="admin-kpi-value mono">
            <CountUpNumber value={summary.completedCount} durationMs={560} />
          </strong>
          <span className="admin-kpi-meta">{completedPct}% dari total</span>
        </article>
        <article className="admin-kpi-card">
          <span className="admin-kpi-label">Dalam Proses</span>
          <strong className="admin-kpi-value mono">
            <CountUpNumber value={summary.inProgressCount} durationMs={560} />
          </strong>
          <span className="admin-kpi-meta">Belum mulai: {summary.notStartedCount}</span>
        </article>
        <article className="admin-kpi-card">
          <span className="admin-kpi-label">Basis Referensi</span>
          <strong className="admin-kpi-value mono">
            {summary.totalCourses} / {summary.totalQuestions}
          </strong>
          <span className="admin-kpi-meta">
            MK · Soal · {summary.totalRules} Aturan Fuzzy
          </span>
        </article>
      </section>

      {/* Track Distribution & Preference Consistency */}
      <div className="grid-2">
        <section className="admin-card">
          <h2 className="admin-card-title">Distribusi Rekomendasi Utama</h2>
          <div style={{ display: "grid", gap: 12 }}>
            {topDistribution.map((track, idx) => (
              <div key={track.code} style={{ display: "grid", gap: 5 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    fontSize: 12.5,
                  }}
                >
                  <span>
                    <strong style={{ color: "var(--navy)" }}>{track.name}</strong>{" "}
                    <span className="mono" style={{ color: "var(--text-muted)" }}>
                      ({track.code})
                    </span>
                  </span>
                  <span className="mono" style={{ fontWeight: 600 }}>
                    {track.count} ({track.percentage.toFixed(1).replace(".", ",")}%)
                  </span>
                </div>
                <div className="admin-bar-track" aria-hidden="true">
                  <div
                    className="admin-bar-fill"
                    style={{
                      width: `${Math.min(100, Math.max(0, track.percentage))}%`,
                      animationDelay: `${idx * 80}ms`,
                      background:
                        maxTrackCount > 0 && track.count === maxTrackCount
                          ? "var(--navy)"
                          : "var(--border-strong)",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="admin-card" style={{ display: "grid", gap: 10, alignContent: "start" }}>
          <h2 className="admin-card-title" style={{ marginBottom: 0 }}>
            Konsistensi Preferensi Awal
          </h2>
          <div style={{ display: "grid", gap: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="badge badge-success">Sangat Sesuai</span>
              <strong className="mono">
                {preferenceStats.sangatSesuai}
                {prefTotal > 0
                  ? ` (${Math.round((preferenceStats.sangatSesuai / prefTotal) * 100)}%)`
                  : ""}
              </strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="badge badge-gold">Evaluasi Minat</span>
              <strong className="mono">
                {preferenceStats.evaluasiMinat}
                {prefTotal > 0
                  ? ` (${Math.round((preferenceStats.evaluasiMinat / prefTotal) * 100)}%)`
                  : ""}
              </strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="badge admin-badge-muted">Tanpa Preferensi</span>
              <strong className="mono">
                {preferenceStats.tanpaPreferensi}
                {prefTotal > 0
                  ? ` (${Math.round((preferenceStats.tanpaPreferensi / prefTotal) * 100)}%)`
                  : ""}
              </strong>
            </div>
          </div>

          <details className="admin-details">
            <summary className="admin-details-summary">
              <span>Keterangan Status Preferensi</span>
              <ChevronsRight
                size={16}
                strokeWidth={2}
                className="admin-details-chevron"
                aria-hidden="true"
              />
            </summary>
            <div>
              <strong>Sangat Sesuai</strong> berarti pilihan awal mahasiswa sama dengan peringkat #1
              Fuzzy Sugeno Orde-0; <strong>Evaluasi Minat</strong> menandakan ada jalur lain dengan
              skor lebih tinggi untuk didiskusikan bersama PA.
            </div>
          </details>
        </section>
      </div>

      {/* Recent Assessments */}
      <section className="admin-card" style={{ display: "grid", gap: 10 }}>
        <div className="admin-toolbar">
          <h2 id={tableHeadingId} className="admin-card-title" style={{ margin: 0 }}>
            Asesmen Terbaru
          </h2>
          <Link href="/admin/mahasiswa" style={{ fontSize: 12.5, fontWeight: 600, color: "var(--navy)" }}>
            Lihat semua →
          </Link>
        </div>

        <div
          className="admin-table-wrap"
          tabIndex={0}
          role="region"
          aria-labelledby={tableHeadingId}
        >
          <table className="admin-table">
            <thead>
              <tr>
                <th>NIM</th>
                <th className="is-left">Nama</th>
                <th>Kelas</th>
                <th>Status</th>
                <th>Rekomendasi</th>
                <th>Skor</th>
                <th>Preferensi</th>
                <th>Diperbarui</th>
              </tr>
            </thead>
            <tbody>
              {recentAssessments.length === 0 ? (
                <tr>
                  <td colSpan={8} data-label="Info" style={{ textAlign: "center", color: "var(--text-muted)" }}>
                    Belum ada data asesmen terbaru.
                  </td>
                </tr>
              ) : (
                recentAssessments.map((s) => (
                  <tr key={s.id}>
                    <td data-label="NIM" className="mono">
                      <Link
                        href={`/admin/mahasiswa/${s.id}`}
                        style={{ color: "var(--navy)", fontWeight: 700, textDecoration: "none" }}
                      >
                        {s.nim}
                      </Link>
                    </td>
                    <td data-label="Nama" className="is-left">
                      <strong>{s.fullName}</strong>
                    </td>
                    <td data-label="Kelas">
                      {s.className || s.prodi}
                    </td>
                    <td data-label="Status">
                      <span className={workflowStatusBadgeClass(s.workflowStatus)}>
                        {workflowStatusLabel(s.workflowStatus)}
                      </span>
                    </td>
                    <td data-label="Rekomendasi">
                      {s.topSpecializationName ?? "-"}
                    </td>
                    <td data-label="Skor" className="mono">
                      {s.topSuitabilityScore !== null ? `${s.topSuitabilityScore.toFixed(2)}%` : "-"}
                    </td>
                    <td data-label="Preferensi">{preferenceStatusLabel(s.preferenceStatus)}</td>
                    <td data-label="Diperbarui" className="mono">
                      {formatAdminDate(s.lastCalculatedAt ?? s.updatedAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
