"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { BookOpen, HelpCircle, Sliders } from "lucide-react";
import { adminFetch, AdminApiError } from "@/lib/adminApi";
import type { AdminReferencePayload } from "@/lib/adminTypes";
import { SPECIALIZATION_MAP } from "@/lib/curriculum";

export default function AdminReferencePage() {
  const coursesHeadingId = useId();
  const questionsHeadingId = useId();
  const setsHeadingId = useId();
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
            {data.courses.length} mata kuliah · {data.questions.length} soal tes ·{" "}
            {data.fuzzyRules.length} aturan Fuzzy Mamdani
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
            <h2 id={coursesHeadingId} className="admin-card-title" style={{ margin: 0 }}>
              32 Mata Kuliah &amp; Bobot Peminatan
            </h2>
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
                  <th>ES-01</th>
                  <th>SC-02</th>
                  <th>JDF-03</th>
                </tr>
              </thead>
              <tbody>
                {filteredCourses.map((c) => (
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
                    <td data-label="ES-01" className="mono">
                      {(c.weights["ES-01"] ?? 0).toFixed(1)}
                    </td>
                    <td data-label="SC-02" className="mono">
                      {(c.weights["SC-02"] ?? 0).toFixed(1)}
                    </td>
                    <td data-label="JDF-03" className="mono">
                      {(c.weights["JDF-03"] ?? 0).toFixed(1)}
                    </td>
                  </tr>
                ))}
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
          <section className="admin-card" style={{ display: "grid", gap: 10 }}>
            <h2 id={setsHeadingId} className="admin-card-title" style={{ margin: 0 }}>
              Himpunan Fuzzy Input &amp; Output (0–100)
            </h2>
            <div
              className="admin-table-wrap"
              tabIndex={0}
              role="region"
              aria-labelledby={setsHeadingId}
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
                  {data.fuzzySets.map((fs) => (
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
                  ))}
                </tbody>
              </table>
            </div>
          </section>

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
                  {data.fuzzyRules.map((rule) => (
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
                        <span className="badge badge-gold">{rule.output}</span>
                      </td>
                      <td data-label="Aturan IF–THEN">{rule.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
