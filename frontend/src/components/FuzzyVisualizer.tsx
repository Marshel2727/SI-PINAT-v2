"use client";

import type { FuzzyCalculationTrace, OutputFuzzyLabel } from "@/lib/types";

interface Props {
  title: string;
  trace: FuzzyCalculationTrace;
}

const W = 460;
const H = 188;
const PAD_L = 36;
const PAD_R = 16;
const PAD_T = 22;
const PAD_B = 28;
const PW = W - PAD_L - PAD_R;
const PH = H - PAD_T - PAD_B;

const UNM_TICKS = [0, 25, 50, 75, 100] as const;

const OUTPUT_SETS: ReadonlyArray<{
  key: OutputFuzzyLabel;
  short: string;
  pts: Array<[number, number]>;
  labelX: number;
  anchor: "start" | "middle" | "end";
}> = [
  { key: "VERY_LOW", short: "SR", pts: [[0, 1], [25, 0]], labelX: 2, anchor: "start" },
  { key: "LOW", short: "R", pts: [[0, 0], [25, 1], [50, 0]], labelX: 25, anchor: "middle" },
  { key: "MEDIUM", short: "S", pts: [[25, 0], [50, 1], [75, 0]], labelX: 50, anchor: "middle" },
  { key: "HIGH", short: "T", pts: [[50, 0], [75, 1], [100, 0]], labelX: 75, anchor: "middle" },
  { key: "VERY_HIGH", short: "ST", pts: [[75, 0], [100, 1]], labelX: 98, anchor: "end" },
];

const OUTPUT_BADGE_META: Record<
  OutputFuzzyLabel,
  { short: string; label: string; className: string }
> = {
  VERY_LOW: { short: "SR", label: "Sangat Rendah", className: "badge badge-danger" },
  LOW: { short: "R", label: "Rendah", className: "badge" },
  MEDIUM: { short: "S", label: "Sedang", className: "badge" },
  HIGH: { short: "T", label: "Tinggi", className: "badge badge-success" },
  VERY_HIGH: { short: "ST", label: "Sangat Tinggi", className: "badge badge-gold" },
};

const xPos = (v: number) => PAD_L + (v / 100) * PW;
const yPos = (mu: number) => PAD_T + (1 - mu) * PH;

function pointsAttr(pts: Array<[number, number]>): string {
  return pts.map(([x, y]) => `${xPos(x).toFixed(1)},${yPos(y).toFixed(1)}`).join(" ");
}

export function FuzzyVisualizer({ title, trace }: Props) {
  const hasCurve = trace.aggregatedCurve.z.length > 0;
  const aggPath = hasCurve
    ? trace.aggregatedCurve.z
        .map((z, idx) => {
          const cmd = idx === 0 ? "M" : "L";
          return `${cmd}${xPos(z).toFixed(1)},${yPos(trace.aggregatedCurve.mu[idx] ?? 0).toFixed(1)}`;
        })
        .join(" ")
    : "";

  const aggFill = hasCurve
    ? `${aggPath} L${xPos(100).toFixed(1)},${yPos(0).toFixed(1)} L${xPos(0).toFixed(1)},${yPos(0).toFixed(1)} Z`
    : "";

  return (
    <div key={title} className="fuzzy-stage" style={{ display: "grid", gap: 16 }}>
      <div className="grid-2">
        {/* Input Fuzzy Sets & Crisp Markers (Segitiga UNM 0-50-100) */}
        <div className="card" style={{ padding: 14, background: "#FAF9F6" }}>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--navy)", marginBottom: 6 }}>
            Fungsi Keanggotaan Input ({title})
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }}>
            {[0, 0.5, 1].map((g) => (
              <g key={g}>
                <line
                  x1={PAD_L}
                  y1={yPos(g)}
                  x2={W - PAD_R}
                  y2={yPos(g)}
                  stroke="#E2E0D8"
                  strokeDasharray="3 3"
                />
                <text x={PAD_L - 6} y={yPos(g) + 4} textAnchor="end" fontSize="10" fill="#4C5670">
                  {g.toFixed(1)}
                </text>
              </g>
            ))}
            {[25, 50, 75].map((v) => (
              <line
                key={v}
                x1={xPos(v)}
                y1={PAD_T}
                x2={xPos(v)}
                y2={yPos(0)}
                stroke="#EDEBE4"
                strokeDasharray="2 3"
              />
            ))}
            {UNM_TICKS.map((t) => (
              <text key={t} x={xPos(t)} y={H - 8} textAnchor="middle" fontSize="10" fill="#4C5670">
                {t}
              </text>
            ))}

            {/* Label himpunan input */}
            <text x={xPos(2)} y={13} textAnchor="start" fontSize="9.5" fontWeight="700" fill="#A8202A">
              Rendah
            </text>
            <text x={xPos(50)} y={13} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#4B5F9E">
              Sedang
            </text>
            <text x={xPos(98)} y={13} textAnchor="end" fontSize="9.5" fontWeight="700" fill="#011E60">
              Tinggi
            </text>

            {/* Rendah [0, 0, 50] */}
            <polyline
              fill="none"
              stroke="#A8202A"
              strokeWidth="2"
              points={pointsAttr([[0, 1], [50, 0], [100, 0]])}
            />
            {/* Sedang [0, 50, 100] */}
            <polyline
              fill="none"
              stroke="#6A7FC0"
              strokeWidth="2"
              points={pointsAttr([[0, 0], [50, 1], [100, 0]])}
            />
            {/* Tinggi [50, 100, 100] */}
            <polyline
              fill="none"
              stroke="#011E60"
              strokeWidth="2"
              points={pointsAttr([[0, 0], [50, 0], [100, 1]])}
            />

            {/* Crisp Marker: Akademik */}
            <line
              x1={xPos(trace.academicInput)}
              y1={PAD_T}
              x2={xPos(trace.academicInput)}
              y2={yPos(0)}
              stroke="#011E60"
              strokeWidth="2"
              strokeDasharray="4 2"
            />
            {/* Crisp Marker: Tes */}
            <line
              x1={xPos(trace.competencyInput)}
              y1={PAD_T}
              x2={xPos(trace.competencyInput)}
              y2={yPos(0)}
              stroke="#D99B00"
              strokeWidth="2"
              strokeDasharray="4 2"
            />
          </svg>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", fontSize: 11, marginTop: 6 }}>
            <span className="mono" style={{ color: "#A8202A", fontWeight: 600 }}>
              Rendah [0,0,50]
            </span>
            <span className="mono" style={{ color: "#4B5F9E", fontWeight: 600 }}>
              Sedang [0,50,100]
            </span>
            <span className="mono" style={{ color: "#011E60", fontWeight: 600 }}>
              Tinggi [50,100,100]
            </span>
          </div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 11.5, marginTop: 4 }}>
            <span className="mono" style={{ color: "#011E60" }}>
              -- Akademik: {trace.academicInput.toFixed(2)} (R:{trace.memberships.academic.LOW.toFixed(2)} | S:{trace.memberships.academic.MEDIUM.toFixed(2)} | T:{trace.memberships.academic.HIGH.toFixed(2)})
            </span>
            <span className="mono" style={{ color: "#9C6D00" }}>
              -- Tes: {trace.competencyInput.toFixed(2)} (R:{trace.memberships.competency.LOW.toFixed(2)} | S:{trace.memberships.competency.MEDIUM.toFixed(2)} | T:{trace.memberships.competency.HIGH.toFixed(2)})
            </span>
          </div>
        </div>

        {/* Aggregated Output Curve & Centroid Z* (5 Output Sets Simetris) */}
        <div className="card" style={{ padding: 14, background: "#FAF9F6" }}>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--navy)", marginBottom: 6 }}>
            Kurva Agregasi MAX &amp; Titik Centroid (Z* = {trace.suitabilityScore.toFixed(2)}%)
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }}>
            {[0, 0.5, 1].map((g) => (
              <g key={g}>
                <line
                  x1={PAD_L}
                  y1={yPos(g)}
                  x2={W - PAD_R}
                  y2={yPos(g)}
                  stroke="#E2E0D8"
                  strokeDasharray="3 3"
                />
                <text x={PAD_L - 6} y={yPos(g) + 4} textAnchor="end" fontSize="10" fill="#4C5670">
                  {g.toFixed(1)}
                </text>
              </g>
            ))}
            {UNM_TICKS.map((t) => (
              <text key={t} x={xPos(t)} y={H - 8} textAnchor="middle" fontSize="10" fill="#4C5670">
                {t}
              </text>
            ))}

            {/* 5 Himpunan Output Simetris di Latar Belakang */}
            {OUTPUT_SETS.map((setDef) => (
              <g key={setDef.key}>
                <polyline
                  fill="none"
                  stroke="#9AA5C2"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                  opacity="0.75"
                  points={pointsAttr(setDef.pts)}
                />
                <text
                  x={xPos(setDef.labelX)}
                  y={13}
                  textAnchor={setDef.anchor}
                  fontSize="9.5"
                  fontWeight="700"
                  fill="#6A7FC0"
                >
                  {setDef.short}
                </text>
              </g>
            ))}

            {hasCurve && (
              <>
                <path d={aggFill} fill="rgba(106, 127, 192, 0.34)" />
                <path d={aggPath} fill="none" stroke="#011E60" strokeWidth="2.2" />
              </>
            )}
            <line
              x1={xPos(trace.suitabilityScore)}
              y1={PAD_T}
              x2={xPos(trace.suitabilityScore)}
              y2={yPos(0)}
              stroke="#D99B00"
              strokeWidth="2.6"
            />
            <circle className="centroid-dot" cx={xPos(trace.suitabilityScore)} cy={yPos(0)} r="4" fill="#F7B700" stroke="#011E60" />
          </svg>
          <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 6 }}>
            SR [0,0,25] · R [0,25,50] · S [25,50,75] · T [50,75,100] · ST [75,100,100]
          </div>
          <div className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4 }}>
            Z* = Σ(z·μ(z)) / Σμ(z) = {trace.centroidNumerator.toFixed(2)} / {trace.centroidDenominator.toFixed(2)} ={" "}
            <strong style={{ color: "var(--navy)" }}>{trace.suitabilityScore.toFixed(2)}%</strong>
          </div>
        </div>
      </div>

      {/* 9 Rule Base Table */}
      <div
        className="table-wrap table-responsive-wrap"
        tabIndex={0}
        role="region"
        aria-label="Tabel evaluasi 9 aturan Fuzzy Mamdani"
      >
        <table className="data-table table-fuzzy-rules">
          <thead>
            <tr>
              <th>Kode</th>
              <th>Aturan IF–THEN</th>
              <th>μ Akademik</th>
              <th>μ Tes</th>
              <th>α-predikat (MIN)</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {trace.ruleActivations.map((r) => {
              const active = r.alpha > 0;
              const outMeta = OUTPUT_BADGE_META[r.outputSet] ?? {
                short: r.outputSet,
                label: r.outputSet,
                className: "badge",
              };
              return (
                <tr key={r.ruleCode} style={active ? { background: "#FEF7DC" } : undefined}>
                  <td className="mono"><strong>{r.ruleCode}</strong></td>
                  <td>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        flexWrap: "wrap",
                      }}
                    >
                      <span>{r.description}</span>
                      <span className={outMeta.className} title={`${r.outputSet} (${outMeta.label})`}>
                        {outMeta.short} ({outMeta.label})
                      </span>
                    </div>
                  </td>
                  <td className="mono">{r.academicDegree.toFixed(2)}</td>
                  <td className="mono">{r.competencyDegree.toFixed(2)}</td>
                  <td className="mono"><strong>{r.alpha.toFixed(2)}</strong></td>
                  <td>
                    <span className={active ? "badge badge-gold" : "badge"}>
                      {active ? "Aktif" : "0"}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
