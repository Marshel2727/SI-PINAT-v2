"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, HelpCircle, Home, Lock, LogOut, User } from "lucide-react";
import { COURSES, SPECIALIZATIONS, type SpecializationCode } from "@/lib/curriculum";
import type { StudentDashboardPayload } from "@/lib/types";
import { TranscriptManager } from "./TranscriptManager";

const CompetencyTestView = dynamic(() =>
  import("./CompetencyTestView").then((m) => m.CompetencyTestView)
);
const OnboardingTour = dynamic(() =>
  import("./OnboardingTour").then((m) => m.OnboardingTour)
);
const ResultsDashboard = dynamic(() =>
  import("./ResultsDashboard").then((m) => m.ResultsDashboard)
);

export function WorkspaceApp({ initialData }: { initialData: StudentDashboardPayload }) {
  const router = useRouter();
  const [data, setData] = useState<StudentDashboardPayload>(initialData);
  const [preferredCode, setPreferredCode] = useState<SpecializationCode | null>(
    initialData.student.preferredSpecializationCode
  );
  const [tourOpen, setTourOpen] = useState<boolean>(!initialData.student.hasSeenOnboarding);
  const [savingPref, setSavingPref] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const pendingStepScrollRef = useRef<"test" | "results" | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const refreshData = useCallback(async () => {
    const res = await fetch("/api/me", { cache: "no-store" });
    if (res.status === 401 || res.status === 403) {
      router.push("/login");
      return;
    }
    const json = await res.json();
    if (json.ok && json.data) {
      setData(json.data);
      setPreferredCode(json.data.student.preferredSpecializationCode);
    }
  }, [router]);

  useEffect(() => {
    setPreferredCode(data.student.preferredSpecializationCode);
  }, [data.student.preferredSpecializationCode]);

  useEffect(() => {
    if (!menuOpen) return;
    function handlePointerDown(e: PointerEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMenuOpen(false);
      }
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  async function finishTour() {
    setTourOpen(false);
    if (!data.student.hasSeenOnboarding) {
      await fetch("/api/onboarding/complete", { method: "POST" });
      setData((prev) => ({
        ...prev,
        student: { ...prev.student, hasSeenOnboarding: true },
      }));
    }
  }

  async function selectPreference(code: SpecializationCode) {
    const fallbackCode = data.student.preferredSpecializationCode;
    setPreferredCode(code);
    setSavingPref(true);
    try {
      const res = await fetch("/api/preference", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferredCode: code }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setData((prev) => ({
          ...prev,
          student: { ...prev.student, preferredSpecializationCode: code },
        }));
      } else {
        setPreferredCode(fallbackCode);
      }
    } catch {
      setPreferredCode(fallbackCode);
    } finally {
      setSavingPref(false);
    }
  }

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Lanjutkan ke beranda publik meski permintaan logout gagal
    } finally {
      window.location.assign("/");
    }
  }

  const { student } = data;
  const activeCourses = data.courses && data.courses.length > 0 ? data.courses : COURSES;
  const attemptCount = student.testAttemptCount ?? (student.testLocked ? 3 : 0);
  const maxAttempts = student.maxTestAttempts ?? 3;
  const isRetaking = attemptCount > 0 && student.workflowStatus === "TESTING";
  const isCompleted = student.workflowStatus === "COMPLETED";
  const gradeCodeSet = new Set(data.grades.map((g) => g.courseCode));
  const hasGrades =
    activeCourses.length > 0 && activeCourses.every((c) => gradeCodeSet.has(c.code));

  useEffect(() => {
    const target = pendingStepScrollRef.current;
    if (!target) return;
    if (target === "results" && isCompleted) {
      pendingStepScrollRef.current = null;
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (target === "test" && hasGrades && preferredCode && !student.testLocked) {
      pendingStepScrollRef.current = null;
      requestAnimationFrame(() => {
        const el = document.querySelector('[data-tour="tour-step-test"]');
        el?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }, [isCompleted, hasGrades, preferredCode, student.testLocked]);

  const step1Done = Boolean(preferredCode);
  const step2Done = hasGrades;
  const step3Done = attemptCount > 0 && student.workflowStatus !== "TESTING";
  const step4Done = isCompleted;

  const steps = [
    {
      num: "1",
      title: "Peminatan Awal",
      subtitle: "Pembanding hasil",
      done: step1Done,
      active: !step1Done,
      locked: false,
    },
    {
      num: "2",
      title: "Transkrip Sem 1–4",
      subtitle: "Excel / PDF / Manual",
      done: step2Done,
      active: step1Done && !step2Done,
      locked: false,
    },
    {
      num: "3",
      title: "Tes Kompetensi",
      subtitle: student.testLocked
        ? `Terkunci (${attemptCount}/${maxAttempts})`
        : attemptCount > 0
          ? `Percobaan ${attemptCount}/${maxAttempts}`
          : `${data.activeQuestionCount ?? 30} Soal (Maks. ${maxAttempts}×)`,
      done: step3Done,
      active: step1Done && step2Done && !step3Done,
      locked: student.testLocked,
    },
    {
      num: "4",
      title: "Hasil & Surat PA",
      subtitle: "Fuzzy Sugeno Orde-0",
      done: step4Done,
      active: step1Done && step2Done && step3Done && !step4Done,
      locked: false,
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;
  const activeStep = steps.find((s) => s.active);
  const progressLabel = isCompleted
    ? "4 / 4 Tahap Selesai"
    : activeStep
      ? `Tahap ${activeStep.num} dari 4: ${activeStep.title}`
      : `${completedCount} / 4 Selesai`;

  return (
    <div>
      {/* Header Navy + Garis Bawah Gold */}
      <header className="topbar no-print">
        <div className="topbar-inner">
          <Link href="/" className="brand" style={{ textDecoration: "none" }}>
            <img
              src="/images/logo-unm-white.png"
              alt="Logo UNM"
              width={38}
              height={38}
              style={{ objectFit: "contain", flexShrink: 0 }}
            />
            <span
              aria-hidden="true"
              style={{
                width: 2,
                height: 30,
                background: "var(--gold)",
                borderRadius: 999,
                flexShrink: 0,
              }}
            />
            <div className="brand-text">
              <strong>SI-PINAT</strong>
              <small>Teknik Komputer · UNM</small>
            </div>
          </Link>

          <div className="topbar-menu" ref={menuRef}>
            <button
              type="button"
              className={`topbar-menu-trigger topbar-profile-trigger ${menuOpen ? "is-open" : ""}`}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="Menu profil dan akun mahasiswa"
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <span className="topbar-profile-avatar" aria-hidden="true">
                <User size={15} strokeWidth={2} />
              </span>
              <span className="topbar-profile-meta">
                <span className="topbar-profile-name">{student.fullName}</span>
                <span className="topbar-profile-sub">
                  {student.nim}
                  {student.className ? ` | ${student.className}` : ""}
                </span>
              </span>
              <ChevronDown
                size={15}
                style={{
                  transition: "transform 0.15s ease",
                  transform: menuOpen ? "rotate(180deg)" : "rotate(0deg)",
                  opacity: 0.85,
                  flexShrink: 0,
                }}
              />
            </button>

            {menuOpen && (
              <div className="topbar-dropdown" role="menu" aria-label="Menu pengaturan akun">
                <div className="topbar-dropdown-profile">
                  <div className="topbar-dropdown-nim-row">
                    <span className="topbar-dropdown-nim mono">
                      <User size={13} />
                      {student.nim}
                    </span>
                    <span className="topbar-dropdown-sem mono">Sem {student.semester}</span>
                  </div>
                  <div className="topbar-dropdown-name">{student.fullName}</div>
                  <div className="topbar-dropdown-meta">
                    {student.prodi}
                    {student.className
                      ? ` ${student.className.replace(/^TEKOM\s*/i, "").trim()}`
                      : ""}
                  </div>
                </div>

                <div className="topbar-dropdown-divider" />

                <Link
                  href="/"
                  role="menuitem"
                  className="topbar-dropdown-item"
                  style={{ textDecoration: "none" }}
                  onClick={() => setMenuOpen(false)}
                >
                  <Home size={15} />
                  <span>Beranda Publik</span>
                </Link>

                <button
                  type="button"
                  role="menuitem"
                  className="topbar-dropdown-item"
                  onClick={() => {
                    setMenuOpen(false);
                    setTourOpen(true);
                  }}
                >
                  <HelpCircle size={15} />
                  <span>Panduan</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  className="topbar-dropdown-item is-danger"
                  onClick={() => {
                    setMenuOpen(false);
                    void handleLogout();
                  }}
                >
                  <LogOut size={15} />
                  <span>Keluar</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
        {/* Indikator Progres Alur Pengerjaan (Timeline Terhubung, Non-Tombol) */}
        <section className="process-tracker no-print" aria-label="Progres proses asesmen">
          <div className="process-tracker-head">
            <span className="eyebrow" style={{ marginBottom: 0 }}>
              Alur proses rekomendasi
            </span>
            <span className="mono" style={{ fontSize: 12, fontWeight: 600, color: "var(--navy)" }}>
              {progressLabel}
            </span>
          </div>

          <ol className="process-timeline">
            {steps.map((step, idx) => {
              const stateClass = step.done ? "is-done" : step.active ? "is-active" : "is-upcoming";
              const connectorDone = step.done;
              return (
                <li key={step.num} className={`process-step ${stateClass}`}>
                  {idx > 0 && (
                    <span
                      className={`process-line process-line-left ${steps[idx - 1].done ? "filled" : ""}`}
                      aria-hidden="true"
                    />
                  )}
                  {idx < steps.length - 1 && (
                    <span
                      className={`process-line process-line-right ${connectorDone ? "filled" : ""}`}
                      aria-hidden="true"
                    />
                  )}

                  <div className="process-node" aria-hidden="true">
                    {step.locked ? (
                      <Lock size={14} />
                    ) : step.done ? (
                      <Check size={15} />
                    ) : (
                      <span>{step.num}</span>
                    )}
                  </div>

                  <div className="process-labels">
                    <div className="process-title">{step.title}</div>
                    <div className="process-sub">
                      {step.active ? "Sedang berlangsung" : step.done ? "Selesai" : step.subtitle}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Jika sudah selesai -> tampilkan Dasbor Hasil & Aksi Terbatas */}
        {isCompleted ? (
          <ResultsDashboard data={data} onRefresh={refreshData} />
        ) : (
          <div style={{ display: "grid", gap: 20 }}>
            {/* Info bila pengguna baru saja menghapus riwayat nilai dan skor tes sebelumnya sudah tersimpan */}
            {attemptCount > 0 && !isRetaking && (
              <div className="notice notice-gold">
                <strong>
                  Skor Tes Kompetensi Anda Sudah Tersimpan ({attemptCount}/{maxAttempts} Percobaan).
                </strong>{" "}
                Setelah Anda memilih peminatan awal dan menyimpan {activeCourses.length} nilai transkrip, sistem akan langsung menghitung ulang hasil rekomendasi dari rata-rata skor tes yang ada.
              </div>
            )}

            {!isRetaking && (
              <>
                {/* Tahap 1: Pilihan Peminatan Awal */}
                <section className="card card-accent-top" data-tour="tour-step-preference">
                  <div className="section-header" style={{ marginBottom: 14 }}>
                    <div>
                      <span className="eyebrow">Tahap 1: Peminatan Awal</span>
                      <h2 style={{ margin: "0 0 4px", fontSize: 19, color: "var(--navy)" }}>
                        Pilih Peminatan Awal Anda
                      </h2>
                      <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
                        Pilihan ini dicatat sebagai pembanding terhadap hasil Fuzzy Sugeno Orde-0 dan tidak mengubah bobot penilaian.
                      </p>
                    </div>
                    {savingPref && <span className="badge">Menyimpan…</span>}
                  </div>

                  <div className="spec-list" role="radiogroup" aria-label="Pilih Peminatan Awal">
                    {SPECIALIZATIONS.map((spec) => {
                      const selected = preferredCode === spec.code;
                      return (
                        <button
                          key={spec.code}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          className={`spec-option ${selected ? "is-selected" : ""}`}
                          onClick={() => void selectPreference(spec.code)}
                        >
                          <span className="spec-check" aria-hidden="true">
                            {selected && <Check size={13} strokeWidth={2.75} />}
                          </span>
                          <div className="spec-body">
                            <div className="spec-header">
                              <span className="spec-title">{spec.name}</span>
                            </div>
                            <p className="spec-desc">{spec.description}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Tahap 2: Transkrip Nilai */}
                <TranscriptManager
                  courses={activeCourses}
                  initialGrades={data.grades}
                  preferredCode={preferredCode}
                  isEditAfterComplete={false}
                  onSaved={async (recalculated) => {
                    pendingStepScrollRef.current = recalculated ? "results" : "test";
                    await refreshData();
                  }}
                />
              </>
            )}

            {/* Tahap 3: Tes Kompetensi (aktif setelah semua MK lengkap & belum terkunci) */}
            {!student.testLocked && (
              hasGrades && preferredCode ? (
                <CompetencyTestView
                  activeQuestionCount={data.activeQuestionCount ?? 30}
                  attemptNumber={Math.min(maxAttempts, attemptCount + 1)}
                  maxAttempts={maxAttempts}
                  autoResume={student.workflowStatus === "TESTING"}
                  onCompleted={async () => {
                    pendingStepScrollRef.current = "results";
                    await refreshData();
                  }}
                />
              ) : (
                <section className="card" data-tour="tour-step-test" style={{ opacity: 0.78 }}>
                  <span className="eyebrow">TAHAP 3: TES KOMPETENSI</span>
                  <h3 style={{ margin: "0 0 6px", color: "var(--navy)" }}>
                    Tes Kompetensi Belum Terbuka
                  </h3>
                  <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
                    Lengkapi pilihan peminatan awal dan simpan semua {activeCourses.length} nilai mata kuliah Semester 1–4 terlebih dahulu untuk membuka tes kompetensi.
                  </p>
                </section>
              )
            )}

            {/* Placeholder Tour Step 4 */}
            <section className="card" data-tour="tour-step-result" style={{ background: "var(--surface-alt)" }}>
              <span className="eyebrow">TAHAP 4: HASIL &amp; SURAT REKOMENDASI PA</span>
              <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
                Setelah tes selesai, halaman hasil rekomendasi Fuzzy Sugeno Orde-0 beserta tombol cetak Surat Rekomendasi PA (.PDF) dan fitur Edit Nilai akan tampil di sini.
              </p>
            </section>
          </div>
        )}
      </main>

      <OnboardingTour open={tourOpen} onFinish={() => void finishTour()} />
    </div>
  );
}
