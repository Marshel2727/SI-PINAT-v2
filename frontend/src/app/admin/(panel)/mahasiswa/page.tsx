"use client";

import { useCallback, useEffect, useId, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Download,
  Edit3,
  Eye,
  KeyRound,
  MoreVertical,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { AdminDialog } from "@/components/AdminDialog";
import { AdminTableSkeletonRows } from "@/components/AdminSkeleton";
import {
  adminFetch,
  AdminApiError,
  buildAdminExportUrl,
  preferenceStatusLabel,
  workflowStatusBadgeClass,
  workflowStatusLabel,
} from "@/lib/adminApi";
import type {
  AdminCreateStudentInput,
  AdminStudentListItem,
  AdminStudentsPagePayload,
  AdminUpdateStudentInput,
} from "@/lib/adminTypes";
import {
  onFieldBlur,
  onFieldInput,
  onFieldInvalid,
  validateAdminForm,
} from "@/lib/adminValidation";

type DialogMode =
  | { kind: "none" }
  | { kind: "create" }
  | { kind: "edit"; student: AdminStudentListItem }
  | { kind: "reset-pwd"; student: AdminStudentListItem }
  | { kind: "reset-test"; student: AdminStudentListItem }
  | { kind: "delete"; student: AdminStudentListItem };

export default function AdminStudentsPage() {
  const tableHeadingId = useId();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [openActionMenu, setOpenActionMenu] = useState<{
    student: AdminStudentListItem;
    top: number;
    right: number;
    openUp: boolean;
  } | null>(null);

  useEffect(() => {
    if (!openActionMenu) return;
    function handlePointerDown(e: PointerEvent) {
      const target = e.target as HTMLElement | null;
      if (
        !target?.closest(".admin-action-menu-wrap") &&
        !target?.closest(".admin-action-dropdown")
      ) {
        setOpenActionMenu(null);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenActionMenu(null);
    }
    function handleScrollOrResize() {
      setOpenActionMenu(null);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [openActionMenu]);

  const [payload, setPayload] = useState<AdminStudentsPagePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  const [dialog, setDialog] = useState<DialogMode>({ kind: "none" });
  const [submitting, setSubmitting] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);

  // Create/Edit form fields
  const [fNim, setFNim] = useState("");
  const [fFullName, setFFullName] = useState("");
  const [fProdi, setFProdi] = useState("Teknik Komputer");
  const [fClassName, setFClassName] = useState("");
  const [fAngkatan, setFAngkatan] = useState("2024");
  const [fSemester, setFSemester] = useState("4");
  const [fPassword, setFPassword] = useState("");

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    setBannerError(null);
    try {
      const qs = new URLSearchParams({
        search: search.trim(),
        status,
        page: String(page),
        pageSize: "20",
      });
      const res = await adminFetch<AdminStudentsPagePayload>(`/students?${qs.toString()}`);
      setPayload(res);
    } catch (err) {
      setBannerError(
        err instanceof AdminApiError ? err.message : "Gagal memuat daftar mahasiswa."
      );
    } finally {
      setLoading(false);
    }
  }, [search, status, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchStudents();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchStudents]);

  function openCreateDialog() {
    setDialogError(null);
    setFNim("");
    setFFullName("");
    setFProdi("Teknik Komputer");
    setFClassName("");
    setFAngkatan("2024");
    setFSemester("4");
    setFPassword("");
    setDialog({ kind: "create" });
  }

  function openEditDialog(student: AdminStudentListItem) {
    setDialogError(null);
    setFFullName(student.fullName);
    setFProdi(student.prodi);
    setFClassName(student.className ?? "");
    setFAngkatan(String(student.angkatan));
    setFSemester(String(student.semester));
    setDialog({ kind: "edit", student });
  }

  function openResetPwdDialog(student: AdminStudentListItem) {
    setDialogError(null);
    setFPassword("");
    setDialog({ kind: "reset-pwd", student });
  }

  function closeDialog() {
    if (submitting) return;
    setDialog({ kind: "none" });
    setDialogError(null);
  }

  async function handleCreateSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!validateAdminForm(e.currentTarget)) return;
    setSubmitting(true);
    setDialogError(null);
    try {
      const body: AdminCreateStudentInput = {
        nim: fNim.trim(),
        fullName: fFullName.trim(),
        prodi: fProdi.trim() || "Teknik Komputer",
        className: fClassName.trim() || null,
        angkatan: Number(fAngkatan),
        semester: Number(fSemester),
        password: fPassword,
      };
      await adminFetch<{ student: AdminStudentListItem }>("/students", {
        method: "POST",
        body: JSON.stringify(body),
      });
      setDialog({ kind: "none" });
      setBannerSuccess(`Mahasiswa ${body.nim} berhasil ditambahkan.`);
      setPage(1);
      await fetchStudents();
    } catch (err) {
      setDialogError(err instanceof AdminApiError ? err.message : "Gagal menambah mahasiswa.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEditSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (dialog.kind !== "edit") return;
    if (!validateAdminForm(e.currentTarget)) return;
    setSubmitting(true);
    setDialogError(null);
    try {
      const body: AdminUpdateStudentInput = {
        fullName: fFullName.trim(),
        prodi: fProdi.trim(),
        className: fClassName.trim() || null,
        angkatan: Number(fAngkatan),
        semester: Number(fSemester),
      };
      await adminFetch<{ student: AdminStudentListItem }>(
        `/students/${dialog.student.id}`,
        {
          method: "PATCH",
          body: JSON.stringify(body),
        }
      );
      setDialog({ kind: "none" });
      setBannerSuccess(`Data ${dialog.student.nim} berhasil diperbarui.`);
      await fetchStudents();
    } catch (err) {
      setDialogError(err instanceof AdminApiError ? err.message : "Gagal memperbarui data.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPasswordSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (dialog.kind !== "reset-pwd") return;
    if (!validateAdminForm(e.currentTarget)) return;
    setSubmitting(true);
    setDialogError(null);
    try {
      await adminFetch<{ reset: boolean; nim: string }>(
        `/students/${dialog.student.id}/reset-password`,
        {
          method: "POST",
          body: JSON.stringify({ newPassword: fPassword }),
        }
      );
      setDialog({ kind: "none" });
      setBannerSuccess(`Kata sandi NIM ${dialog.student.nim} berhasil direset.`);
    } catch (err) {
      setDialogError(err instanceof AdminApiError ? err.message : "Gagal mereset kata sandi.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmResetTest() {
    if (dialog.kind !== "reset-test") return;
    setSubmitting(true);
    setDialogError(null);
    try {
      await adminFetch<{ student: AdminStudentListItem }>(
        `/students/${dialog.student.id}/reset-test`,
        { method: "POST" }
      );
      setDialog({ kind: "none" });
      setBannerSuccess(`Tes kompetensi NIM ${dialog.student.nim} berhasil direset.`);
      await fetchStudents();
    } catch (err) {
      setDialogError(err instanceof AdminApiError ? err.message : "Gagal mereset tes.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (dialog.kind !== "delete") return;
    setSubmitting(true);
    setDialogError(null);
    try {
      await adminFetch<{ deleted: boolean; id: number; nim: string }>(
        `/students/${dialog.student.id}`,
        { method: "DELETE" }
      );
      setDialog({ kind: "none" });
      setBannerSuccess(`Akun mahasiswa ${dialog.student.nim} berhasil dihapus.`);
      await fetchStudents();
    } catch (err) {
      setDialogError(err instanceof AdminApiError ? err.message : "Gagal menghapus mahasiswa.");
    } finally {
      setSubmitting(false);
    }
  }

  const exportUrl = buildAdminExportUrl({ search, status });
  const hasActiveFilters = Boolean(search.trim() || status);

  return (
    <>
      <div className="admin-page-head">
        <div>
          <h1 id={tableHeadingId} className="admin-page-title">
            Manajemen Mahasiswa
          </h1>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <a className="btn btn-gold btn-sm" href={exportUrl}>
            <Download size={14} aria-hidden="true" />
            <span>Ekspor .XLSX</span>
          </a>
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreateDialog}>
            <Plus size={14} aria-hidden="true" />
            <span>Tambah Mahasiswa</span>
          </button>
        </div>
      </div>

      {bannerSuccess && (
        <div className="notice notice-success" role="status">
          {bannerSuccess}
        </div>
      )}
      {bannerError && (
        <div className="notice notice-danger" role="alert">
          {bannerError}
        </div>
      )}

      {/* Filter Bar */}
      <section className="admin-card admin-filter-card">
        <div className="admin-toolbar">
          <div className="admin-filters">
            <div className="admin-filter-field is-search">
              <Search size={15} className="admin-filter-field-icon" aria-hidden="true" />
              <input
                type="text"
                className="admin-filter-search"
                placeholder="Cari NIM atau nama mahasiswa…"
                aria-label="Cari NIM atau nama mahasiswa"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <select
              className="admin-filter-select"
              aria-label="Filter status asesmen"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua Status</option>
              <option value="COMPLETED">Selesai</option>
              <option value="TESTING">Sedang Tes</option>
              <option value="GRADES_READY">Nilai Siap</option>
              <option value="NOT_STARTED">Belum Mulai</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                className="admin-filter-reset"
                onClick={() => {
                  setSearch("");
                  setStatus("");
                  setPage(1);
                }}
              >
                <X size={13} aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <span className="admin-toolbar-count">
            Total <strong>{payload?.total ?? 0}</strong> mahasiswa
          </span>
        </div>
      </section>

      {/* Students Table */}
      <div
        className="admin-table-wrap"
        tabIndex={0}
        role="region"
        aria-labelledby={tableHeadingId}
      >
        <table className="admin-table">
          <thead>
            <tr>
              <th>NIM</th>
              <th className="is-left">Nama</th>
              <th>Kelas</th>
              <th>Status</th>
              <th>Nilai</th>
              <th>Rekomendasi</th>
              <th>Preferensi</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading && !payload ? (
              <AdminTableSkeletonRows rows={6} cols={8} />
            ) : !payload || payload.items.length === 0 ? (
              <tr>
                <td colSpan={8} data-label="Info" style={{ textAlign: "center", color: "var(--text-muted)" }}>
                  Tidak ada mahasiswa yang sesuai filter.
                </td>
              </tr>
            ) : (
              payload.items.map((s) => (
                <tr key={s.id}>
                  <td data-label="NIM" className="mono">
                    <Link
                      href={`/admin/mahasiswa/${s.id}`}
                      style={{ color: "var(--navy)", fontWeight: 700, textDecoration: "none" }}
                    >
                      {s.nim}
                    </Link>
                  </td>
                  <td data-label="Nama" className="is-left">
                    <strong>{s.fullName}</strong>
                  </td>
                  <td data-label="Kelas">
                    {s.className || s.prodi}
                  </td>
                  <td data-label="Status">
                    <span className={workflowStatusBadgeClass(s.workflowStatus)}>
                      {workflowStatusLabel(s.workflowStatus)}
                    </span>
                  </td>
                  <td data-label="Nilai" className="mono">
                    {s.gradesCount}/32
                  </td>
                  <td data-label="Rekomendasi">
                    {s.topSpecializationName ? (
                      <span>
                        <strong>{s.topSpecializationName}</strong>{" "}
                        {s.topSuitabilityScore !== null && (
                          <span className="mono" style={{ color: "var(--navy)" }}>
                            ({s.topSuitabilityScore.toFixed(1)}%)
                          </span>
                        )}
                      </span>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td data-label="Preferensi">{preferenceStatusLabel(s.preferenceStatus)}</td>
                  <td data-label="Aksi">
                    <div className="admin-action-menu-wrap">
                      <button
                        type="button"
                        className={`admin-icon-btn admin-action-dots${openActionMenu?.student.id === s.id ? " is-open" : ""}`}
                        aria-haspopup="menu"
                        aria-expanded={openActionMenu?.student.id === s.id}
                        aria-label={`Aksi untuk ${s.fullName}`}
                        onClick={(e) => {
                          if (openActionMenu?.student.id === s.id) {
                            setOpenActionMenu(null);
                            return;
                          }
                          const rect = e.currentTarget.getBoundingClientRect();
                          const openUp = window.innerHeight - rect.bottom < 220;
                          setOpenActionMenu({
                            student: s,
                            top: openUp ? rect.top - 6 : rect.bottom + 6,
                            right: Math.max(12, document.documentElement.clientWidth - rect.right),
                            openUp,
                          });
                        }}
                      >
                        <MoreVertical size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {openActionMenu &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="admin-action-dropdown"
            role="menu"
            style={{
              position: "fixed",
              top: openActionMenu.top,
              right: openActionMenu.right,
              transform: openActionMenu.openUp ? "translateY(-100%)" : undefined,
            }}
          >
            <Link
              href={`/admin/mahasiswa/${openActionMenu.student.id}`}
              className="admin-action-item"
              role="menuitem"
              onClick={() => setOpenActionMenu(null)}
            >
              <Eye size={14} aria-hidden="true" />
              <span>Detail Asesmen</span>
            </Link>
            <button
              type="button"
              className="admin-action-item"
              role="menuitem"
              onClick={() => {
                const target = openActionMenu.student;
                setOpenActionMenu(null);
                openEditDialog(target);
              }}
            >
              <Edit3 size={14} aria-hidden="true" />
              <span>Edit Mahasiswa</span>
            </button>
            <button
              type="button"
              className="admin-action-item"
              role="menuitem"
              onClick={() => {
                const target = openActionMenu.student;
                setOpenActionMenu(null);
                openResetPwdDialog(target);
              }}
            >
              <KeyRound size={14} aria-hidden="true" />
              <span>Reset Password</span>
            </button>
            <button
              type="button"
              className="admin-action-item"
              role="menuitem"
              onClick={() => {
                const target = openActionMenu.student;
                setOpenActionMenu(null);
                setDialogError(null);
                setDialog({ kind: "reset-test", student: target });
              }}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Reset Tes</span>
            </button>
            <div className="admin-action-divider" />
            <button
              type="button"
              className="admin-action-item is-danger"
              role="menuitem"
              onClick={() => {
                const target = openActionMenu.student;
                setOpenActionMenu(null);
                setDialogError(null);
                setDialog({ kind: "delete", student: target });
              }}
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>Hapus Mahasiswa</span>
            </button>
          </div>,
          document.body
        )}

      {/* Pagination */}
      {payload && payload.totalPages > 1 && (
        <div className="admin-pagination">
          <span>
            Halaman <strong className="mono">{payload.page}</strong> dari{" "}
            <strong className="mono">{payload.totalPages}</strong>
          </span>
          <div style={{ display: "flex", gap: 6 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={payload.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Sebelumnya
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={payload.page >= payload.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Berikutnya
            </button>
          </div>
        </div>
      )}

      {/* Create Dialog */}
      <AdminDialog open={dialog.kind === "create"} onClose={closeDialog} title="Tambah Mahasiswa">
        <form onSubmit={handleCreateSubmit} noValidate className="admin-form-grid">
          <div className="admin-form-2col">
            <div className="admin-field">
              <label htmlFor="c-nim">NIM</label>
              <input
                id="c-nim"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{8,20}"
                minLength={8}
                maxLength={20}
                required
                value={fNim}
                onChange={(e) => setFNim(e.target.value)}
                onInvalid={onFieldInvalid}
                onBlur={onFieldBlur}
                onInput={onFieldInput}
              />
              <span className="admin-field-error">NIM harus 8 hingga 20 digit angka.</span>
            </div>
            <div className="admin-field">
              <label htmlFor="c-pwd">Kata Sandi Awal</label>
              <input
                id="c-pwd"
                type="password"
                minLength={8}
                maxLength={128}
                required
                value={fPassword}
                onChange={(e) => setFPassword(e.target.value)}
                onInvalid={onFieldInvalid}
                onBlur={onFieldBlur}
                onInput={onFieldInput}
              />
              <span className="admin-field-error">Kata sandi minimal 8 karakter.</span>
            </div>
          </div>

          <div className="admin-field">
            <label htmlFor="c-name">Nama Lengkap</label>
            <input
              id="c-name"
              type="text"
              minLength={2}
              maxLength={120}
              required
              value={fFullName}
              onChange={(e) => setFFullName(e.target.value)}
              onInvalid={onFieldInvalid}
              onBlur={onFieldBlur}
              onInput={onFieldInput}
            />
            <span className="admin-field-error">Nama lengkap minimal 2 karakter.</span>
          </div>

          <div className="admin-form-2col">
            <div className="admin-field">
              <label htmlFor="c-prodi">Program Studi</label>
              <input
                id="c-prodi"
                type="text"
                minLength={2}
                maxLength={80}
                required
                value={fProdi}
                onChange={(e) => setFProdi(e.target.value)}
                onInvalid={onFieldInvalid}
                onBlur={onFieldBlur}
                onInput={onFieldInput}
              />
              <span className="admin-field-error">Program studi 2–80 karakter.</span>
            </div>
            <div className="admin-field">
              <label htmlFor="c-class">Kelas</label>
              <input
                id="c-class"
                type="text"
                maxLength={40}
                placeholder="Mis. TEKOM A"
                value={fClassName}
                onChange={(e) => setFClassName(e.target.value)}
                onInvalid={onFieldInvalid}
                onBlur={onFieldBlur}
                onInput={onFieldInput}
              />
              <span className="admin-field-error">Nama kelas maksimal 40 karakter.</span>
            </div>
          </div>

          <div className="admin-form-2col">
            <div className="admin-field">
              <label htmlFor="c-angkatan">Angkatan</label>
              <input
                id="c-angkatan"
                type="number"
                min={2015}
                max={2035}
                required
                value={fAngkatan}
                onChange={(e) => setFAngkatan(e.target.value)}
                onInvalid={onFieldInvalid}
                onBlur={onFieldBlur}
                onInput={onFieldInput}
              />
              <span className="admin-field-error">Angkatan antara 2015–2035.</span>
            </div>
            <div className="admin-field">
              <label htmlFor="c-sem">Semester</label>
              <input
                id="c-sem"
                type="number"
                min={1}
                max={14}
                required
                value={fSemester}
                onChange={(e) => setFSemester(e.target.value)}
                onInvalid={onFieldInvalid}
                onBlur={onFieldBlur}
                onInput={onFieldInput}
              />
              <span className="admin-field-error">Semester antara 1–14.</span>
            </div>
          </div>

          {dialogError && <div className="notice notice-danger">{dialogError}</div>}

          <div className="admin-dialog-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={closeDialog} disabled={submitting}>
              Batal
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
              {submitting ? "Menyimpan…" : "Simpan"}
            </button>
          </div>
        </form>
      </AdminDialog>

      {/* Edit Dialog */}
      <AdminDialog
        open={dialog.kind === "edit"}
        onClose={closeDialog}
        title={dialog.kind === "edit" ? `Edit Mahasiswa (${dialog.student.nim})` : "Edit Mahasiswa"}
      >
        <form onSubmit={handleEditSubmit} noValidate className="admin-form-grid">
          <div className="admin-field">
            <label htmlFor="e-name">Nama Lengkap</label>
            <input
              id="e-name"
              type="text"
              minLength={2}
              maxLength={120}
              required
              value={fFullName}
              onChange={(e) => setFFullName(e.target.value)}
              onInvalid={onFieldInvalid}
              onBlur={onFieldBlur}
              onInput={onFieldInput}
            />
            <span className="admin-field-error">Nama lengkap minimal 2 karakter.</span>
          </div>

          <div className="admin-form-2col">
            <div className="admin-field">
              <label htmlFor="e-prodi">Program Studi</label>
              <input
                id="e-prodi"
                type="text"
                minLength={2}
                maxLength={80}
                required
                value={fProdi}
                onChange={(e) => setFProdi(e.target.value)}
                onInvalid={onFieldInvalid}
                onBlur={onFieldBlur}
                onInput={onFieldInput}
              />
              <span className="admin-field-error">Program studi 2–80 karakter.</span>
            </div>
            <div className="admin-field">
              <label htmlFor="e-class">Kelas</label>
              <input
                id="e-class"
                type="text"
                maxLength={40}
                value={fClassName}
                onChange={(e) => setFClassName(e.target.value)}
                onInvalid={onFieldInvalid}
                onBlur={onFieldBlur}
                onInput={onFieldInput}
              />
              <span className="admin-field-error">Nama kelas maksimal 40 karakter.</span>
            </div>
          </div>

          <div className="admin-form-2col">
            <div className="admin-field">
              <label htmlFor="e-angkatan">Angkatan</label>
              <input
                id="e-angkatan"
                type="number"
                min={2015}
                max={2035}
                required
                value={fAngkatan}
                onChange={(e) => setFAngkatan(e.target.value)}
                onInvalid={onFieldInvalid}
                onBlur={onFieldBlur}
                onInput={onFieldInput}
              />
              <span className="admin-field-error">Angkatan antara 2015–2035.</span>
            </div>
            <div className="admin-field">
              <label htmlFor="e-sem">Semester</label>
              <input
                id="e-sem"
                type="number"
                min={1}
                max={14}
                required
                value={fSemester}
                onChange={(e) => setFSemester(e.target.value)}
                onInvalid={onFieldInvalid}
                onBlur={onFieldBlur}
                onInput={onFieldInput}
              />
              <span className="admin-field-error">Semester antara 1–14.</span>
            </div>
          </div>

          {dialogError && <div className="notice notice-danger">{dialogError}</div>}

          <div className="admin-dialog-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={closeDialog} disabled={submitting}>
              Batal
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
              {submitting ? "Menyimpan…" : "Perbarui"}
            </button>
          </div>
        </form>
      </AdminDialog>

      {/* Reset Password Dialog */}
      <AdminDialog
        open={dialog.kind === "reset-pwd"}
        onClose={closeDialog}
        title={
          dialog.kind === "reset-pwd"
            ? `Reset Sandi (${dialog.student.nim})`
            : "Reset Kata Sandi"
        }
        maxWidth={420}
      >
        <form onSubmit={handleResetPasswordSubmit} noValidate className="admin-form-grid">
          <div className="admin-field">
            <label htmlFor="rp-pwd">Kata Sandi Baru</label>
            <input
              id="rp-pwd"
              type="password"
              minLength={8}
              maxLength={128}
              required
              value={fPassword}
              onChange={(e) => setFPassword(e.target.value)}
              onInvalid={onFieldInvalid}
              onBlur={onFieldBlur}
              onInput={onFieldInput}
            />
            <span className="admin-field-error">Kata sandi baru minimal 8 karakter.</span>
          </div>

          {dialogError && <div className="notice notice-danger">{dialogError}</div>}

          <div className="admin-dialog-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={closeDialog} disabled={submitting}>
              Batal
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
              {submitting ? "Menyimpan…" : "Reset Sandi"}
            </button>
          </div>
        </form>
      </AdminDialog>

      {/* Reset Test Destructive Confirm Dialog (autoFocus on Batal) */}
      <AdminDialog
        open={dialog.kind === "reset-test"}
        onClose={closeDialog}
        title="Reset Tes Kompetensi?"
        maxWidth={440}
      >
        {dialog.kind === "reset-test" && (
          <>
            <p style={{ margin: 0, fontSize: 13 }}>
              Jawaban, riwayat percobaan ({dialog.student.testAttemptCount ?? 0}/
              {dialog.student.maxTestAttempts ?? 3}), dan skor tes milik{" "}
              <strong>{dialog.student.fullName}</strong> (
              <span className="mono">{dialog.student.nim}</span>) akan dihapus dan kuota tes
              direset ke <span className="mono">0/3</span>.
            </p>
            {dialogError && <div className="notice notice-danger">{dialogError}</div>}
            <div className="admin-dialog-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                autoFocus
                onClick={closeDialog}
                disabled={submitting}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => void handleConfirmResetTest()}
                disabled={submitting}
              >
                {submitting ? "Mereset…" : "Ya, Reset Tes"}
              </button>
            </div>
          </>
        )}
      </AdminDialog>

      {/* Delete Student Destructive Confirm Dialog (autoFocus on Batal) */}
      <AdminDialog
        open={dialog.kind === "delete"}
        onClose={closeDialog}
        title="Hapus Mahasiswa?"
        maxWidth={440}
      >
        {dialog.kind === "delete" && (
          <>
            <p style={{ margin: 0, fontSize: 13 }}>
              Akun <strong>{dialog.student.fullName}</strong> (
              <span className="mono">{dialog.student.nim}</span>) beserta seluruh nilai, jawaban
              tes, dan rekomendasi akan dihapus permanen.
            </p>
            {dialogError && <div className="notice notice-danger">{dialogError}</div>}
            <div className="admin-dialog-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                autoFocus
                onClick={closeDialog}
                disabled={submitting}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => void handleConfirmDelete()}
                disabled={submitting}
              >
                {submitting ? "Menghapus…" : "Ya, Hapus"}
              </button>
            </div>
          </>
        )}
      </AdminDialog>
    </>
  );
}
