import type { ApiEnvelope } from "./adminTypes";

export class AdminApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
  }
}

export async function adminFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`/api/admin${path}`, {
    ...init,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  let payload: ApiEnvelope<T> | null = null;
  try {
    payload = (await res.json()) as ApiEnvelope<T>;
  } catch {
    payload = null;
  }

  if (!res.ok || !payload?.ok || payload.data === undefined) {
    throw new AdminApiError(
      payload?.error || `Permintaan gagal (${res.status}).`,
      res.status
    );
  }

  return payload.data;
}

export function buildAdminExportUrl(filters?: {
  search?: string;
  status?: string;
  prodi?: string;
}): string {
  const params = new URLSearchParams();
  if (filters?.search?.trim()) params.set("search", filters.search.trim());
  if (filters?.status?.trim()) params.set("status", filters.status.trim());
  if (filters?.prodi?.trim()) params.set("prodi", filters.prodi.trim());
  const qs = params.toString();
  return `/api/admin/export/xlsx${qs ? `?${qs}` : ""}`;
}

export function formatAdminDate(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function workflowStatusLabel(status: string): string {
  switch (status) {
    case "COMPLETED":
      return "Selesai";
    case "TESTING":
      return "Sedang Tes";
    case "GRADES_READY":
      return "Nilai Siap";
    case "NOT_STARTED":
      return "Belum Mulai";
    default:
      return status;
  }
}

export function workflowStatusBadgeClass(status: string): string {
  switch (status) {
    case "COMPLETED":
      return "badge badge-success";
    case "TESTING":
      return "badge badge-gold";
    case "GRADES_READY":
      return "badge";
    default:
      return "badge admin-badge-muted";
  }
}

export function preferenceStatusLabel(status: string | null | undefined): string {
  switch (status) {
    case "SANGAT_SESUAI":
      return "Sangat Sesuai";
    case "EVALUASI_MINAT":
      return "Evaluasi Minat";
    case "TANPA_PREFERENSI":
      return "Tanpa Preferensi";
    default:
      return "-";
  }
}
