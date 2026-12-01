"use client";

import { use, useEffect, useId, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft, Award, BookOpen, CheckSquare, User } from "lucide-react";
import {
  adminFetch,
  AdminApiError,
  formatAdminDate,
  workflowStatusBadgeClass,
  workflowStatusLabel,
} from "@/lib/adminApi";
import type { AdminStudentAssessmentPayload } from "@/lib/adminTypes";
import { COURSE_BY_CODE, SPECIALIZATION_MAP, type SpecializationCode } from "@/lib/curriculum";
import { TestAttemptsTable } from "@/components/TestAttemptsTable";
import { AdminCardSkeleton } from "@/components/AdminSkeleton";

const FuzzyVisualizer = dynamic(() =>
  import("@/components/FuzzyVisualizer").then((m) => m.FuzzyVisualizer)
);

export default function AdminStudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const gradesHeadingId = useId();
  const testHeadingId = useId();

  const [data, setData] = useState<AdminStudentAssessmentPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tab, setTab] = useState<"profil" | "nilai" | "tes" | "sugeno">("profil");
  const [gradeQuery, setGradeQuery] = useState("");
  const [selectedTraceCode, setSelectedTraceCode] = useState<SpecializationCode>("ES-01");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);
    adminFetch<AdminStudentAssessmentPayload>(`/students/${id}/assessment`)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          if (res.recommendations[0]?.specializationCode) {
            setSelectedTraceCode(res.recommendations[0].specializationCode);
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(
            err instanceof AdminApiError ? err.message : "Gagal memuat detail asesmen."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const filteredGrades = useMemo(() => {
    if (!data) return [];
    const q = gradeQuery.trim().toLowerCase();
    if (!q) return data.grades;
    return data.grades.filter((g) => {
      const master = COURSE_BY_CODE.get(g.courseCode.toUpperCase());
      return (
        g.courseCode.toLowerCase().includes(q) ||
        (master?.name.toLowerCase().includes(q) ?? false) ||
        g.letterGrade.toLowerCase() === q
      );
    });
  }, [data, gradeQuery]);

  if (loading) {
    return <AdminCardSkeleton rows={5} />;
  }

  if (errorMsg || !data) {
    return (
      <div style={{ display: "grid", gap: 12 }}>
        <Link href="/admin/mahasiswa" className="btn btn-secondary btn-sm" style={{ width: "fit-content" }}>
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Kembali</span>
        </Link>
        <div className="notice notice-danger" role="alert">
          {errorMsg || "Data mahasiswa tidak ditemukan."}
        </div>
      </div>
    );
  }

  const { student, grades, testItems, lockedTestScores, recommendations, preferenceComparison } = data;
  const testAttempts = data.testAttempts ?? [];
  const attemptCount = student.testAttemptCount ?? (student.testLocked ? 3 : 0);
  const maxAttempts = student.maxTestAttempts ?? 3;
  const activeTrace =
    recommendations.find((r) => r.specializationCode === selectedTraceCode) ?? recommendations[0];

  return (
    <>
      <div className="admin-page-head">
        <div style={{ display: "grid", gap: 4 }}>
          <Link
            href="/admin/mahasiswa"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              fontSize: 12.5,
              fontWeight: 600,
              color: "var(--navy)",
              textDecoration: "none",
            }}
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Daftar Mahasiswa</span>
          </Link>
          <h1 className="admin-page-title">{student.fullName}</h1>
          <p className="admin-page-sub mono">
            {student.nim} · {student.prodi} · Kelas {student.className || "-"} · Angkatan{" "}
            {student.angkatan} · Sem {student.semester}
          </p>
        </div>
        <span className={workflowStatusBadgeClass(student.workflowStatus)}>
          {workflowStatusLabel(student.workflowStatus)}
        </span>
      </div>

      {/* Compact Tabs */}
      <div className="tabs" role="tablist" aria-label="Detail asesmen mahasiswa" style={{ marginBottom: 0 }}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "profil"}
          className={`tab-btn ${tab === "profil" ? "active" : ""}`}
          onClick={() => setTab("profil")}
        >
          <User size={14} style={{ verticalAlign: "text-bottom", marginRight: 5 }} />
          Profil &amp; Preferensi
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "nilai"}
          className={`tab-btn ${tab === "nilai" ? "active" : ""}`}
          onClick={() => setTab("nilai")}
        >
          <BookOpen size={14} style={{ verticalAlign: "text-bottom", marginRight: 5 }} />
          Nilai ({grades.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "tes"}
          className={`tab-btn ${tab === "tes" ? "active" : ""}`}
          onClick={() => setTab("tes")}
        >
          <CheckSquare size={14} style={{ verticalAlign: "text-bottom", marginRight: 5 }} />
          Tes ({testItems.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "sugeno"}
          className={`tab-btn ${tab === "sugeno" ? "active" : ""}`}
          onClick={() => setTab("sugeno")}
        >
          <Award size={14} style={{ verticalAlign: "text-bottom", marginRight: 5 }} />
          Hasil Sugeno
        </button>
      </div>

      <div key={tab} className="tab-panel-stage" style={{ display: "grid", gap: 14 }}>
      {tab === "profil" && (
        <div className="grid-2">
          <section className="admin-card" style={{ display: "grid", gap: 8, alignContent: "start" }}>
            <h2 className="admin-card-title" style={{ marginBottom: 2 }}>
              Identitas Akademik
            </h2>
            <div style={{ display: "grid", gap: 6, fontSize: 13 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "var(--text-muted)" }}>NIM</span>
                <strong className="mono">{student.nim}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "var(--text-muted)" }}>Program Studi</span>
                <strong>{student.prodi}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "var(--text-muted)" }}>Kelas / Angkatan</span>
                <strong>
                  {student.className || "-"} / {student.angkatan}
                </strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "var(--text-muted)" }}>Percobaan Tes</span>
                <strong className="mono">
                  {attemptCount} / {maxAttempts} {student.testLocked ? "(Terkunci)" : ""}
                </strong>
              </div>
            </div>
            <details className="admin-details">
              <summary>Timestamp Asesmen</summary>
              <div className="mono" style={{ display: "grid", gap: 4 }}>
                <span>Tes selesai: {formatAdminDate(student.testCompletedAt)}</span>
                <span>Kalkulasi terakhir: {formatAdminDate(student.lastCalculatedAt)}</span>
              </div>
            </details>
          </section>

          <section className="admin-card" style={{ display: "grid", gap: 10, alignContent: "start" }}>
            <h2 className="admin-card-title" style={{ marginBottom: 0 }}>
              Preferensi Awal
            </h2>
            <div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Pilihan Mahasiswa</div>
              <strong style={{ fontSize: 15, color: "var(--navy)" }}>
                {student.preferredSpecializationCode
                  ? SPECIALIZATION_MAP[student.preferredSpecializationCode]?.name ??
                    student.preferredSpecializationCode
                  : "Belum memilih"}
              </strong>
            </div>
            {preferenceComparison ? (
              <div
                className={
                  preferenceComparison.status === "SANGAT_SESUAI"
                    ? "notice notice-success"
                    : "notice notice-gold"
                }
              >
                <strong>
                  {preferenceComparison.status === "SANGAT_SESUAI"
                    ? "Sangat Sesuai"
                    : "Evaluasi Minat"}
                </strong>{" "}
                — Selisih{" "}
                <span className="mono">{preferenceComparison.gapToTop.toFixed(2)}</span> poin dari
                skor tertinggi.
              </div>
            ) : (
              <div className="notice">Belum ada perbandingan preferensi.</div>
            )}
          </section>
        </div>
      )}

      {tab === "nilai" && (
        <section className="admin-card" style={{ display: "grid", gap: 10 }}>
          <div className="admin-toolbar">
            <h2 id={gradesHeadingId} className="admin-card-title" style={{ margin: 0 }}>
              Transkrip Nilai ({grades.length} MK)
            </h2>
            <input
              type="text"
              className="admin-filter-search admin-inline-control"
              placeholder="Cari kode / nama MK / nilai…"
              aria-label="Cari mata kuliah"
              value={gradeQuery}
              onChange={(e) => setGradeQuery(e.target.value)}
            />
          </div>

          <div
            className="admin-table-wrap"
            tabIndex={0}
            role="region"
            aria-labelledby={gradesHeadingId}
          >
            <table className="admin-table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Kode MK</th>
                  <th>Mata Kuliah</th>
                  <th>SKS</th>
                  <th>Huruf</th>
                  <th>Mutu</th>
                  <th>Skor</th>
                  <th>Sumber</th>
                </tr>
              </thead>
              <tbody>
                {filteredGrades.length === 0 ? (
                  <tr>
                    <td colSpan={8} data-label="Info" style={{ textAlign: "center", color: "var(--text-muted)" }}>
                      Belum ada nilai tersimpan.
                    </td>
                  </tr>
                ) : (
                  filteredGrades.map((g, idx) => {
                    const master = COURSE_BY_CODE.get(g.courseCode.toUpperCase());
                    const rowNo = g.courseNo ?? master?.no ?? idx + 1;
                    const courseName = g.courseName ?? master?.name ?? g.courseCode;
                    const credits = g.credits ?? master?.credits ?? "-";
                    return (
                      <tr key={g.courseCode}>
                        <td data-label="No" className="mono">
                          {String(rowNo).padStart(2, "0")}
                        </td>
                        <td data-label="Kode MK" className="mono">
                          {g.courseCode}
                        </td>
                        <td data-label="Mata Kuliah">
                          <strong>{courseName}</strong>
                        </td>
                        <td data-label="SKS" className="mono">
                          {credits}
                        </td>
                        <td data-label="Huruf">
                          <span className="badge">{g.letterGrade}</span>
                        </td>
                        <td data-label="Mutu" className="mono">
                          {g.gradePoints.toFixed(2)}
                        </td>
                        <td data-label="Skor" className="mono">
                          {g.normalizedScore.toFixed(2)}
                        </td>
                        <td data-label="Sumber" className="mono">
                          {g.source}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "tes" && (
        <div style={{ display: "grid", gap: 14 }}>
          <div className="grid-3">
            {lockedTestScores.length === 0 ? (
              <div className="admin-card">
                <span style={{ color: "var(--text-muted)" }}>Skor tes belum terkunci.</span>
              </div>
            ) : (
              lockedTestScores.map((sc) => (
                <article key={sc.specializationCode} className="admin-kpi-card">
                  <span className="admin-kpi-label">
                    {SPECIALIZATION_MAP[sc.specializationCode]?.name ?? sc.specializationCode}
                  </span>
                  <strong className="admin-kpi-value mono">
                    {sc.competencyScore.toFixed(2)}
                  </strong>
                  <span className="admin-kpi-meta mono">
                    {attemptCount > 1
                      ? `Rata-rata ${attemptCount}× · Total benar ${sc.correctCount}/${sc.totalQuestions}`
                      : `Benar ${sc.correctCount}/${sc.totalQuestions}`}
                  </span>
                </article>
              ))
            )}
          </div>

          {testAttempts.length > 0 && (
            <section className="admin-card" style={{ display: "grid", gap: 10 }}>
              <h2 className="admin-card-title" style={{ margin: 0 }}>
                Riwayat Percobaan Tes ({attemptCount}/{maxAttempts}) &amp; Rata-Rata Aktif
              </h2>
              <TestAttemptsTable
                attempts={testAttempts}
                averagedScores={lockedTestScores}
                variant="admin"
              />
            </section>
          )}

          <section className="admin-card" style={{ display: "grid", gap: 10 }}>
            <h2 id={testHeadingId} className="admin-card-title" style={{ margin: 0 }}>
              Rincian {testItems.length} Soal Tes {attemptCount > 0 ? `(Sesi #${attemptCount})` : ""}
            </h2>
            <div
              className="admin-table-wrap"
              tabIndex={0}
              role="region"
              aria-labelledby={testHeadingId}
            >
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Kode Soal</th>
                    <th>Peminatan</th>
                    <th>Status</th>
                    <th>Waktu Jawab</th>
                  </tr>
                </thead>
                <tbody>
                  {testItems.length === 0 ? (
                    <tr>
                      <td colSpan={5} data-label="Info" style={{ textAlign: "center", color: "var(--text-muted)" }}>
                        Belum ada item tes.
                      </td>
                    </tr>
                  ) : (
                    testItems.map((item) => (
                      <tr key={item.orderNo}>
                        <td data-label="No" className="mono">
                          {String(item.orderNo).padStart(2, "0")}
                        </td>
                        <td data-label="Kode Soal" className="mono">
                          {item.questionCode}
                        </td>
                        <td data-label="Peminatan">
                          {SPECIALIZATION_MAP[item.specializationCode]?.shortName ??
                            item.specializationCode}
                        </td>
                        <td data-label="Status">
                          {item.isCorrect === true ? (
                            <span className="badge badge-success">Benar</span>
                          ) : item.isCorrect === false ? (
                            <span className="badge badge-danger">Salah</span>
                          ) : (
                            <span className="badge admin-badge-muted">Kosong</span>
                          )}
                        </td>
                        <td data-label="Waktu Jawab" className="mono">
                          {formatAdminDate(item.answeredAt)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === "sugeno" && (
        <div style={{ display: "grid", gap: 14 }}>
          {recommendations.length === 0 ? (
            <div className="admin-card">
              <span style={{ color: "var(--text-muted)" }}>
                Hasil Fuzzy Sugeno belum tersedia (asesmen belum selesai).
              </span>
            </div>
          ) : (
            <>
              <div className="grid-3">
                {recommendations.map((rec) => (
                  <article
                    key={rec.specializationCode}
                    className="admin-card"
                    style={
                      rec.rankPosition === 1
                        ? { borderColor: "var(--gold)", borderWidth: 2 }
                        : undefined
                    }
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: 8,
                      }}
                    >
                      <strong style={{ color: "var(--navy)" }}>{rec.specializationName}</strong>
                      <span className={rec.rankPosition === 1 ? "badge badge-gold" : "badge"}>
                        #{rec.rankPosition}
                      </span>
                    </div>
                    <div style={{ display: "grid", gap: 4, fontSize: 12.5 }}>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span style={{ color: "var(--text-muted)" }}>Akademik</span>
                        <strong className="mono">{rec.academicScore.toFixed(2)}</strong>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span style={{ color: "var(--text-muted)" }}>Kompetensi</span>
                        <strong className="mono">{rec.competencyScore.toFixed(2)}</strong>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span style={{ color: "var(--navy)", fontWeight: 700 }}>Kesesuaian</span>
                        <strong className="mono" style={{ color: "var(--navy)" }}>
                          {rec.suitabilityScore.toFixed(2)}%
                        </strong>
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              {activeTrace && (
                <section className="admin-card" style={{ display: "grid", gap: 12 }}>
                  <div className="admin-toolbar">
                    <h2 className="admin-card-title" style={{ margin: 0 }}>
                      Trace Fuzzy Sugeno Orde-0
                    </h2>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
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
                  <FuzzyVisualizer
                    title={activeTrace.specializationName}
                    trace={activeTrace.trace}
                    attemptCount={attemptCount}
                  />
                </section>
              )}
            </>
          )}
        </div>
      )}
      </div>
    </>
  );
}
