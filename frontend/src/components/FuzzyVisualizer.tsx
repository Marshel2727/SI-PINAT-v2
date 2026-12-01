"use client";

import type { FuzzyCalculationTrace, OutputFuzzyLabel } from "@/lib/types";

interface Props {
  title: string;
  trace: FuzzyCalculationTrace;
  attemptCount?: number;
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

const SINGLETON_DEFS: ReadonlyArray<{
  code: OutputFuzzyLabel;
  short: string;
  labelId: string;
  z: number;
  badgeClass: string;
}> = [
  { code: "VERY_LOW", short: "SR", labelId: "Sangat Rendah", z: 0, badgeClass: "badge badge-danger" },
  { code: "LOW", short: "R", labelId: "Rendah", z: 25, badgeClass: "badge" },
  { code: "MEDIUM", short: "S", labelId: "Sedang", z: 50, badgeClass: "badge" },
  { code: "HIGH", short: "T", labelId: "Tinggi", z: 75, badgeClass: "badge badge-success" },
  { code: "VERY_HIGH", short: "ST", labelId: "Sangat Tinggi", z: 100, badgeClass: "badge badge-gold" },
];

const SINGLETON_BY_CODE = Object.fromEntries(
  SINGLETON_DEFS.map((item) => [item.code, item])
) as Record<OutputFuzzyLabel, (typeof SINGLETON_DEFS)[number]>;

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

export function FuzzyVisualizer({ title, trace, attemptCount }: Props) {
  const providedByCode = new Map(
    (trace.singletons ?? []).map((item) => [item.code, item])
  );
  const groupedFromRules = new Map<
    OutputFuzzyLabel,
    { sum: number; max: number; activeRuleCount: number; ruleCodes: string[] }
  >();

  for (const r of trace.ruleActivations) {
    const prev = groupedFromRules.get(r.outputSet) ?? {
      sum: 0,
      max: 0,
      activeRuleCount: 0,
      ruleCodes: [],
    };
    const isActive = r.alpha > 0;
    groupedFromRules.set(r.outputSet, {
      sum: prev.sum + r.alpha,
      max: Math.max(prev.max, r.alpha),
      activeRuleCount: prev.activeRuleCount + (isActive ? 1 : 0),
      ruleCodes: isActive ? [...prev.ruleCodes, r.ruleCode] : prev.ruleCodes,
    });
  }

  const singletons = SINGLETON_DEFS.map((def) => {
    const provided = providedByCode.get(def.code);
    const grouped = groupedFromRules.get(def.code);
    return {
      ...def,
      z: provided?.z ?? def.z,
      alphaSum: provided ? provided.alphaSum : (grouped?.sum ?? 0),
      alphaMax: provided ? provided.alphaMax : (grouped?.max ?? 0),
      activeRuleCount: grouped?.activeRuleCount ?? 0,
      ruleCodes: grouped?.ruleCodes ?? [],
    };
  });

  const maxAlpha = Math.max(0, ...singletons.map((s) => s.alphaSum));
  const yMax = maxAlpha > 1 ? Math.ceil(maxAlpha * 2) / 2 : 1;
  const yStem = (val: number) => PAD_T + (1 - Math.min(val, yMax) / yMax) * PH;

  const isLegacyCurve =
    !trace.singletons &&
    trace.method !== "SUGENO_ZERO" &&
    (trace.aggregatedCurve?.z?.length ?? 0) > 5;

  const legacyPath = isLegacyCurve
    ? trace.aggregatedCurve.z
        .map((z, idx) => {
          const cmd = idx === 0 ? "M" : "L";
          return `${cmd}${xPos(z).toFixed(1)},${yStem(trace.aggregatedCurve.mu[idx] ?? 0).toFixed(1)}`;
        })
        .join(" ")
    : "";

  const legacyFill = isLegacyCurve
    ? `${legacyPath} L${xPos(100).toFixed(1)},${yStem(0).toFixed(1)} L${xPos(0).toFixed(1)},${yStem(0).toFixed(1)} Z`
    : "";

  const zStarClamped = clampPercent(trace.suitabilityScore);
  const zStarX = xPos(zStarClamped);
  const zBadgeW = 84;
  const zBadgeCx = Math.max(PAD_L + zBadgeW / 2, Math.min(W - PAD_R - zBadgeW / 2, zStarX));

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
              className="fuzzy-curve-draw fuzzy-curve-1"
              pathLength={100}
              fill="none"
              stroke="#A8202A"
              strokeWidth="2"
              points={pointsAttr([[0, 1], [50, 0], [100, 0]])}
            />
            {/* Sedang [0, 50, 100] */}
            <polyline
              className="fuzzy-curve-draw fuzzy-curve-2"
              pathLength={100}
              fill="none"
              stroke="#6A7FC0"
              strokeWidth="2"
              points={pointsAttr([[0, 0], [50, 1], [100, 0]])}
            />
            {/* Tinggi [50, 100, 100] */}
            <polyline
              className="fuzzy-curve-draw fuzzy-curve-3"
              pathLength={100}
              fill="none"
              stroke="#011E60"
              strokeWidth="2"
              points={pointsAttr([[0, 0], [50, 0], [100, 1]])}
            />

            {/* Crisp Marker: Akademik */}
            <line
              className="fuzzy-marker-drop"
              style={{ animationDelay: "260ms" }}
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
              className="fuzzy-marker-drop"
              style={{ animationDelay: "340ms" }}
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
                className="fuzzy-dot-pop"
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
                className="fuzzy-dot-pop"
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
              [T] {attemptCount && attemptCount > 1 ? `Rata-rata Tes (${attemptCount}×)` : "Tes"}:{" "}
              {fmtId(trace.competencyInput)} (R:{fmtId(trace.memberships.competency.LOW)} | S:
              {fmtId(trace.memberships.competency.MEDIUM)} | T:{fmtId(trace.memberships.competency.HIGH)})
            </span>
          </div>
        </div>

        {/* Sugeno Orde-0 Singleton Output & Weighted Average Z* */}
        <div className="card" style={{ padding: 14, background: "#FAF9F6" }}>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--navy)", marginBottom: 6 }}>
            Konstanta Singleton Output &amp; Weighted Average (Z* = {fmtId(trace.suitabilityScore)}%)
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }}>
            {[0, yMax / 2, yMax].map((g) => (
              <g key={g}>
                <line
                  x1={PAD_L}
                  y1={yStem(g)}
                  x2={W - PAD_R}
                  y2={yStem(g)}
                  stroke="#E2E0D8"
                  strokeDasharray="3 3"
                />
                <text x={PAD_L - 6} y={yStem(g) + 3.5} textAnchor="end" fontSize="10" fill="#4C5670">
                  {fmtId(g, 1)}
                </text>
              </g>
            ))}

            {/* Solid Axes */}
            <line x1={PAD_L} y1={PAD_T} x2={PAD_L} y2={yStem(0)} stroke="#C5CADB" strokeWidth="1.1" />
            <line x1={PAD_L} y1={yStem(0)} x2={W - PAD_R} y2={yStem(0)} stroke="#C5CADB" strokeWidth="1.1" />

            {/* Baseline vertical guides at 0, 25, 50, 75, 100 */}
            {singletons.map((s) => (
              <g key={s.code}>
                <line
                  x1={xPos(s.z)}
                  y1={PAD_T}
                  x2={xPos(s.z)}
                  y2={yStem(0)}
                  stroke="#D8DDF0"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />
                <text x={xPos(s.z)} y={H - 10} textAnchor="middle" fontSize="9.5" fill="#4C5670">
                  {s.z} ({s.short})
                </text>
              </g>
            ))}

            {/* Fallback curve only if viewing pre-existing historical non-Sugeno trace */}
            {isLegacyCurve && (
              <>
                <path d={legacyFill} fill="rgba(106, 127, 192, 0.14)" />
                <path d={legacyPath} fill="none" stroke="#9AA5C2" strokeWidth="1.4" strokeDasharray="3 3" />
              </>
            )}

            {/* Bold Gold Weighted Average Z* Line, Dot & Adaptive Pill */}
            <line
              className="sugeno-z-line"
              x1={zStarX}
              y1={30}
              x2={zStarX}
              y2={yStem(0)}
              stroke="#D99B00"
              strokeWidth="2.4"
            />
            <circle
              className="centroid-dot"
              style={{ animationDelay: "580ms" }}
              cx={zStarX}
              cy={yStem(0)}
              r="4.2"
              fill="#F7B700"
              stroke="#011E60"
              strokeWidth="1.5"
            />
            <g className="sugeno-z-pill">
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
            </g>

            {/* Singleton Stems & Caps */}
            {singletons.map((s, sIdx) => {
              const cx = xPos(s.z);
              const cy = yStem(s.alphaSum);
              if (s.alphaSum <= 0) {
                return (
                  <circle
                    key={s.code}
                    cx={cx}
                    cy={yStem(0)}
                    r="2.5"
                    fill="#C7CEE2"
                  />
                );
              }
              const prefix = s.activeRuleCount > 1 ? "Σα=" : "α=";
              const labelText = `${prefix}${fmtId(s.alphaSum)}`;
              const ruleHint =
                s.ruleCodes.length > 0
                  ? `${s.labelId} (z=${s.z}): ${labelText} dari ${s.ruleCodes.join(" + ")}`
                  : `${s.labelId} (z=${s.z}): ${labelText}`;

              const nearGoldLine = Math.abs(s.z - zStarClamped) < 7;
              const nearTopBadge = cy <= PAD_T + 14;
              const useSideOffset = nearGoldLine || nearTopBadge;

              let lblX = cx;
              let lblY = cy - 9;
              let lblAnchor: "start" | "middle" | "end" = "middle";

              if (useSideOffset) {
                lblY = Math.max(PAD_T + 10, cy + 3);
                if (s.z === 0) {
                  lblX = cx + 9;
                  lblAnchor = "start";
                } else if (s.z === 100) {
                  lblX = cx - 9;
                  lblAnchor = "end";
                } else if (zStarClamped >= s.z) {
                  lblX = cx - 9;
                  lblAnchor = "end";
                } else {
                  lblX = cx + 9;
                  lblAnchor = "start";
                }
              } else if (s.z === 0) {
                lblX = cx + 4;
                lblAnchor = "start";
              } else if (s.z === 100) {
                lblX = cx - 4;
                lblAnchor = "end";
              }

              return (
                <g key={s.code}>
                  <title>{ruleHint}</title>
                  <line
                    className="sugeno-stem-line"
                    style={{ animationDelay: `${100 + sIdx * 85}ms` }}
                    x1={cx}
                    y1={yStem(0)}
                    x2={cx}
                    y2={cy}
                    stroke="#011E60"
                    strokeWidth="3.6"
                    strokeLinecap="round"
                  />
                  <circle
                    className="centroid-dot"
                    style={{ animationDelay: `${260 + sIdx * 85}ms` }}
                    cx={cx}
                    cy={cy}
                    r="5"
                    fill="#011E60"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                  <text
                    x={lblX}
                    y={lblY}
                    textAnchor={lblAnchor}
                    fontSize="9.5"
                    fontWeight="700"
                    fill="#011E60"
                    paintOrder="stroke"
                    stroke="#FAF9F6"
                    strokeWidth="3.5"
                  >
                    {labelText}
                  </text>
                </g>
              );
            })}
          </svg>
          <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 6 }}>
            SR (z=0) · R (z=25) · S (z=50) · T (z=75) · ST (z=100)
          </div>
          <div className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4 }}>
            Z* = Σ(αᵢ · zᵢ) / Σ(αᵢ) = {fmtId(trace.centroidNumerator)} / {fmtId(trace.centroidDenominator)} ={" "}
            <strong style={{ color: "var(--navy)" }}>{fmtId(trace.suitabilityScore)}%</strong>
          </div>
        </div>
      </div>

      {/* 9 Rule Base Table */}
      <div
        className="table-wrap table-responsive-wrap"
        tabIndex={0}
        role="region"
        aria-label="Tabel evaluasi 9 aturan Fuzzy Sugeno Orde-0"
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
              const def = SINGLETON_BY_CODE[r.outputSet];
              const zVal = r.consequentZ ?? def?.z ?? 0;
              const contrib = r.weightedContribution ?? r.alpha * zVal;
              const badgeClass = def?.badgeClass ?? "badge";
              const shortLabel = def?.short ?? r.outputSet;
              const fullLabel = def?.labelId ?? r.outputSet;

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
                      <span className={badgeClass} title={`${r.outputSet} (${fullLabel}, z = ${zVal})`}>
                        {shortLabel} (z={zVal})
                      </span>
                    </div>
                  </td>
                  <td className="mono">{fmtId(r.academicDegree)}</td>
                  <td className="mono">{fmtId(r.competencyDegree)}</td>
                  <td className="mono">
                    <div>
                      <strong>{fmtId(r.alpha)}</strong>
                      <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                        αᵢ·zᵢ = {fmtId(contrib)}
                      </div>
                    </div>
                  </td>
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
