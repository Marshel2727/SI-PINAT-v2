"use client";

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { adminFetch, AdminApiError, formatAdminDate } from "@/lib/adminApi";
import type { AdminAuditLogItem } from "@/lib/adminTypes";

export default function AdminAuditLogsPage() {
  const tableHeadingId = useId();
  const [items, setItems] = useState<AdminAuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await adminFetch<{ items: AdminAuditLogItem[] }>("/audit-logs?limit=100");
      setItems(res.items);
    } catch (err) {
      setErrorMsg(
        err instanceof AdminApiError ? err.message : "Gagal memuat log aktivitas."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.action.toLowerCase().includes(q) ||
        item.targetType.toLowerCase().includes(q) ||
        (item.targetId ?? "").toLowerCase().includes(q) ||
        (item.adminEmail ?? "").toLowerCase().includes(q) ||
        (item.adminName ?? "").toLowerCase().includes(q)
    );
  }, [items, query]);

  return (
    <>
      <div className="admin-page-head">
        <div>
          <h1 id={tableHeadingId} className="admin-page-title">
            Log Aktivitas Admin
          </h1>
          <p className="admin-page-sub">Catatan audit tindakan administratif (100 terbaru)</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => void loadLogs()}
          disabled={loading}
        >
          <RefreshCw size={14} aria-hidden="true" />
          <span>Muat Ulang</span>
        </button>
      </div>

      <section className="admin-card">
        <div className="admin-toolbar">
          <input
            type="text"
            className="admin-filter-search"
            placeholder="Filter aksi, admin, atau target…"
            aria-label="Filter log aktivitas"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{
              minHeight: 36,
              padding: "6px 10px",
              border: "1px solid var(--border-strong)",
              borderRadius: 6,
            }}
          />
          <span className="mono" style={{ fontSize: 12, color: "var(--text-muted)" }}>
            Menampilkan {filteredItems.length} entri
          </span>
        </div>
      </section>

      {errorMsg && (
        <div className="notice notice-danger" role="alert">
          {errorMsg}
        </div>
      )}

      <div
        className="admin-table-wrap"
        tabIndex={0}
        role="region"
        aria-labelledby={tableHeadingId}
      >
        <table className="admin-table">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Admin</th>
              <th>Aksi</th>
              <th>Target</th>
              <th>Detail</th>
              <th>IP</th>
            </tr>
          </thead>
          <tbody>
            {loading && items.length === 0 ? (
              <tr>
                <td colSpan={6} data-label="Info" style={{ textAlign: "center", color: "var(--text-muted)" }}>
                  Memuat log aktivitas…
                </td>
              </tr>
            ) : filteredItems.length === 0 ? (
              <tr>
                <td colSpan={6} data-label="Info" style={{ textAlign: "center", color: "var(--text-muted)" }}>
                  Belum ada catatan aktivitas.
                </td>
              </tr>
            ) : (
              filteredItems.map((log) => {
                const detailEntries = Object.entries(log.detail ?? {});
                return (
                  <tr key={log.id}>
                    <td data-label="Waktu" className="mono" style={{ whiteSpace: "nowrap" }}>
                      {formatAdminDate(log.createdAt)}
                    </td>
                    <td data-label="Admin">
                      <strong>{log.adminName || "-"}</strong>
                      {log.adminEmail && (
                        <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                          {log.adminEmail}
                        </div>
                      )}
                    </td>
                    <td data-label="Aksi">
                      <span className="badge mono">{log.action}</span>
                    </td>
                    <td data-label="Target" className="mono">
                      {log.targetType}
                      {log.targetId ? ` #${log.targetId}` : ""}
                    </td>
                    <td data-label="Detail">
                      {detailEntries.length === 0 ? (
                        "-"
                      ) : (
                        <details className="admin-details">
                          <summary>{detailEntries.length} atribut</summary>
                          <pre
                            className="mono"
                            style={{
                              margin: 0,
                              fontSize: 11,
                              whiteSpace: "pre-wrap",
                              wordBreak: "break-word",
                            }}
                          >
                            {JSON.stringify(log.detail, null, 2)}
                          </pre>
                        </details>
                      )}
                    </td>
                    <td data-label="IP" className="mono">
                      {log.ipAddress || "-"}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
