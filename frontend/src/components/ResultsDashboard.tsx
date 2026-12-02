"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  Award,
  Download,
  Edit3,
  Eye,
  Lock,
  Printer,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { COURSES, GRADE_MAP, SPECIALIZATION_MAP, type SpecializationCode } from "@/lib/curriculum";
import type { StudentDashboardPayload } from "@/lib/types";
import { CountUpNumber } from "@/lib/useCountUp";
import { PrintableLetter } from "./PrintableLetter";
import { TestAttemptsTable } from "./TestAttemptsTable";
import { TranscriptManager } from "./TranscriptManager";

const FuzzyVisualizer = dynamic(() =>
  import("./FuzzyVisualizer").then((m) => m.FuzzyVisualizer)
);

interface Props {
  data: StudentDashboardPayload;
  onRefresh: () => Promise<void>;
}

export function ResultsDashboard({ data, onRefresh }: Props) {
  const [viewMode, setViewMode] = useState<"summary" | "edit" | "trace" | "grades">("summary");
  const [selectedTraceCode, setSelectedTraceCode] = useState<SpecializationCode>(
    data.recommendations[0]?.specializationCode ?? "ES-01"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [retakeConfirmOpen, setRetakeConfirmOpen] = useState(false);
  const [retaking, setRetaking] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const { student, recommendations, grades, lockedTestScores, preferenceComparison } = data;
  const testAttempts = data.testAttempts ?? [];
  const attemptCount = student.testAttemptCount ?? (student.testLocked ? 3 : 1);
  const maxAttempts = student.maxTestAttempts ?? 3;
  const remainingAttempts = Math.max(0, maxAttempts - attemptCount);
  const canRetake = !student.testLocked && remainingAttempts > 0;
  const activeCourses = data.courses && data.courses.length > 0 ? data.courses : COURSES;
  const topRecs = recommendations.filter((r) => r.rankPosition === 1);
  const activeTraceRec =
    recommendations.find((r) => r.specializationCode === selectedTraceCode) ?? recommendations[0];

  const gradeLookup = useMemo(() => {
    const map: Record<string, (typeof grades)[number]> = {};
    for (const g of grades) map[g.courseCode] = g;
    return map;
  }, [grades]);

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeCourses;
    return activeCourses.filter((c) => {
      const g = gradeLookup[c.code]?.letterGrade ?? "";
      return (
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        `semester ${c.semester}`.includes(q) ||
        g.toLowerCase() === q
      );
    });
  }, [activeCourses, searchQuery, gradeLookup]);

  async function handleResetHistory() {
    setDeleting(true);
    try {
      const res = await fetch("/api/history", { method: "DELETE" });
      if (res.ok) {
        setDeleteConfirmOpen(false);
        await onRefresh();
      }
    } finally {
      setDeleting(false);
    }
  }

  async function handleRetakeTest() {
    setRetaking(true);
    setErrorNotice(null);
    try {
      const res = await fetch("/api/test/retake", { method: "POST" });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setErrorNotice(json.error || "Gagal memulai ulang tes kompetensi.");
        setRetakeConfirmOpen(false);
        return;
      }
      setRetakeConfirmOpen(false);
      await onRefresh();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setErrorNotice("Gagal menghubungi server saat memulai tes ulang.");
      setRetakeConfirmOpen(false);
    } finally {
      setRetaking(false);
    }
  }

  return (
    <>
      <div className="no-print" style={{ display: "grid", gap: 18 }}>
        {/* Notice Terkunci + Menu Aksi Utama */}
        <section className="card card-accent-gold" data-tour="tour-step-result">
          <div className="section-header" style={{ marginBottom: 14 }}>
            <div>
              <span className="eyebrow">Hasil asesmen peminatan</span>
              <h2 style={{ margin: 0, fontSize: 21, fontWeight: 700, color: "var(--navy)" }}>
                Hasil Rekomendasi Peminatan - {student.fullName}
              </h2>
            </div>
            <span className={student.testLocked ? "badge badge-gold" : "badge"}>
              <Lock size={16} strokeWidth={1.5} />{" "}
              {student.testLocked
                ? `Tes Terkunci (${attemptCount}/${maxAttempts})`
                : `Percobaan ${attemptCount}/${maxAttempts}`}
            </span>
          </div>

          <div className="result-attempt-note">
            {canRetake ? (
              <>
                <div style={{ fontWeight: 600, color: "var(--navy)" }}>
                  Percobaan #{attemptCount} selesai. Anda masih memiliki sisa {remainingAttempts}×
                  kesempatan mengulang tes.
                </div>
                <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 2 }}>
                  Skor tes akhir dihitung dari rata-rata seluruh percobaan.
                </div>
              </>
            ) : (
              <>
                <div style={{ fontWeight: 600, color: "var(--navy)" }}>
                  Seluruh {maxAttempts} kesempatan tes telah selesai dan terkunci permanen.
                </div>
                <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 2 }}>
                  Nilai akhir memakai rata-rata dari {attemptCount} percobaan.
                </div>
              </>
            )}
          </div>

          {statusNotice && (
            <div className="notice notice-success" style={{ marginBottom: 14 }}>
              {statusNotice}
            </div>
          )}
          {errorNotice && (
            <div className="notice notice-danger" style={{ marginBottom: 14 }}>
              {errorNotice}
            </div>
          )}

          {/* Tab Navigasi Tampilan */}
          <div className="tabs" style={{ marginBottom: 14 }}>
            <button
              type="button"
              className={`tab-btn ${viewMode === "summary" ? "active" : ""}`}
              onClick={() => setViewMode("summary")}
            >
              <Award size={16} strokeWidth={1.5} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
              Ringkasan Hasil
            </button>
            <button
              type="button"
              className={`tab-btn ${viewMode === "trace" ? "active" : ""}`}
              onClick={() => setViewMode("trace")}
            >
              <Eye size={16} strokeWidth={1.5} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
              Detail Perhitungan
            </button>
            <button
              type="button"
              className={`tab-btn ${viewMode === "grades" ? "active" : ""}`}
              onClick={() => setViewMode("grades")}
            >
              <Search size={16} strokeWidth={1.5} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
              Transkrip ({activeCourses.length} MK)
            </button>
            <button
              type="button"
              className={`tab-btn ${viewMode === "edit" ? "active" : ""}`}
              onClick={() => {
                setStatusNotice(null);
                setViewMode("edit");
              }}
            >
              <Edit3 size={16} strokeWidth={1.5} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
              Edit Nilai
            </button>
          </div>

          {/* Bilah Aksi Dokumen */}
          <div className="dashboard-actions">
            <div className="dashboard-doc-actions">
              <a className="btn btn-gold btn-sm" href="/api/recommendation/pdf" download>
                <Download size={16} strokeWidth={1.5} /> Unduh Surat PA (.PDF)
              </a>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => window.print()}
              >
                <Printer size={16} strokeWidth={1.5} /> Cetak Surat
              </button>
              {canRetake && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setRetakeConfirmOpen(true)}
                >
                  <RotateCcw size={16} strokeWidth={1.5} /> Ulangi Tes (Sisa {remainingAttempts}×)
                </button>
              )}
            </div>
          </div>
        </section>

        <div key={viewMode} className="tab-panel-stage" style={{ display: "grid", gap: 18 }}>
        {viewMode === "edit" && (
          <TranscriptManager
            courses={activeCourses}
            initialGrades={grades}
            preferredCode={student.preferredSpecializationCode}
            isEditAfterComplete={true}
            onCancelEdit={() => setViewMode("summary")}
            onSaved={async () => {
              await onRefresh();
              setViewMode("summary");
              setStatusNotice(
                "Nilai transkrip berhasil diperbarui dan rekomendasi langsung dihitung ulang."
              );
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {viewMode === "summary" && (
          <>
            {/* Banner Rekomendasi Utama + Evaluasi Pilihan Awal */}
            <div className="grid-2">
              <div className="card" style={{ background: "var(--navy)", color: "#ffffff" }}>
                <span className="mono" style={{ fontSize: 12, color: "var(--gold)" }}>
                  Rekomendasi utama {topRecs.length > 1 ? "(skor sama)" : ""}
                </span>
                <h3 style={{ margin: "6px 0 8px", fontSize: 22, fontWeight: 600, color: "#ffffff" }}>
                  {topRecs.map((r) => r.specializationName).join(" / ")}
                </h3>
                <div className="mono" style={{ fontSize: 14, color: "#DCE4F7" }}>
                  Nilai Kesesuaian:{" "}
                  <strong style={{ color: "var(--gold)", fontSize: 18, fontWeight: 600 }}>
                    <CountUpNumber
                      value={topRecs[0]?.suitabilityScore ?? 0}
                      decimals={2}
                      durationMs={720}
                      suffix="%"
                      commaDecimal={true}
                    />
                  </strong>
                </div>
              </div>

              <div className="card card-accent-top">
                <span className="eyebrow">Perbandingan pilihan awal</span>
                <h3 style={{ margin: "4px 0 8px", fontSize: 18, fontWeight: 600, color: "var(--navy)" }}>
                  {student.preferredSpecializationCode
                    ? SPECIALIZATION_MAP[student.preferredSpecializationCode]?.name
                    : "Belum dipilih"}
                </h3>
                {preferenceComparison && (
                  <div
                    className={
                      preferenceComparison.status === "SANGAT_SESUAI"
                        ? "notice notice-success"
                        : "notice notice-gold"
                    }
                  >
                    {preferenceComparison.status === "SANGAT_SESUAI" ? (
                      <>
                        <strong>Sesuai rekomendasi</strong> - Pilihan awal Anda sejalan dengan hasil terbaik sistem.
                      </>
                    ) : (
                      <>
                        <strong>Perlu pertimbangan PA</strong> - Selisih{" "}
                        <span className="mono">
                          {preferenceComparison.gapToTop.toFixed(2).replace(".", ",")}
                        </span>{" "}
                        poin dari rekomendasi utama.
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* 3 Kartu Rincian Peminatan (Peringkat #1 di Tengah) */}
            {(() => {
              const podiumRecs =
                recommendations.length === 3
                  ? [recommendations[1], recommendations[0], recommendations[2]]
                  : recommendations;
              return (
                <div className="podium-grid">
                  {podiumRecs.map((rec, idx) => {
                    const isFirst =
                      rec.rankPosition === 1 && (topRecs.length === 1 || idx === 1);
                    return (
                      <article
                        key={rec.specializationCode}
                        className={`podium-card ${isFirst ? "is-first" : ""}`}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "flex-start",
                            gap: 8,
                            marginBottom: 14,
                          }}
                        >
                          <h3
                            style={{
                              margin: 0,
                              fontSize: isFirst ? 17.5 : 16,
                              color: isFirst ? "#ffffff" : "var(--navy)",
                            }}
                          >
                            {rec.specializationName}
                          </h3>
                          <span
                            className="badge"
                            style={
                              isFirst
                                ? {
                                    flexShrink: 0,
                                    background: "var(--gold)",
                                    color: "var(--navy-deep)",
                                    borderColor: "var(--gold)",
                                  }
                                : { flexShrink: 0 }
                            }
                          >
                            Peringkat #{rec.rankPosition}
                          </span>
                        </div>

                        <div style={{ display: "grid", gap: 8 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                            <span style={{ color: isFirst ? "#cfd8f3" : "var(--text-muted)" }}>
                              Skor Akademik
                            </span>
                            <strong className="mono">
                              {rec.academicScore.toFixed(2).replace(".", ",")}
                            </strong>
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                            <span style={{ color: isFirst ? "#cfd8f3" : "var(--text-muted)" }}>
                              Skor Tes
                            </span>
                            <strong className="mono">
                              {rec.competencyScore.toFixed(2).replace(".", ",")}
                            </strong>
                          </div>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              padding: "8px 12px",
                              borderRadius: 6,
                              background: isFirst
                                ? "rgba(255, 255, 255, 0.13)"
                                : "var(--periwinkle-soft)",
                              fontSize: 13.5,
                              marginTop: 4,
                            }}
                          >
                            <strong style={{ color: isFirst ? "#ffffff" : "var(--navy)" }}>
                              Nilai Kesesuaian
                            </strong>
                            <strong
                              className="mono"
                              style={{ color: isFirst ? "var(--gold)" : "var(--navy)" }}
                            >
                              <CountUpNumber
                                value={rec.suitabilityScore}
                                decimals={2}
                                durationMs={650 + idx * 90}
                                suffix="%"
                                commaDecimal={true}
                              />
                            </strong>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              );
            })()}

            {testAttempts.length > 0 && (
              <section className="card card-accent-top" style={{ display: "grid", gap: 12 }}>
                <div className="section-header" style={{ marginBottom: 0 }}>
                  <div>
                    <span className="eyebrow">Riwayat skor tes kompetensi</span>
                    <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: "var(--navy)" }}>
                      Rekap Percobaan ({attemptCount}/{maxAttempts}) &amp; Rata-Rata Aktif
                    </h3>
                  </div>
                </div>
                <TestAttemptsTable
                  attempts={testAttempts}
                  averagedScores={lockedTestScores}
                  variant="student"
                />
              </section>
            )}
          </>
        )}

        {viewMode === "trace" && activeTraceRec && (
          <section className="card card-accent-top" style={{ display: "grid", gap: 16 }}>
            <div className="section-header" style={{ marginBottom: 0 }}>
              <div>
                <span className="eyebrow">Transparansi metode Sugeno Orde-0</span>
                <h3 style={{ margin: 0, fontWeight: 600, color: "var(--navy)" }}>
                  Jejak Fuzzifikasi, Evaluasi 9 Aturan MIN, Konstanta Singleton &amp; Weighted Average
                </h3>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {recommendations.map((rec) => (
                  <button
                    key={rec.specializationCode}
                    type="button"
                    className={
                      selectedTraceCode === rec.specializationCode
                        ? "btn btn-primary btn-sm"
                        : "btn btn-secondary btn-sm"
                    }
                    onClick={() => setSelectedTraceCode(rec.specializationCode)}
                  >
                    {rec.specializationName}
                  </button>
                ))}
              </div>
            </div>
            {testAttempts.length > 0 && (
              <TestAttemptsTable
                attempts={testAttempts}
                averagedScores={lockedTestScores}
                variant="student"
              />
            )}
            <FuzzyVisualizer
              title={activeTraceRec.specializationName}
              trace={activeTraceRec.trace}
              attemptCount={attemptCount}
            />
          </section>
        )}

        {viewMode === "grades" && (
          <section className="card card-accent-top">
            <div className="section-header">
              <div>
                <span className="eyebrow">Arsip nilai pribadi</span>
                <h3 style={{ margin: 0, fontWeight: 600, color: "var(--navy)" }}>
                  Daftar Nilai Transkrip Tersimpan ({activeCourses.length} Mata Kuliah)
                </h3>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", width: "min(320px, 100%)" }}>
                <input
                  type="text"
                  placeholder="Cari MK, semester, atau nilai"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            <div
              className="table-wrap table-responsive-wrap"
              tabIndex={0}
              role="region"
              aria-label="Daftar nilai transkrip tersimpan"
            >
              <table className="data-table table-courses-archive">
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Sem</th>
                    <th>Kode MK</th>
                    <th>Mata Kuliah</th>
                    <th>SKS</th>
                    <th>Nilai Huruf</th>
                    <th>Angka Mutu</th>
                    <th>Skor</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCourses.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: "center", padding: "24px 16px", color: "var(--text-muted)" }}>
                        <div style={{ marginBottom: 8 }}>
                          Tidak ada mata kuliah yang cocok dengan pencarian &ldquo;{searchQuery}&rdquo;.
                        </div>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setSearchQuery("")}
                        >
                          Tampilkan Semua
                        </button>
                      </td>
                    </tr>
                  ) : (
                    filteredCourses.map((c) => {
                      const g = gradeLookup[c.code];
                      const conv = g ? GRADE_MAP[g.letterGrade] : null;
                      return (
                        <tr key={c.code}>
                          <td className="mono">{c.no}</td>
                          <td className="mono">S{c.semester}</td>
                          <td className="mono">{c.code}</td>
                          <td><strong>{c.name}</strong></td>
                          <td className="mono">{c.credits}</td>
                          <td>
                            <span className={conv?.passing ? "badge badge-success" : "badge badge-danger"}>
                              {g?.letterGrade ?? "-"}
                            </span>
                          </td>
                          <td className="mono">{g ? g.gradePoints.toFixed(2).replace(".", ",") : "-"}</td>
                          <td className="mono">{g ? g.normalizedScore.toFixed(2).replace(".", ",") : "-"}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
        </div>

        {/* Zona Reset Terpisah dari CTA Utama */}
        <section
          className="card"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
            padding: "14px 20px",
          }}
        >
          <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
            Ingin mengulang input transkrip dari awal? Anda dapat menghapus riwayat nilai tersimpan.
          </div>
          <button
            type="button"
            className="btn btn-danger-outline btn-sm"
            onClick={() => setDeleteConfirmOpen(true)}
          >
            <Trash2 size={16} strokeWidth={1.5} /> Hapus Riwayat Nilai
          </button>
        </section>
      </div>

      {/* Modal Konfirmasi Hapus Riwayat Nilai */}
      {deleteConfirmOpen && (
        <div className="modal-backdrop no-print">
          <div className="modal-box" style={{ maxWidth: 460 }}>
            <h3 style={{ margin: "0 0 8px", color: "var(--danger)", fontSize: 18 }}>
              Hapus Riwayat Nilai?
            </h3>
            <p style={{ fontSize: 13.5, color: "var(--text-muted)", marginBottom: 12 }}>
              Daftar nilai mata kuliah, peminatan awal, dan hasil rekomendasi akan dikosongkan supaya bisa diisi ulang.
            </p>
            <div className="notice notice-gold" style={{ marginBottom: 16 }}>
              Riwayat skor dan kuota percobaan tes kompetensi ({attemptCount}/{maxAttempts}) tetap tersimpan.
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={deleting}
                onClick={() => setDeleteConfirmOpen(false)}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={deleting}
                onClick={() => void handleResetHistory()}
              >
                {deleting ? "Menghapus…" : "Ya, Hapus Nilai"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Ulangi Tes */}
      {retakeConfirmOpen && (
        <div className="modal-backdrop no-print">
          <div className="modal-box" style={{ maxWidth: 480 }}>
            <span className="eyebrow">
              Ulangi tes kompetensi (percobaan {attemptCount + 1}/{maxAttempts})
            </span>
            <h3 style={{ margin: "0 0 8px", color: "var(--navy)", fontSize: 18 }}>
              Mulai Percobaan Tes ke-{attemptCount + 1}?
            </h3>
            <p style={{ fontSize: 13.5, color: "var(--text-muted)", marginBottom: 12 }}>
              Soal dan urutan opsi akan diacak ulang dengan batas waktu <strong>15 menit</strong>.
              Skor akhir tes yang masuk ke Fuzzy Sugeno Orde-0 merupakan{" "}
              <strong>rata-rata</strong> dari semua percobaan yang selesai.
            </p>
            <div className="notice notice-gold" style={{ marginBottom: 16 }}>
              {attemptCount + 1 >= maxAttempts
                ? "Ini adalah kesempatan terakhir Anda (3/3). Setelah selesai, tes akan terkunci permanen."
                : `Sisa kesempatan setelah percobaan ini: ${remainingAttempts - 1}×.`}
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={retaking}
                onClick={() => setRetakeConfirmOpen(false)}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={retaking}
                onClick={() => void handleRetakeTest()}
              >
                {retaking ? "Menyiapkan Soal…" : `Ya, Mulai Percobaan #${attemptCount + 1}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dokumen Cetak Resmi Khusus Print Browser */}
      <PrintableLetter data={data} />
    </>
  );
}
