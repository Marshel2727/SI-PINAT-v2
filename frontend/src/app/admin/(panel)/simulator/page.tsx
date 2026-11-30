"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import dynamic from "next/dynamic";
import { Play, RotateCcw } from "lucide-react";
import { adminFetch, AdminApiError, preferenceStatusLabel } from "@/lib/adminApi";
import type { AdminSimulatorResult } from "@/lib/adminTypes";
import {
  onFieldBlur,
  onFieldInput,
  onFieldInvalid,
  validateAdminForm,
} from "@/lib/adminValidation";
import { SPECIALIZATIONS, type SpecializationCode } from "@/lib/curriculum";

const FuzzyVisualizer = dynamic(() =>
  import("@/components/FuzzyVisualizer").then((m) => m.FuzzyVisualizer)
);

interface TrackFormState {
  academic: string;
  competency: string;
}

const DEFAULT_TRACKS: Record<SpecializationCode, TrackFormState> = {
  "ES-01": { academic: "82", competency: "80" },
  "SC-02": { academic: "88", competency: "85" },
  "JDF-03": { academic: "75", competency: "70" },
};

export default function AdminSimulatorPage() {
  const [tracks, setTracks] = useState<Record<SpecializationCode, TrackFormState>>(DEFAULT_TRACKS);
  const [preferredCode, setPreferredCode] = useState<SpecializationCode | "">("ES-01");
  const [selectedTraceCode, setSelectedTraceCode] = useState<SpecializationCode>("SC-02");

  const [result, setResult] = useState<AdminSimulatorResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const runSimulation = useCallback(
    async (
      currentTracks: Record<SpecializationCode, TrackFormState>,
      pref: SpecializationCode | ""
    ) => {
      const payloadTracks = SPECIALIZATIONS.map((sp) => ({
        specializationCode: sp.code,
        academicScore: Number(currentTracks[sp.code].academic),
        competencyScore: Number(currentTracks[sp.code].competency),
      }));

      const allValid = payloadTracks.every(
        (t) =>
          Number.isFinite(t.academicScore) &&
          t.academicScore >= 0 &&
          t.academicScore <= 100 &&
          Number.isFinite(t.competencyScore) &&
          t.competencyScore >= 0 &&
          t.competencyScore <= 100
      );
      if (!allValid) return;

      setBusy(true);
      setErrorMsg(null);
      try {
        const res = await adminFetch<AdminSimulatorResult>("/simulator", {
          method: "POST",
          body: JSON.stringify({
            tracks: payloadTracks,
            preferredCode: pref || null,
          }),
        });
        setResult(res);
        if (res.recommendations[0]) {
          setSelectedTraceCode((prev) =>
            res.recommendations.some((r) => r.specializationCode === prev)
              ? prev
              : res.recommendations[0].specializationCode
          );
        }
      } catch (err) {
        setErrorMsg(
          err instanceof AdminApiError ? err.message : "Gagal menjalankan simulasi."
        );
      } finally {
        setBusy(false);
      }
    },
    []
  );

  useEffect(() => {
    void runSimulation(DEFAULT_TRACKS, "ES-01");
  }, [runSimulation]);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!validateAdminForm(e.currentTarget)) return;
    void runSimulation(tracks, preferredCode);
  }

  function handleReset() {
    setTracks(DEFAULT_TRACKS);
    setPreferredCode("ES-01");
    void runSimulation(DEFAULT_TRACKS, "ES-01");
  }

  function updateTrackScore(
    code: SpecializationCode,
    field: "academic" | "competency",
    value: string
  ) {
    setTracks((prev) => ({
      ...prev,
      [code]: {
        ...prev[code],
        [field]: value,
      },
    }));
  }

  const activeTrace =
    result?.recommendations.find((r) => r.specializationCode === selectedTraceCode) ??
    result?.recommendations[0];

  return (
    <>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Simulator Fuzzy Sugeno Orde-0</h1>
          <p className="admin-page-sub">
            Kurva Input Segitiga UNM (0–50–100) · 5 Konstanta SINGLETON (0, 25, 50, 75, 100) ·
            Weighted Average (Z*) · Rentang 0,00%–100,00%
          </p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={handleReset}>
          <RotateCcw size={14} aria-hidden="true" />
          <span>Reset Default</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="admin-card" style={{ display: "grid", gap: 14 }}>
        <div className="grid-3">
          {SPECIALIZATIONS.map((sp) => (
            <fieldset
              key={sp.code}
              style={{
                border: "1px solid var(--border)",
                borderRadius: 8,
                padding: 12,
                margin: 0,
                display: "grid",
                gap: 10,
              }}
            >
              <legend
                style={{
                  padding: "0 6px",
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: "var(--navy)",
                }}
              >
                {sp.name} ({sp.code})
              </legend>

              <div className="admin-field">
                <label htmlFor={`acad-${sp.code}`}>Skor Akademik (0–100)</label>
                <input
                  id={`acad-${sp.code}`}
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  required
                  value={tracks[sp.code].academic}
                  onChange={(e) => updateTrackScore(sp.code, "academic", e.target.value)}
                  onInvalid={onFieldInvalid}
                  onBlur={onFieldBlur}
                  onInput={onFieldInput}
                />
                <span className="admin-field-error">Nilai harus antara 0 hingga 100.</span>
              </div>

              <div className="admin-field">
                <label htmlFor={`comp-${sp.code}`}>Skor Kompetensi Tes (0–100)</label>
                <input
                  id={`comp-${sp.code}`}
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  required
                  value={tracks[sp.code].competency}
                  onChange={(e) => updateTrackScore(sp.code, "competency", e.target.value)}
                  onInvalid={onFieldInvalid}
                  onBlur={onFieldBlur}
                  onInput={onFieldInput}
                />
                <span className="admin-field-error">Nilai harus antara 0 hingga 100.</span>
              </div>
            </fieldset>
          ))}
        </div>

        <div className="admin-toolbar">
          <div className="admin-field" style={{ minWidth: 240, maxWidth: 320 }}>
            <label htmlFor="sim-pref">Preferensi Awal Mahasiswa</label>
            <select
              id="sim-pref"
              value={preferredCode}
              onChange={(e) => setPreferredCode(e.target.value as SpecializationCode | "")}
            >
              <option value="">Tanpa Preferensi</option>
              {SPECIALIZATIONS.map((sp) => (
                <option key={sp.code} value={sp.code}>
                  {sp.name} ({sp.code})
                </option>
              ))}
            </select>
          </div>

          <button type="submit" className="btn btn-primary" disabled={busy}>
            <Play size={14} aria-hidden="true" />
            <span>{busy ? "Menghitung…" : "Hitung Simulasi"}</span>
          </button>
        </div>

        {errorMsg && (
          <div className="notice notice-danger" role="alert">
            {errorMsg}
          </div>
        )}
      </form>

      {result && (
        <>
          <div className={result.hasTie ? "notice notice-gold" : "notice"}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
              <span>
                <strong>Peringkat #1:</strong>{" "}
                <span className="mono">{result.topCodes.join(", ")}</span>{" "}
                {result.hasTie && <span className="badge badge-gold">Skor Seri</span>}
              </span>
              <span>
                <strong>Preferensi:</strong> {preferenceStatusLabel(result.preferenceStatus)}
                {result.gapToTop !== null && (
                  <span className="mono"> (selisih {result.gapToTop.toFixed(2)} poin)</span>
                )}
              </span>
            </div>
          </div>

          <div className="grid-3">
            {result.recommendations.map((rec) => (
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
                <div>
                  <h2 className="admin-card-title" style={{ margin: 0 }}>
                    Visualisasi Kurva Input, Singleton Output &amp; 9 Aturan Sugeno Orde-0
                  </h2>
                  <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "var(--text-muted)" }}>
                    Evaluasi 9 aturan MIN terhadap 5 konstanta SINGLETON dan agregasi Weighted
                    Average (Z*)
                  </p>
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {result.recommendations.map((rec) => (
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
              <FuzzyVisualizer title={activeTrace.specializationName} trace={activeTrace.trace} />
            </section>
          )}
        </>
      )}
    </>
  );
}
