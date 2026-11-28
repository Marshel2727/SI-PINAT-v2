"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { adminFetch, AdminApiError } from "@/lib/adminApi";
import type { AdminProfile } from "@/lib/adminTypes";
import {
  onFieldBlur,
  onFieldInput,
  onFieldInvalid,
  validateAdminForm,
} from "@/lib/adminValidation";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    adminFetch<{ admin: AdminProfile }>("/me")
      .then(() => {
        if (!cancelled) {
          router.replace("/admin");
        }
      })
      .catch(() => {
        // Stay on login page
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    if (!validateAdminForm(e.currentTarget)) return;

    setBusy(true);
    try {
      await adminFetch<{ admin: AdminProfile }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password }),
      });
      router.replace("/admin");
      router.refresh();
    } catch (err) {
      if (err instanceof AdminApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Gagal terhubung ke server.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="admin-login-shell">
      <section className="admin-login-card" aria-labelledby="admin-login-heading">
        <div className="admin-login-head">
          <img
            src="/images/logo-unm-dark.png"
            alt="Logo UNM"
            width={40}
            height={40}
            style={{ objectFit: "contain", flexShrink: 0 }}
          />
          <div>
            <h1
              id="admin-login-heading"
              style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "var(--navy)" }}
            >
              Login Admin SI-PINAT
            </h1>
            <p style={{ margin: 0, fontSize: 12, color: "var(--text-muted)" }}>
              Panel Prodi Teknik Komputer UNM
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="admin-form-grid">
          <div className="admin-field">
            <label htmlFor="admin-email">Email Admin</label>
            <input
              id="admin-email"
              type="email"
              autoComplete="username"
              placeholder="admin@unm.ac.id"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onInvalid={onFieldInvalid}
              onBlur={onFieldBlur}
              onInput={onFieldInput}
              required
              autoFocus
            />
            <span className="admin-field-error">Masukkan alamat email admin yang valid.</span>
          </div>

          <div className="admin-field">
            <label htmlFor="admin-password">Kata Sandi</label>
            <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
              <input
                id="admin-password"
                type={showPwd ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Minimal 6 karakter"
                style={{ paddingRight: 40 }}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onInvalid={onFieldInvalid}
                onBlur={onFieldBlur}
                onInput={onFieldInput}
                minLength={6}
                required
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                aria-label={showPwd ? "Sembunyikan sandi" : "Tampilkan sandi"}
                style={{
                  position: "absolute",
                  right: 6,
                  border: "none",
                  background: "transparent",
                  color: "var(--text-muted)",
                  cursor: "pointer",
                  display: "grid",
                  placeItems: "center",
                  padding: 4,
                }}
              >
                {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <span className="admin-field-error">Kata sandi wajib diisi (minimal 6 karakter).</span>
          </div>

          {errorMsg && (
            <div className="notice notice-danger" role="alert" style={{ display: "flex", gap: 8, alignItems: "center", padding: "9px 12px" }}>
              <AlertCircle size={15} style={{ flexShrink: 0 }} />
              <span>{errorMsg}</span>
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={busy}>
            <Lock size={15} aria-hidden="true" />
            <span>{busy ? "Memverifikasi…" : "Masuk Panel Admin"}</span>
          </button>
        </form>

        <div
          style={{
            marginTop: 14,
            paddingTop: 12,
            borderTop: "1px solid var(--border)",
            display: "flex",
            alignItems: "center",
            gap: 6,
            fontSize: 11.5,
            color: "var(--text-muted)",
          }}
        >
          <ShieldCheck size={14} color="var(--navy)" aria-hidden="true" />
          <span>Akses terbatas untuk admin Program Studi Teknik Komputer.</span>
        </div>

        <div style={{ marginTop: 16, textAlign: "center" }}>
          <Link
            href="/"
            style={{
              fontSize: 12.5,
              fontWeight: 600,
              color: "var(--text-muted)",
              textDecoration: "none",
            }}
          >
            ← Kembali ke Beranda SI-PINAT
          </Link>
        </div>
      </section>
    </main>
  );
}
