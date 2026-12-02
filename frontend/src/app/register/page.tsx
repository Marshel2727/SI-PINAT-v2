"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Lock,
  User,
  UserPlus,
} from "lucide-react";
import { LoginTrackArtwork } from "@/components/LoginTrackArtwork";

interface RegisteredStudentSummary {
  nim: string;
  fullName: string;
  className: string | null;
  angkatan: number;
  semester: number;
}

export default function RegisterPage() {
  const [accessKey, setAccessKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [nim, setNim] = useState("");
  const [fullName, setFullName] = useState("");
  const [className, setClassName] = useState("");
  const [angkatan, setAngkatan] = useState("2025");
  const [semester, setSemester] = useState("4");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdStudent, setCreatedStudent] = useState<RegisteredStudentSummary | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setCreatedStudent(null);

    if (password !== confirmPassword) {
      setErrorMsg("Konfirmasi kata sandi tidak sama.");
      return;
    }

    const angkatanNum = Number.parseInt(angkatan, 10);
    const semesterNum = Number.parseInt(semester, 10);
    if (!Number.isFinite(angkatanNum) || !Number.isFinite(semesterNum)) {
      setErrorMsg("Angkatan dan semester harus berupa angka yang valid.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessKey,
          nim,
          fullName,
          className: className.trim() ? className.trim() : null,
          angkatan: angkatanNum,
          semester: semesterNum,
          password,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "Registrasi gagal.");
        return;
      }

      const st = json.data?.student as RegisteredStudentSummary | undefined;
      if (st) {
        setCreatedStudent(st);
      }
      setNim("");
      setFullName("");
      setClassName("");
      setPassword("");
      setConfirmPassword("");
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-concept-shell">
      <LoginTrackArtwork />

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

      <section
        className="login-concept-card register-concept-card"
        aria-labelledby="register-heading"
      >
        <h1 id="register-heading" className="login-concept-title">
          Registrasi Akun
        </h1>
        <p className="login-concept-subtitle">
          Pendaftaran internal mahasiswa Program Studi Teknik Komputer UNM dengan kode akses
        </p>

        <form onSubmit={handleSubmit} className="login-concept-form">
          <div className="pill-field">
            <input
              id="reg-access-key"
              type={showKey ? "text" : "password"}
              autoComplete="off"
              aria-label="Kode Akses Registrasi"
              placeholder="Kode Akses Registrasi"
              value={accessKey}
              onChange={(e) => setAccessKey(e.target.value)}
              required
              autoFocus
            />
            <button
              type="button"
              aria-label={showKey ? "Sembunyikan kode akses" : "Tampilkan kode akses"}
              onClick={() => setShowKey((v) => !v)}
              className="pill-icon-btn"
              title={showKey ? "Sembunyikan kode akses" : "Lihat kode akses"}
            >
              {showKey ? <EyeOff size={16} strokeWidth={1.5} /> : <KeyRound size={16} strokeWidth={1.5} />}
            </button>
          </div>

          <div className="pill-field">
            <input
              id="reg-nim"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              aria-label="NIM Mahasiswa"
              placeholder="NIM Mahasiswa (8–20 digit)"
              value={nim}
              onChange={(e) => setNim(e.target.value)}
              required
            />
            <span className="pill-icon" aria-hidden="true">
              <User size={16} strokeWidth={1.5} />
            </span>
          </div>

          <div className="pill-field">
            <input
              id="reg-fullname"
              type="text"
              autoComplete="name"
              aria-label="Nama Lengkap Mahasiswa"
              placeholder="Nama Lengkap"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
            <span className="pill-icon" aria-hidden="true">
              <UserPlus size={16} strokeWidth={1.5} />
            </span>
          </div>

          <div className="register-meta-grid">
            <div className="pill-field">
              <input
                id="reg-class"
                type="text"
                autoComplete="off"
                aria-label="Kelas"
                placeholder="Kelas (TEKOM B)"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
              />
              <span className="pill-icon" aria-hidden="true">
                <GraduationCap size={16} strokeWidth={1.5} />
              </span>
            </div>

            <div className="pill-field">
              <input
                id="reg-angkatan"
                type="number"
                inputMode="numeric"
                min={2015}
                max={2035}
                aria-label="Angkatan"
                placeholder="Angkatan"
                value={angkatan}
                onChange={(e) => setAngkatan(e.target.value)}
                required
              />
            </div>

            <div className="pill-field">
              <input
                id="reg-semester"
                type="number"
                inputMode="numeric"
                min={1}
                max={14}
                aria-label="Semester"
                placeholder="Smt"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="pill-field">
            <input
              id="reg-password"
              type={showPwd ? "text" : "password"}
              autoComplete="new-password"
              aria-label="Kata Sandi"
              placeholder="Kata Sandi (min. 8 karakter)"
              minLength={8}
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

          <div className="pill-field">
            <input
              id="reg-confirm-password"
              type={showPwd ? "text" : "password"}
              autoComplete="new-password"
              aria-label="Konfirmasi Kata Sandi"
              placeholder="Konfirmasi Kata Sandi"
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <span className="pill-icon" aria-hidden="true">
              <Lock size={16} strokeWidth={1.5} />
            </span>
          </div>

          <div className="login-concept-note">
            Prodi otomatis diatur ke <strong>Teknik Komputer UNM</strong>
          </div>

          {errorMsg && (
            <div className="login-concept-error" role="alert">
              <AlertCircle size={16} strokeWidth={1.5} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{errorMsg}</span>
            </div>
          )}

          {createdStudent && (
            <div className="register-concept-success" role="status">
              <CheckCircle2 size={16} strokeWidth={1.5} style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ flex: 1 }}>
                <div>
                  Akun <strong>{createdStudent.fullName}</strong> (<code>{createdStudent.nim}</code>) berhasil dibuat.
                </div>
                <Link href="/login" className="register-success-link">
                  Ke Halaman Login →
                </Link>
              </div>
            </div>
          )}

          <button type="submit" className="login-concept-submit" disabled={busy}>
            {busy ? "Mendaftarkan…" : "Daftarkan Akun"}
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
            Beranda
          </Link>
          <Link href="/login" className="login-about-trigger" style={{ textDecoration: "none" }}>
            Sudah punya akun? Masuk →
          </Link>
        </div>
      </section>
    </main>
  );
}
