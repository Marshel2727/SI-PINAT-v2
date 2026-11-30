"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { BookOpen, HelpCircle, Sliders } from "lucide-react";
import { adminFetch, AdminApiError } from "@/lib/adminApi";
import type { AdminReferenceFuzzySet, AdminReferencePayload } from "@/lib/adminTypes";
import { SPECIALIZATION_MAP } from "@/lib/curriculum";

const COURSE_TRACK_CODES = ["ES-01", "SC-02", "JDF-03"] as const;

const OUTPUT_BADGE_MAP: Record<string, { label: string; badgeClass: string }> = {
  VERY_LOW: { label: "SR (Sangat Rendah)", badgeClass: "badge badge-danger" },
  LOW: { label: "R (Rendah)", badgeClass: "badge admin-badge-muted" },
  MEDIUM: { label: "S (Sedang)", badgeClass: "badge" },
  HIGH: { label: "T (Tinggi)", badgeClass: "badge badge-success" },
  VERY_HIGH: { label: "ST (Sangat Tinggi)", badgeClass: "badge badge-gold" },
};

function FuzzySetTableCard({
  headingId,
  title,
  subtitle,
  sets,
  emptyMessage,
}: {
  headingId: string;
  title: string;
  subtitle: string;
  sets: AdminReferenceFuzzySet[];
  emptyMessage: string;
}) {
  return (
    <section className="admin-card" style={{ display: "grid", gap: 10 }}>
      <div>
        <h2 id={headingId} className="admin-card-title" style={{ margin: 0 }}>
          {title}
        </h2>
        <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "var(--text-muted)" }}>
          {subtitle}
        </p>
      </div>
      <div
        className="admin-table-wrap"
        tabIndex={0}
        role="region"
        aria-labelledby={headingId}
      >
        <table className="admin-table">
          <thead>
            <tr>
              <th>Kode</th>
              <th>Label</th>
              <th>Bentuk Kurva</th>
              <th>Titik Parameter</th>
            </tr>
          </thead>
          <tbody>
            {sets.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  data-label="Info"
                  style={{ textAlign: "center", color: "var(--text-muted)" }}
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              sets.map((fs) => (
                <tr key={fs.code}>
                  <td data-label="Kode" className="mono">
                    <strong>{fs.code}</strong>
                  </td>
                  <td data-label="Label">{fs.labelId}</td>
                  <td data-label="Bentuk Kurva" className="mono">
                    {fs.shape}
                  </td>
                  <td data-label="Titik Parameter" className="mono">
                    [{fs.points.join(", ")}]
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function AdminReferencePage() {
  const coursesHeadingId = useId();
  const questionsHeadingId = useId();
  const inputSetsHeadingId = useId();
  const outputSetsHeadingId = useId();
  const rulesHeadingId = useId();

  const [data, setData] = useState<AdminReferencePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [tab, setTab] = useState<"courses" | "questions" | "fuzzy">("courses");
  const [courseQuery, setCourseQuery] = useState("");
  const [specFilter, setSpecFilter] = useState("");

  useEffect(() => {
    let cancelled = false;
    adminFetch<AdminReferencePayload>("/reference")
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(
            err instanceof AdminApiError ? err.message : "Gagal memuat data referensi."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredCourses = useMemo(() => {
    if (!data) return [];
    const q = courseQuery.trim().toLowerCase();
    if (!q) return data.courses;
    return data.courses.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        `s${c.semester}` === q
    );
  }, [data, courseQuery]);

  const filteredQuestions = useMemo(() => {
    if (!data) return [];
    if (!specFilter) return data.questions;
    return data.questions.filter((q) => q.specializationCode === specFilter);
  }, [data, specFilter]);

  if (loading) {
    return (
      <div className="admin-card">
        <span style={{ color: "var(--text-muted)" }}>Memuat basis referensi…</span>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="notice notice-danger" role="alert">
        {errorMsg || "Referensi tidak tersedia."}
      </div>
    );
  }

  return (
    <>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Referensi Sistem</h1>
          <p className="admin-page-sub">
            Model B+ (Opsi 1) · {data.courses.length} mata kuliah · {data.questions.length} soal
            tes · {data.fuzzyRules.length} aturan Fuzzy Mamdani
          </p>
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label="Kategori referensi" style={{ marginBottom: 0 }}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "courses"}
          className={`tab-btn ${tab === "courses" ? "active" : ""}`}
          onClick={() => setTab("courses")}
        >
          <BookOpen size={14} style={{ verticalAlign: "text-bottom", marginRight: 5 }} />
          Mata Kuliah ({data.courses.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "questions"}
          className={`tab-btn ${tab === "questions" ? "active" : ""}`}
          onClick={() => setTab("questions")}
        >
          <HelpCircle size={14} style={{ verticalAlign: "text-bottom", marginRight: 5 }} />
          Soal Tes ({data.questions.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "fuzzy"}
          className={`tab-btn ${tab === "fuzzy" ? "active" : ""}`}
          onClick={() => setTab("fuzzy")}
        >
          <Sliders size={14} style={{ verticalAlign: "text-bottom", marginRight: 5 }} />
          Aturan &amp; Himpunan Fuzzy
        </button>
      </div>

      {tab === "courses" && (
        <section className="admin-card" style={{ display: "grid", gap: 10 }}>
          <div className="admin-toolbar">
            <div>
              <h2 id={coursesHeadingId} className="admin-card-title" style={{ margin: 0 }}>
                32 Mata Kuliah &amp; Bobot Peminatan
              </h2>
              <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "var(--text-muted)" }}>
                Model B+ (Opsi 1): <strong>5 MK ES</strong> · <strong>8 MK SC</strong> ·{" "}
                <strong>5 MK JDF</strong> · <strong>14 MK Umum/Fondasi = 0.0</strong>
              </p>
            </div>
            <input
              type="text"
              className="admin-filter-search"
              placeholder="Cari kode / nama MK…"
              aria-label="Cari mata kuliah referensi"
              value={courseQuery}
              onChange={(e) => setCourseQuery(e.target.value)}
              style={{
                minHeight: 34,
                padding: "5px 10px",
                border: "1px solid var(--border-strong)",
                borderRadius: 6,
              }}
            />
          </div>

          <div
            className="admin-table-wrap"
            tabIndex={0}
            role="region"
            aria-labelledby={coursesHeadingId}
          >
            <table className="admin-table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Sem</th>
                  <th>Kode</th>
                  <th>Mata Kuliah</th>
                  <th>SKS</th>
                  {COURSE_TRACK_CODES.map((code) => (
                    <th key={code}>{code}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredCourses.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      data-label="Info"
                      style={{ textAlign: "center", color: "var(--text-muted)" }}
                    >
                      Tidak ada mata kuliah yang sesuai pencarian.
                    </td>
                  </tr>
                ) : (
                  filteredCourses.map((c) => (
                    <tr key={c.code}>
                      <td data-label="No" className="mono">
                        {String(c.no).padStart(2, "0")}
                      </td>
                      <td data-label="Sem" className="mono">
                        S{c.semester}
                      </td>
                      <td data-label="Kode" className="mono">
                        {c.code}
                      </td>
                      <td data-label="Mata Kuliah">
                        <strong>{c.name}</strong>
                      </td>
                      <td data-label="SKS" className="mono">
                        {c.credits}
                      </td>
                      {COURSE_TRACK_CODES.map((code) => {
                        const weight = c.weights[code] ?? 0;
                        return (
                          <td key={code} data-label={code} className="mono">
                            {weight > 0 ? (
                              <span className="badge badge-gold mono">{weight.toFixed(1)}</span>
                            ) : (
                              <span style={{ color: "var(--text-muted)" }}>0.0</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "questions" && (
        <section className="admin-card" style={{ display: "grid", gap: 10 }}>
          <div className="admin-toolbar">
            <h2 id={questionsHeadingId} className="admin-card-title" style={{ margin: 0 }}>
              Bank Soal Tes Kompetensi ({filteredQuestions.length})
            </h2>
            <select
              aria-label="Filter peminatan soal"
              value={specFilter}
              onChange={(e) => setSpecFilter(e.target.value)}
              style={{
                width: "auto",
                minHeight: 34,
                padding: "5px 10px",
                border: "1px solid var(--border-strong)",
                borderRadius: 6,
              }}
            >
              <option value="">Semua Peminatan</option>
              {data.specializations.map((sp) => (
                <option key={sp.code} value={sp.code}>
                  {sp.code} — {sp.shortName}
                </option>
              ))}
            </select>
          </div>

          <div
            className="admin-table-wrap"
            tabIndex={0}
            role="region"
            aria-labelledby={questionsHeadingId}
          >
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Peminatan</th>
                  <th>Pertanyaan &amp; Opsi</th>
                  <th>Kunci</th>
                </tr>
              </thead>
              <tbody>
                {filteredQuestions.map((q) => (
                  <tr key={q.code}>
                    <td data-label="Kode" className="mono">
                      <strong>{q.code}</strong>
                    </td>
                    <td data-label="Peminatan">
                      <span className="badge">
                        {SPECIALIZATION_MAP[q.specializationCode]?.shortName ??
                          q.specializationCode}
                      </span>
                    </td>
                    <td data-label="Pertanyaan & Opsi">
                      <div style={{ fontWeight: 600, marginBottom: 4 }}>{q.prompt}</div>
                      <details className="admin-details">
                        <summary>Lihat Opsi (A–D)</summary>
                        <ol type="A" style={{ margin: "4px 0 0 18px", padding: 0, display: "grid", gap: 2 }}>
                          {q.options.map((opt, idx) => (
                            <li
                              key={idx}
                              style={
                                idx === q.correctIndex
                                  ? { fontWeight: 700, color: "var(--success)" }
                                  : undefined
                              }
                            >
                              {opt}
                            </li>
                          ))}
                        </ol>
                      </details>
                    </td>
                    <td data-label="Kunci">
                      <span className="badge badge-success mono">{q.correctLetter}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "fuzzy" && (
        <div style={{ display: "grid", gap: 14 }}>
          <FuzzySetTableCard
            headingId={inputSetsHeadingId}
            title="Himpunan Fuzzy Input — Segitiga UNM (0–50–100)"
            subtitle={`${data.fuzzySets.length} himpunan input untuk Skor Akademik & Tes Kompetensi (partisi Ruspini)`}
            sets={data.fuzzySets}
            emptyMessage="Belum ada data himpunan fuzzy input."
          />

          <FuzzySetTableCard
            headingId={outputSetsHeadingId}
            title="Himpunan Fuzzy Output — 5 Tingkatan Simetris (0–100%)"
            subtitle={`${(data.outputFuzzySets ?? []).length} himpunan output kesesuaian jalur untuk defuzzifikasi Centroid (rentang teoretis 8,33%–91,67%)`}
            sets={data.outputFuzzySets ?? []}
            emptyMessage="Data himpunan fuzzy output belum tersedia."
          />

          <section className="admin-card" style={{ display: "grid", gap: 10 }}>
            <h2 id={rulesHeadingId} className="admin-card-title" style={{ margin: 0 }}>
              9 Aturan Inferensi Mamdani (MIN–MAX)
            </h2>
            <div
              className="admin-table-wrap"
              tabIndex={0}
              role="region"
              aria-labelledby={rulesHeadingId}
            >
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Kode</th>
                    <th>Akademik</th>
                    <th>Kompetensi</th>
                    <th>Output</th>
                    <th>Aturan IF–THEN</th>
                  </tr>
                </thead>
                <tbody>
                  {data.fuzzyRules.map((rule) => {
                    const outMeta = OUTPUT_BADGE_MAP[rule.output] ?? {
                      label: rule.output,
                      badgeClass: "badge badge-gold",
                    };
                    return (
                      <tr key={rule.code}>
                        <td data-label="Kode" className="mono">
                          <strong>{rule.code}</strong>
                        </td>
                        <td data-label="Akademik">
                          <span className="badge">{rule.academic}</span>
                        </td>
                        <td data-label="Kompetensi">
                          <span className="badge">{rule.competency}</span>
                        </td>
                        <td data-label="Output">
                          <span
                            className={outMeta.badgeClass}
                            title={rule.output}
                            style={rule.output === "VERY_HIGH" ? { fontWeight: 700 } : undefined}
                          >
                            {outMeta.label}
                          </span>
                        </td>
                        <td data-label="Aturan IF–THEN">{rule.description}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
