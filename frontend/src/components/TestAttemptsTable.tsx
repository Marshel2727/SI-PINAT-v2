"use client";

import type { LockedScoreItem, TestAttemptSummary } from "@/lib/types";

interface Props {
  attempts: TestAttemptSummary[];
  averagedScores: LockedScoreItem[];
  variant?: "student" | "admin";
}

function formatShortTime(iso: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function scoreMapFromLocked(locked: LockedScoreItem[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of locked) {
    out[s.specializationCode] = s.competencyScore;
  }
  return out;
}

export function TestAttemptsTable({ attempts, averagedScores, variant = "student" }: Props) {
  if (!attempts || attempts.length === 0) return null;

  const avgMap = scoreMapFromLocked(averagedScores);
  const tableClass = variant === "admin" ? "admin-table" : "data-table table-test-attempts";
  const wrapClass =
    variant === "admin" ? "admin-table-wrap" : "table-wrap table-responsive-wrap";

  return (
    <div
      className={wrapClass}
      tabIndex={0}
      role="region"
      aria-label="Riwayat percobaan tes dan rata-rata skor"
    >
      <table className={tableClass}>
        <thead>
          <tr>
            <th>Percobaan</th>
            <th>ES-01</th>
            <th>SC-02</th>
            <th>JDF-03</th>
            <th>Waktu Selesai</th>
          </tr>
        </thead>
        <tbody>
          {attempts.map((att) => (
            <tr key={att.attemptNumber}>
              <td data-label="Percobaan" className="mono">
                <strong>Percobaan #{att.attemptNumber}</strong>
              </td>
              <td data-label="ES-01" className="mono">
                {att.scores["ES-01"].toFixed(2).replace(".", ",")}{" "}
                <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
                  ({att.correctCounts["ES-01"]}/{att.totalQuestions["ES-01"]})
                </span>
              </td>
              <td data-label="SC-02" className="mono">
                {att.scores["SC-02"].toFixed(2).replace(".", ",")}{" "}
                <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
                  ({att.correctCounts["SC-02"]}/{att.totalQuestions["SC-02"]})
                </span>
              </td>
              <td data-label="JDF-03" className="mono">
                {att.scores["JDF-03"].toFixed(2).replace(".", ",")}{" "}
                <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
                  ({att.correctCounts["JDF-03"]}/{att.totalQuestions["JDF-03"]})
                </span>
              </td>
              <td data-label="Waktu Selesai" className="mono">
                {formatShortTime(att.completedAt)}
              </td>
            </tr>
          ))}
          <tr style={{ background: "#FEF7DC" }}>
            <td data-label="Percobaan" style={{ fontWeight: 600, color: "var(--navy)" }}>
              Rata-Rata Aktif ({attempts.length}×)
            </td>
            <td data-label="ES-01" className="mono">
              <strong style={{ color: "var(--navy)" }}>
                {(avgMap["ES-01"] ?? 0).toFixed(2).replace(".", ",")}
              </strong>
            </td>
            <td data-label="SC-02" className="mono">
              <strong style={{ color: "var(--navy)" }}>
                {(avgMap["SC-02"] ?? 0).toFixed(2).replace(".", ",")}
              </strong>
            </td>
            <td data-label="JDF-03" className="mono">
              <strong style={{ color: "var(--navy)" }}>
                {(avgMap["JDF-03"] ?? 0).toFixed(2).replace(".", ",")}
              </strong>
            </td>
            <td data-label="Waktu Selesai" style={{ fontSize: 11.5, color: "var(--navy)", fontWeight: 600 }}>
              Masuk ke Fuzzy Sugeno
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
