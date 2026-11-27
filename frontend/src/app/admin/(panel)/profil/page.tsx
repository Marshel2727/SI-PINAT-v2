"use client";

import { useState, type FormEvent } from "react";
import { KeyRound, Save } from "lucide-react";
import { useAdminSession } from "@/components/AdminShell";
import { adminFetch, AdminApiError, formatAdminDate } from "@/lib/adminApi";
import type { AdminProfile } from "@/lib/adminTypes";
import {
  onFieldBlur,
  onFieldInput,
  onFieldInvalid,
  validateAdminForm,
} from "@/lib/adminValidation";

export default function AdminProfilePage() {
  const { admin, setAdmin } = useAdminSession();

  const [fullName, setFullName] = useState(admin.fullName);
  const [savingName, setSavingName] = useState(false);
  const [nameFeedback, setNameFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdFeedback, setPwdFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  async function handleNameSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setNameFeedback(null);
    if (!validateAdminForm(e.currentTarget)) return;

    setSavingName(true);
    try {
      const res = await adminFetch<{ admin: AdminProfile }>("/profile", {
        method: "PATCH",
        body: JSON.stringify({ fullName: fullName.trim() }),
      });
      setAdmin(res.admin);
      setFullName(res.admin.fullName);
      setNameFeedback({ type: "ok", text: "Nama profil berhasil diperbarui." });
    } catch (err) {
      setNameFeedback({
        type: "err",
        text: err instanceof AdminApiError ? err.message : "Gagal memperbarui profil.",
      });
    } finally {
      setSavingName(false);
    }
  }

  async function handlePasswordSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPwdFeedback(null);
    if (!validateAdminForm(e.currentTarget)) return;

    setSavingPwd(true);
    try {
      const res = await adminFetch<{ admin: AdminProfile }>("/profile", {
        method: "PATCH",
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      setAdmin(res.admin);
      setCurrentPassword("");
      setNewPassword("");
      setPwdFeedback({ type: "ok", text: "Kata sandi admin berhasil diubah." });
    } catch (err) {
      setPwdFeedback({
        type: "err",
        text: err instanceof AdminApiError ? err.message : "Gagal mengubah kata sandi.",
      });
    } finally {
      setSavingPwd(false);
    }
  }

  return (
    <>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Profil Admin</h1>
          <p className="admin-page-sub">
            {admin.email} · Terdaftar {formatAdminDate(admin.createdAt)}
          </p>
        </div>
      </div>

      <div className="grid-2">
        <section className="admin-card">
          <h2 className="admin-card-title">Informasi Akun</h2>
          <form onSubmit={handleNameSubmit} noValidate className="admin-form-grid">
            <div className="admin-field">
              <label htmlFor="prof-email">Email</label>
              <input id="prof-email" type="email" value={admin.email} disabled />
            </div>

            <div className="admin-field">
              <label htmlFor="prof-name">Nama Lengkap</label>
              <input
                id="prof-name"
                type="text"
                minLength={2}
                maxLength={120}
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                onInvalid={onFieldInvalid}
                onBlur={onFieldBlur}
                onInput={onFieldInput}
              />
              <span className="admin-field-error">Nama minimal 2 karakter (maks. 120).</span>
            </div>

            {nameFeedback && (
              <div
                className={nameFeedback.type === "ok" ? "notice notice-success" : "notice notice-danger"}
                role={nameFeedback.type === "err" ? "alert" : "status"}
              >
                {nameFeedback.text}
              </div>
            )}

            <div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={savingName}>
                <Save size={14} aria-hidden="true" />
                <span>{savingName ? "Menyimpan…" : "Simpan Nama"}</span>
              </button>
            </div>
          </form>
        </section>

        <section className="admin-card">
          <h2 className="admin-card-title">Ubah Kata Sandi</h2>
          <form onSubmit={handlePasswordSubmit} noValidate className="admin-form-grid">
            <div className="admin-field">
              <label htmlFor="prof-cur-pwd">Kata Sandi Saat Ini</label>
              <input
                id="prof-cur-pwd"
                type="password"
                minLength={6}
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                onInvalid={onFieldInvalid}
                onBlur={onFieldBlur}
                onInput={onFieldInput}
              />
              <span className="admin-field-error">Masukkan kata sandi saat ini.</span>
            </div>

            <div className="admin-field">
              <label htmlFor="prof-new-pwd">Kata Sandi Baru</label>
              <input
                id="prof-new-pwd"
                type="password"
                minLength={8}
                maxLength={128}
                required
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                onInvalid={onFieldInvalid}
                onBlur={onFieldBlur}
                onInput={onFieldInput}
              />
              <span className="admin-field-error">Kata sandi baru minimal 8 karakter.</span>
            </div>

            {pwdFeedback && (
              <div
                className={pwdFeedback.type === "ok" ? "notice notice-success" : "notice notice-danger"}
                role={pwdFeedback.type === "err" ? "alert" : "status"}
              >
                {pwdFeedback.text}
              </div>
            )}

            <div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={savingPwd}>
                <KeyRound size={14} aria-hidden="true" />
                <span>{savingPwd ? "Memperbarui…" : "Perbarui Sandi"}</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </>
  );
}
