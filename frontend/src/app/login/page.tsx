"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Home, Info, User, X } from "lucide-react";
import { LoginTrackArtwork } from "@/components/LoginTrackArtwork";
import { SPECIALIZATIONS } from "@/lib/curriculum";

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);

  useEffect(() => {
    if (!aboutOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setAboutOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [aboutOpen]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const cleaned = identifier.trim();
      const isAdminEmail = cleaned.includes("@");
      const endpoint = isAdminEmail ? "/api/admin/auth/login" : "/api/auth/login";
      const payload = isAdminEmail ? { email: cleaned, password } : { nim: cleaned, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      let json: { ok?: boolean; error?: string } | null = null;
      try {
        json = (await res.json()) as { ok?: boolean; error?: string };
      } catch {
        json = null;
      }
      if (!res.ok || !json?.ok) {
        setErrorMsg(json?.error || "Login gagal.");
        return;
      }
      router.push(isAdminEmail ? "/admin" : "/workspace");
      router.refresh();
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-concept-shell">
      {/* Ilustrasi Latar Peminatan + Gelombang Navy Bawah */}
      <LoginTrackArtwork />

      {/* Identitas Ringkas Kiri Atas dengan Logo Resmi UNM */}
      <Link href="/" className="login-concept-brand" style={{ textDecoration: "none" }}>
        <img
          src="/images/logo-unm-dark.png"
          alt="Logo Universitas Negeri Makassar"
          width={48}
          height={48}
          fetchPriority="high"
          className="login-unm-logo"
        />
        <span className="login-brand-divider" aria-hidden="true" />
        <div>
          <div className="login-concept-brand-title">SI-PINAT</div>
          <div className="login-concept-brand-sub">Teknik Komputer · UNM</div>
        </div>
      </Link>

      {/* Kartu Login di Tengah */}
      <section className="login-concept-card" aria-labelledby="login-heading">
        <h1 id="login-heading" className="login-concept-title">
          Masuk
        </h1>
        <p className="login-concept-subtitle">
          Sistem rekomendasi jalur peminatan Teknik Komputer UNM berdasarkan nilai transkrip dan tes kompetensi
        </p>

        <form onSubmit={handleSubmit} className="login-concept-form">
          <div className="pill-field">
            <input
              id="login-identifier"
              type="text"
              autoComplete="username"
              aria-label="NIM Mahasiswa atau Email Admin"
              placeholder="NIM Mahasiswa atau Email Admin"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
              autoFocus
            />
            <span className="pill-icon" aria-hidden="true">
              <User size={16} strokeWidth={1.5} />
            </span>
          </div>

          <div className="pill-field">
            <input
              id="pwd-input"
              type={showPwd ? "text" : "password"}
              autoComplete="current-password"
              aria-label="Kata Sandi"
              placeholder="Kata Sandi"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              aria-label={showPwd ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
              aria-pressed={showPwd}
              onClick={() => setShowPwd((v) => !v)}
              className="pill-icon-btn"
              title={showPwd ? "Sembunyikan sandi" : "Lihat sandi"}
            >
              {showPwd ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
            </button>
          </div>

          <div className="login-concept-note">
            Mahasiswa (NIM) &amp; Admin Prodi Teknik Komputer UNM
          </div>

          {errorMsg && (
            <div className="login-concept-error" role="alert">
              <AlertCircle size={16} strokeWidth={1.5} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{errorMsg}</span>
            </div>
          )}

          <button type="submit" className="login-concept-submit" disabled={busy}>
            {busy ? "Memverifikasi…" : "Masuk"}
          </button>
        </form>

        <div
          style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            gap: 16,
            marginTop: 16,
          }}
        >
          <Link href="/" className="login-about-trigger" style={{ textDecoration: "none" }}>
            <Home size={16} strokeWidth={1.5} /> Beranda
          </Link>
          <button
            type="button"
            className="login-about-trigger"
            onClick={() => setAboutOpen(true)}
          >
            <Info size={16} strokeWidth={1.5} /> Tentang Sistem
          </button>
        </div>
      </section>

      {/* Modal Popup Tentang Sistem */}
      {aboutOpen && (
        <div className="modal-backdrop" onClick={() => setAboutOpen(false)}>
          <div
            className="modal-box"
            style={{ maxWidth: 620 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Tentang Sistem SI-PINAT"
          >
            <div className="section-header" style={{ marginBottom: 12 }}>
              <div>
                <span className="eyebrow">Informasi sistem</span>
                <h2 style={{ margin: 0, fontSize: 20, color: "var(--navy)" }}>
                  Tentang SI-PINAT Teknik Komputer UNM
                </h2>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setAboutOpen(false)}
                aria-label="Tutup informasi sistem"
              >
                <X size={15} /> Tutup
              </button>
            </div>

            <p style={{ fontSize: 13.5, color: "var(--text-muted)", marginBottom: 14 }}>
              <strong>SI-PINAT</strong> membantu mahasiswa Program Studi Teknik Komputer UNM mengevaluasi kesesuaian jalur peminatan berdasarkan capaian nilai transkrip Semester 1–4 dan tes kompetensi teknis.
            </p>

            <h3 style={{ fontSize: 14, color: "var(--navy)", marginBottom: 8 }}>
              Tiga Jalur Peminatan
            </h3>
            <div style={{ display: "grid", gap: 8, marginBottom: 16 }}>
              {SPECIALIZATIONS.map((spec) => (
                <div
                  key={spec.code}
                  style={{
                    padding: "10px 12px",
                    borderRadius: 6,
                    background: "var(--surface-alt)",
                    border: "1px solid var(--border)",
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: 13.5, color: "var(--navy)" }}>
                    {spec.name}
                  </div>
                  <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>{spec.description}</div>
                </div>
              ))}
            </div>

            <h3 style={{ fontSize: 14, color: "var(--navy)", marginBottom: 6 }}>
              Alur Penggunaan
            </h3>
            <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: "var(--text)", display: "grid", gap: 4 }}>
              <li>Masuk memakai akun NIM Teknik Komputer yang terdaftar di database.</li>
              <li>Pilih peminatan awal dan isi nilai 32 mata kuliah (Excel, PDF Transkrip SIAKAD, atau manual).</li>
              <li>Kerjakan 30 soal tes kompetensi (dapat diulang maks. <strong>3 kali</strong>; sistem mengambil nilai rata-rata).</li>
              <li>Lihat hasil rekomendasi, edit nilai bila ada salah input, dan cetak surat rekomendasi untuk konsultasi Dosen PA.</li>
            </ol>
          </div>
        </div>
      )}
    </main>
  );
}
