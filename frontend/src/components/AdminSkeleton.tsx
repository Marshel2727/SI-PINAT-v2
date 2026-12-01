"use client";

export function AdminDashboardSkeleton() {
  return (
    <div style={{ display: "grid", gap: 16 }} aria-busy="true" aria-label="Memuat ringkasan asesmen">
      <div className="admin-kpi-grid">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="admin-card" style={{ display: "grid", gap: 10 }}>
            <div className="admin-skeleton-bar" style={{ width: "52%", height: 12 }} />
            <div className="admin-skeleton-bar" style={{ width: "38%", height: 26 }} />
            <div className="admin-skeleton-bar" style={{ width: "68%", height: 11 }} />
          </div>
        ))}
      </div>

      <div className="grid-2">
        {[1, 2].map((panel) => (
          <div key={panel} className="admin-card" style={{ display: "grid", gap: 12 }}>
            <div className="admin-skeleton-bar" style={{ width: "48%", height: 16 }} />
            {[1, 2, 3].map((row) => (
              <div key={row} style={{ display: "grid", gap: 6 }}>
                <div className="admin-skeleton-bar" style={{ width: "75%", height: 12 }} />
                <div className="admin-skeleton-bar" style={{ width: "100%", height: 8, borderRadius: 999 }} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminCardSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="admin-card" style={{ display: "grid", gap: 12 }} aria-busy="true" aria-label="Memuat data">
      <div className="admin-skeleton-bar" style={{ width: "36%", height: 18 }} />
      {Array.from({ length: rows }, (_, idx) => (
        <div
          key={idx}
          className="admin-skeleton-bar"
          style={{ width: idx % 2 === 0 ? "100%" : "86%", height: 14 }}
        />
      ))}
    </div>
  );
}

export function AdminTableSkeletonRows({
  rows = 5,
  cols = 6,
}: {
  rows?: number;
  cols?: number;
}) {
  return (
    <>
      {Array.from({ length: rows }, (_, rIdx) => (
        <tr key={rIdx} aria-hidden="true">
          {Array.from({ length: cols }, (_, cIdx) => (
            <td key={cIdx} data-label="Memuat">
              <div
                className="admin-skeleton-bar"
                style={{
                  width: cIdx === cols - 1 ? "54px" : cIdx === 0 ? "70%" : "88%",
                  height: 13,
                }}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
