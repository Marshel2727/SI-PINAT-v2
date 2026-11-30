"use client";

import type { FuzzyCalculationTrace, OutputFuzzyLabel } from "@/lib/types";

interface Props {
  title: string;
  trace: FuzzyCalculationTrace;
}

const W = 460;
const H = 208;
const PAD_L = 40;
const PAD_R = 26;
const PAD_T = 34;
const PAD_B = 34;
const PW = W - PAD_L - PAD_R;
const PH = H - PAD_T - PAD_B;

const UNM_ANCHORS: ReadonlyArray<[number, string]> = [
  [0, "E"],
  [25, "D"],
  [50, "C"],
  [75, "B"],
  [100, "A"],
];

const OUTPUT_SETS: ReadonlyArray<{
  key: OutputFuzzyLabel;
  short: string;
  color: string;
  pts: Array<[number, number]>;
  labelX: number;
  anchor: "start" | "middle" | "end";
}> = [
  { key: "VERY_LOW", short: "SR", color: "#C2410C", pts: [[0, 1], [25, 0]], labelX: 2, anchor: "start" },
  { key: "LOW", short: "R", color: "#D97706", pts: [[0, 0], [25, 1], [50, 0]], labelX: 25, anchor: "middle" },
  { key: "MEDIUM", short: "S", color: "#6A7FC0", pts: [[25, 0], [50, 1], [75, 0]], labelX: 50, anchor: "middle" },
  { key: "HIGH", short: "T", color: "#1D4ED8", pts: [[50, 0], [75, 1], [100, 0]], labelX: 75, anchor: "middle" },
  { key: "VERY_HIGH", short: "ST", color: "#047857", pts: [[75, 0], [100, 1]], labelX: 98, anchor: "end" },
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

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

function fmtId(value: number, dec: number = 2): string {
  return (Number.isFinite(value) ? value : 0).toFixed(dec).replace(".", ",");
}

export function FuzzyVisualizer({ title, trace }: Props) {
  const curveZ = trace.aggregatedCurve?.z ?? [];
  const curveMu = trace.aggregatedCurve?.mu ?? [];
  const hasCurve = curveZ.length > 0;
  const aggPath = hasCurve
    ? curveZ
        .map((z, idx) => {
          const cmd = idx === 0 ? "M" : "L";
          return `${cmd}${xPos(z).toFixed(1)},${yPos(curveMu[idx] ?? 0).toFixed(1)}`;
        })
        .join(" ")
    : "";

  const firstZ = curveZ[0] ?? 0;
  const lastZ = curveZ[curveZ.length - 1] ?? 100;
  const aggFill = hasCurve
    ? `${aggPath} L${xPos(lastZ).toFixed(1)},${yPos(0).toFixed(1)} L${xPos(firstZ).toFixed(1)},${yPos(0).toFixed(1)} Z`
    : "";

  const acadClamped = clampPercent(trace.academicInput);
  const compClamped = clampPercent(trace.competencyInput);
  const linesOverlap = Math.abs(acadClamped - compClamped) < 1.5;

  const rawAcadX = xPos(acadClamped);
  const rawCompX = xPos(compClamped);
  let acadPillX = Math.max(PAD_L + 8, Math.min(W - PAD_R - 8, rawAcadX));
  let compPillX = Math.max(PAD_L + 8, Math.min(W - PAD_R - 8, rawCompX));
  if (Math.abs(acadPillX - compPillX) < 18) {
    const mid = Math.max(PAD_L + 17, Math.min(W - PAD_R - 17, (acadPillX + compPillX) / 2));
    if (acadClamped <= compClamped) {
      acadPillX = mid - 9;
      compPillX = mid + 9;
    } else {
      compPillX = mid - 9;
      acadPillX = mid + 9;
    }
  }

  const acadDots = [
    trace.memberships.academic.LOW,
    trace.memberships.academic.MEDIUM,
    trace.memberships.academic.HIGH,
  ].filter((mu) => mu > 0.001);

  const compDots = [
    trace.memberships.competency.LOW,
    trace.memberships.competency.MEDIUM,
    trace.memberships.competency.HIGH,
  ].filter((mu) => mu > 0.001);

  const activeOutputSets = new Set(
    trace.ruleActivations.filter((r) => r.alpha > 0).map((r) => r.outputSet)
  );
  const zStarClamped = clampPercent(trace.suitabilityScore);
  const zStarX = xPos(zStarClamped);
  const zBadgeW = 84;
  const zBadgeCx = Math.max(PAD_L + zBadgeW / 2, Math.min(W - PAD_R - zBadgeW / 2, zStarX));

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
                <text x={PAD_L - 6} y={yPos(g) + 3.5} textAnchor="end" fontSize="10" fill="#4C5670">
                  {fmtId(g, 1)}
                </text>
              </g>
            ))}
            {[25, 50, 75, 100].map((v) => (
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
            {/* Solid Axes */}
            <line x1={PAD_L} y1={PAD_T} x2={PAD_L} y2={yPos(0)} stroke="#C5CADB" strokeWidth="1.1" />
            <line x1={PAD_L} y1={yPos(0)} x2={W - PAD_R} y2={yPos(0)} stroke="#C5CADB" strokeWidth="1.1" />

            {UNM_ANCHORS.map(([t, grade]) => (
              <text key={t} x={xPos(t)} y={H - 10} textAnchor="middle" fontSize="9.5" fill="#4C5670">
                {t} ({grade})
              </text>
            ))}

            {/* Label himpunan input */}
            <text x={xPos(2)} y={12} textAnchor="start" fontSize="9.5" fontWeight="700" fill="#A8202A">
              Rendah
            </text>
            <text x={xPos(50)} y={12} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#4B5F9E">
              Sedang
            </text>
            <text x={xPos(98)} y={12} textAnchor="end" fontSize="9.5" fontWeight="700" fill="#011E60">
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
              x1={rawAcadX}
              y1={PAD_T - 3}
              x2={rawAcadX}
              y2={yPos(0)}
              stroke="#011E60"
              strokeWidth="2"
              strokeDasharray={linesOverlap ? "5 3" : "4 2"}
            />
            {/* Crisp Marker: Tes */}
            <line
              x1={rawCompX}
              y1={PAD_T - 3}
              x2={rawCompX}
              y2={yPos(0)}
              stroke="#D99B00"
              strokeWidth="2"
              strokeDasharray={linesOverlap ? "3 5" : "4 2"}
              strokeDashoffset={linesOverlap ? "4" : undefined}
            />

            {/* Intersection Dots */}
            {acadDots.map((mu, idx) => (
              <circle
                key={`adot-${idx}`}
                cx={rawAcadX}
                cy={yPos(mu)}
                r="3.2"
                fill="#011E60"
                stroke="#FFFFFF"
                strokeWidth="1.2"
              />
            ))}
            {compDots.map((mu, idx) => (
              <circle
                key={`cdot-${idx}`}
                cx={rawCompX}
                cy={yPos(mu)}
                r="3.2"
                fill="#D99B00"
                stroke="#FFFFFF"
                strokeWidth="1.2"
              />
            ))}

            {/* Marker Pills A & T */}
            <g>
              <rect x={acadPillX - 8} y={17} width="16" height="13" rx="3" fill="#011E60" />
              <text x={acadPillX} y={26.5} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#FFFFFF">
                A
              </text>
              <rect x={compPillX - 8} y={17} width="16" height="13" rx="3" fill="#C88B00" />
              <text x={compPillX} y={26.5} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#FFFFFF">
                T
              </text>
            </g>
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
              [A] Akademik: {fmtId(trace.academicInput)} (R:{fmtId(trace.memberships.academic.LOW)} | S:{fmtId(trace.memberships.academic.MEDIUM)} | T:{fmtId(trace.memberships.academic.HIGH)})
            </span>
            <span className="mono" style={{ color: "#9C6D00" }}>
              [T] Tes: {fmtId(trace.competencyInput)} (R:{fmtId(trace.memberships.competency.LOW)} | S:{fmtId(trace.memberships.competency.MEDIUM)} | T:{fmtId(trace.memberships.competency.HIGH)})
            </span>
          </div>
        </div>

        {/* Aggregated Output Curve & Centroid Z* (5 Output Sets Simetris) */}
        <div className="card" style={{ padding: 14, background: "#FAF9F6" }}>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--navy)", marginBottom: 6 }}>
            Kurva Agregasi MAX &amp; Titik Centroid (Z* = {fmtId(trace.suitabilityScore)}%)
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
                <text x={PAD_L - 6} y={yPos(g) + 3.5} textAnchor="end" fontSize="10" fill="#4C5670">
                  {fmtId(g, 1)}
                </text>
              </g>
            ))}
            {[25, 50, 75, 100].map((v) => (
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
            {/* Solid Axes */}
            <line x1={PAD_L} y1={PAD_T} x2={PAD_L} y2={yPos(0)} stroke="#C5CADB" strokeWidth="1.1" />
            <line x1={PAD_L} y1={yPos(0)} x2={W - PAD_R} y2={yPos(0)} stroke="#C5CADB" strokeWidth="1.1" />

            {UNM_ANCHORS.map(([t]) => (
              <text key={t} x={xPos(t)} y={H - 10} textAnchor="middle" fontSize="9.5" fill="#4C5670">
                {t}
              </text>
            ))}

            {/* 5 Himpunan Output Simetris di Latar Belakang */}
            {OUTPUT_SETS.map((setDef) => {
              const isActive = activeOutputSets.has(setDef.key);
              return (
                <g key={setDef.key}>
                  <polyline
                    fill="none"
                    stroke={setDef.color}
                    strokeWidth={isActive ? "1.35" : "1.05"}
                    strokeDasharray="3 3"
                    opacity={isActive ? "0.8" : "0.4"}
                    points={pointsAttr(setDef.pts)}
                  />
                  <text
                    x={xPos(setDef.labelX)}
                    y={12}
                    textAnchor={setDef.anchor}
                    fontSize="9.5"
                    fontWeight={isActive ? "800" : "600"}
                    fill={isActive ? setDef.color : "#7B86A3"}
                  >
                    {setDef.short}
                  </text>
                </g>
              );
            })}

            {hasCurve && (
              <>
                <path d={aggFill} fill="rgba(106, 127, 192, 0.34)" />
                <path d={aggPath} fill="none" stroke="#011E60" strokeWidth="2.2" />
              </>
            )}

            {/* Bold Gold Centroid Line, Dot & Adaptive Pill */}
            <line
              x1={zStarX}
              y1={30}
              x2={zStarX}
              y2={yPos(0)}
              stroke="#D99B00"
              strokeWidth="2.4"
            />
            <circle
              className="centroid-dot"
              cx={zStarX}
              cy={yPos(0)}
              r="4.2"
              fill="#F7B700"
              stroke="#011E60"
              strokeWidth="1.5"
            />
            <rect
              x={zBadgeCx - zBadgeW / 2}
              y={16}
              width={zBadgeW}
              height="14"
              rx="3"
              fill="#C88B00"
            />
            <text
              x={zBadgeCx}
              y={26}
              textAnchor="middle"
              fontSize="8.5"
              fontWeight="700"
              fill="#FFFFFF"
            >
              Z* = {fmtId(trace.suitabilityScore)}%
            </text>
          </svg>
          <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 6 }}>
            SR [0,0,25] · R [0,25,50] · S [25,50,75] · T [50,75,100] · ST [75,100,100]
          </div>
          <div className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4 }}>
            Z* = Σ(z·μ(z)) / Σμ(z) = {fmtId(trace.centroidNumerator)} / {fmtId(trace.centroidDenominator)} ={" "}
            <strong style={{ color: "var(--navy)" }}>{fmtId(trace.suitabilityScore)}%</strong>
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
                  <td className="mono">{fmtId(r.academicDegree)}</td>
                  <td className="mono">{fmtId(r.competencyDegree)}</td>
                  <td className="mono"><strong>{fmtId(r.alpha)}</strong></td>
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
