"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUp,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Compass,
  Cpu,
  FileBadge2,
  FileSpreadsheet,
  HelpCircle,
  LogIn,
  ShieldCheck,
} from "lucide-react";
import {
  COURSES,
  SPECIALIZATIONS,
  UNM_GRADE_CONVERSIONS,
  type CourseMaster,
  type SpecializationCode,
} from "@/lib/curriculum";
import { PublicNavbar } from "@/components/PublicNavbar";
import { PublicCurriculumExplorer } from "@/components/PublicCurriculumExplorer";

const SPEC_ICONS: Record<SpecializationCode, typeof Cpu> = {
  "ES-01": Cpu,
  "SC-02": BrainCircuit,
  "JDF-03": ShieldCheck,
};

const WORKFLOW_STEPS = [
  {
    num: "01",
    icon: LogIn,
    title: "Masuk & Pilih Peminatan Awal",
    desc: "Masuk menggunakan akun mahasiswa dan pilih peminatan awal sebagai pembanding di dashboard.",
  },
  {
    num: "02",
    icon: FileSpreadsheet,
    title: "Input Transkrip Sem 1–4",
    desc: "Impor Excel, unggah PDF SIAKAD, atau isi manual nilai huruf resmi untuk 32 mata kuliah (90 SKS).",
  },
  {
    num: "03",
    icon: ClipboardCheck,
    title: "Tes Kompetensi 30 Soal",
    desc: "Kerjakan 30 soal objektif (maksimal 3× percobaan); skor kompetensi dihitung dari nilai rata-rata.",
  },
  {
    num: "04",
    icon: FileBadge2,
    title: "Hasil Fuzzy & Surat Dosen PA",
    desc: "Sistem menghitung skor kelayakan 0–100% dan menyiapkan surat rekomendasi PDF untuk Dosen PA.",
  },
] as const;

const INITIAL_CORE_COURSES_LIMIT = 4;

const FAQ_ITEMS = [
  {
    q: "Siapa yang dapat menggunakan SI-PINAT?",
    a: "SI-PINAT diperuntukkan bagi mahasiswa Program Studi Teknik Komputer JTIK FT UNM yang telah menempuh mata kuliah Semester 1–4 dan bersiap memilih jalur peminatan. Akun mahasiswa didaftarkan dan dikelola oleh administrator program studi.",
  },
  {
    q: "Apa fungsi memilih peminatan awal di tahap 1?",
    a: "Pilihan peminatan awal berfungsi sebagai pembanding atau cek keselarasan minat pribadi Anda terhadap hasil objektif sistem pada dashboard. Pilihan ini tidak memengaruhi bobot maupun skor akhir perhitungan Fuzzy Sugeno Orde-0.",
  },
  {
    q: "Berapa kali tes kompetensi dapat dikerjakan dan bagaimana perhitungannya?",
    a: "Mahasiswa dapat mengerjakan tes kompetensi maksimal 3 kali (10 soal per jalur dari total 30 soal per sesi). Hasil percobaan ke-1 langsung tampil, dan jika mengulang hingga ke-2 atau ke-3, sistem menghitung rata-rata skor dari seluruh percobaan sebelum mengunci tes secara permanen.",
  },
  {
    q: "Apakah hasil rekomendasi SI-PINAT bersifat mengikat?",
    a: "Tidak. Hasil SI-PINAT merupakan rekomendasi pendukung keputusan berbasis data transkrip dan skor tes yang dicetak dalam bentuk surat rekomendasi untuk bahan konsultasi akademik bersama Dosen Pembimbing Akademik (Dosen PA).",
  },
  {
    q: "Bagaimana jika mahasiswa lupa password atau nilai transkrip salah input?",
    a: "Nilai transkrip tetap dapat diperbaiki di workspace meskipun tes kompetensi sudah terkunci, dan hasil rekomendasi akan otomatis dihitung ulang. Jika lupa password atau akun belum terdaftar, silakan hubungi administrator Program Studi Teknik Komputer JTIK FT UNM.",
  },
] as const;

export function PublicLandingPage({ sessionRole }: { sessionRole: "student" | "admin" | null }) {
  const [courses, setCourses] = useState<CourseMaster[]>(COURSES);
  const [revealReady, setRevealReady] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [expandedSpecs, setExpandedSpecs] = useState<Record<string, boolean>>({});
  const pageRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  function toggleSpecCourses(code: string) {
    setExpandedSpecs((prev) => ({ ...prev, [code]: !prev[code] }));
  }

  useEffect(() => {
    const bar = progressBarRef.current;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    const updateProgress = () => {
      rafId = 0;
      setShowScrollTop(window.scrollY > 420);
      if (bar && !reduced) {
        const docHeight =
          document.documentElement.scrollHeight - window.innerHeight;
        const progress =
          docHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / docHeight)) : 0;
        bar.style.setProperty("--scroll-progress", progress.toFixed(4));
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };

    updateProgress();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => {
    const root = pageRef.current;
    if (!root) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || typeof IntersectionObserver === "undefined") {
      root.querySelectorAll("[data-reveal]").forEach((el) => el.classList.add("is-visible"));
      return;
    }

    setRevealReady(true);
    const targets = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -32px 0px" }
    );
    for (const el of targets) {
      io.observe(el);
    }

    const fallbackTimer = window.setTimeout(() => {
      for (const el of targets) {
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 1.15) {
          el.classList.add("is-visible");
        }
      }
    }, 500);

    return () => {
      window.clearTimeout(fallbackTimer);
      io.disconnect();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/courses")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json?.ok && Array.isArray(json.data?.courses) && json.data.courses.length > 0) {
          setCourses(json.data.courses as CourseMaster[]);
        }
      })
      .catch(() => {
        // Pertahankan katalog default statis jika API belum tersedia
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const totalCredits = courses.reduce((sum, course) => sum + course.credits, 0);
  const esCoreCount = courses.filter((c) => c.weights["ES-01"] > 0).length;
  const scCoreCount = courses.filter((c) => c.weights["SC-02"] > 0).length;
  const jdfCoreCount = courses.filter((c) => c.weights["JDF-03"] > 0).length;
  const commonCount = courses.filter(
    (c) => c.weights["ES-01"] <= 0 && c.weights["SC-02"] <= 0 && c.weights["JDF-03"] <= 0
  ).length;
  const primaryHref =
    sessionRole === "student" ? "/workspace" : sessionRole === "admin" ? "/admin" : "/login";
  const primaryLabel =
    sessionRole === "student"
      ? "Buka Workspace"
      : sessionRole === "admin"
        ? "Buka Panel Admin"
        : "Masuk";
  const currentYear = new Date().getFullYear();

  return (
    <div ref={pageRef} className={`pub-page${revealReady ? " has-reveal" : ""}`}>
      <div className="pub-scroll-progress" aria-hidden="true">
        <div ref={progressBarRef} className="pub-scroll-progress-bar" />
      </div>
      <PublicNavbar sessionRole={sessionRole} />

      <main>
        {/* Hero */}
        <section className="pub-hero">
          <div className="pub-hero-bg" aria-hidden="true" />
          <div className="pub-hero-scrim" aria-hidden="true" />
          <div className="pub-container">
            <div className="pub-hero-grid">
              <div className="pub-hero-copy">
                <span className="pub-hero-eyebrow">Prodi Teknik Komputer · JTIK FT UNM</span>
                <h1 className="pub-hero-title">
                  Sistem Pendukung Keputusan Jalur Peminatan Teknik Komputer UNM
                </h1>
                <p className="pub-hero-desc">
                  Rekomendasi jalur peminatan berbasis transkrip akademik dan tes kompetensi
                  menggunakan metode Fuzzy Sugeno Orde-0
                </p>
                <div className="pub-hero-actions">
                  {sessionRole ? (
                    <Link href={primaryHref} className="btn btn-gold">
                      <span>{primaryLabel}</span>
                      <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                    </Link>
                  ) : null}
                  <a
                    href="#peminatan"
                    className={sessionRole ? "btn btn-ghost-light" : "btn btn-gold"}
                  >
                    <Compass size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span>Pelajari 3 Peminatan</span>
                  </a>
                  {!sessionRole ? (
                    <a href="#alur" className="btn btn-ghost-light">
                      <span>Lihat Alur Penggunaan</span>
                      <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                    </a>
                  ) : null}
                </div>
              </div>

              <aside className="pub-hero-panel" aria-label="Tiga Jalur Peminatan">
                <div className="pub-hero-panel-head">
                  <strong>Tiga Jalur Peminatan</strong>
                </div>
                <div className="pub-hero-track-list">
                  {SPECIALIZATIONS.map((spec) => {
                    const SpecIcon = SPEC_ICONS[spec.code];
                    return (
                      <a
                        key={spec.code}
                        href="#peminatan"
                        className="pub-hero-track-row"
                      >
                        <span className="pub-hero-track-icon" aria-hidden="true">
                          <SpecIcon size={18} strokeWidth={1.75} />
                        </span>
                        <div className="pub-hero-track-meta">
                          <strong>{spec.name}</strong>
                          <span>{spec.tagline}</span>
                        </div>
                      </a>
                    );
                  })}
                </div>
              </aside>
            </div>

            <div className="pub-metrics-strip">
              <div className="pub-metric-card">
                <div className="pub-metric-value mono">{SPECIALIZATIONS.length} Jalur</div>
                <div className="pub-metric-label">Peminatan Utama</div>
              </div>
              <div className="pub-metric-card">
                <div className="pub-metric-value mono">
                  {courses.length} MK • {totalCredits} SKS
                </div>
                <div className="pub-metric-label">Kurikulum Sem 1–4</div>
              </div>
              <div className="pub-metric-card">
                <div className="pub-metric-value mono">30 Soal</div>
                <div className="pub-metric-label">Tes Kompetensi Maks. 3×</div>
              </div>
              <div className="pub-metric-card">
                <div className="pub-metric-value">Sugeno Orde-0</div>
                <div className="pub-metric-label">MIN &amp; Weighted Average</div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 1: Specializations */}
        <section id="peminatan" className="pub-section">
          <div className="pub-container">
            <div className="pub-section-head" data-reveal="">
              <span className="eyebrow">Tiga Jalur Peminatan</span>
              <h2 className="pub-section-title">Fokus Keahlian &amp; Mata Kuliah Inti</h2>
            </div>

            <div className="pub-spec-grid" data-reveal="">
              {SPECIALIZATIONS.map((spec) => {
                const Icon = SPEC_ICONS[spec.code];
                const coreCourses = courses.filter(
                  (course) => course.weights[spec.code] > 0
                );
                const isExpanded = Boolean(expandedSpecs[spec.code]);
                const hasMoreCourses = coreCourses.length > INITIAL_CORE_COURSES_LIMIT;
                const visibleCourses = isExpanded
                  ? coreCourses
                  : coreCourses.slice(0, INITIAL_CORE_COURSES_LIMIT);

                return (
                  <article
                    key={spec.code}
                    className="pub-spec-card"
                    data-spec={spec.code}
                  >
                    <div className="pub-spec-head">
                      <span className="pub-spec-icon" aria-hidden="true">
                        <Icon size={20} strokeWidth={1.75} />
                      </span>
                      <span className="pub-spec-code">{spec.code}</span>
                    </div>

                    <h3 className="pub-spec-title">{spec.name}</h3>
                    <p className="pub-spec-tagline">{spec.tagline}</p>
                    <p className="pub-spec-desc">{spec.description}</p>

                    <div className="pub-spec-courses-box">
                      <div className="pub-spec-sublabel">
                        <span>Mata Kuliah Inti</span>
                        <span className="pub-spec-count">{coreCourses.length} MK</span>
                      </div>
                      <div className="pub-chip-list">
                        {visibleCourses.map((course) => (
                          <span key={course.code} className="pub-chip">
                            {course.name}
                          </span>
                        ))}
                      </div>
                      {hasMoreCourses && (
                        <button
                          type="button"
                          className="pub-spec-readall"
                          onClick={() => toggleSpecCourses(spec.code)}
                          aria-expanded={isExpanded}
                        >
                          {isExpanded ? (
                            <>
                              <span>Ringkas mata kuliah</span>
                              <ChevronUp size={15} strokeWidth={2} aria-hidden="true" />
                            </>
                          ) : (
                            <>
                              <span>Lihat semua ({coreCourses.length} MK)</span>
                              <ChevronDown size={15} strokeWidth={2} aria-hidden="true" />
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section 2: Workflow */}
        <section id="alur" className="pub-section pub-section-alt">
          <div className="pub-container">
            <div className="pub-section-head" data-reveal="">
              <span className="eyebrow">Alur Penggunaan</span>
              <h2 className="pub-section-title">Empat Tahap di Workspace Mahasiswa</h2>
            </div>

            <div className="pub-steps-timeline">
              <div className="pub-steps-grid" data-reveal="">
                {WORKFLOW_STEPS.map(({ num, icon: StepIcon, title, desc }, idx) => (
                  <article key={num} className="pub-step-card">
                    <div className="pub-step-marker">
                      <div className="pub-step-num" aria-hidden="true">
                        <StepIcon size={18} strokeWidth={1.85} />
                      </div>
                      <span className="pub-step-badge">Tahap {idx + 1}</span>
                    </div>
                    <h3 className="pub-step-title">{title}</h3>
                    <p className="pub-step-desc">{desc}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Methodology & Grade Scale */}
        <section id="metode" className="pub-section">
          <div className="pub-container">
            <div className="pub-section-head" data-reveal="">
              <span className="eyebrow">Transparansi Metodologi</span>
              <h2 className="pub-section-title">
                Metode Fuzzy Sugeno Orde-0 &amp; Konversi Nilai UNM
              </h2>
              <p className="pub-section-desc">
                Evaluasi deterministik berdasarkan parameter keanggotaan dan skala nilai resmi UNM
              </p>
            </div>

            <div className="pub-method-grid" data-reveal="">
              <div className="pub-panel">
                <h3 className="pub-panel-title">Cara Kerja Fuzzy Sugeno Orde-0</h3>

                <div className="pub-fuzzy-steps">
                  <div className="pub-fuzzy-step">
                    <span className="pub-fuzzy-step-badge mono">1</span>
                    <div>
                      <strong>Skor Akademik Terbobot &amp; Tes Kompetensi</strong>
                      <p>
                        Nilai transkrip dinormalisasi (<span className="mono">0–100</span>) lalu
                        dihitung rata-rata terbobot <span className="mono">SKS × bobot</span> tiap
                        jalur dan dipasangkan dengan skor tes kompetensi (10 soal/jalur).
                      </p>
                    </div>
                  </div>

                  <div className="pub-fuzzy-step">
                    <span className="pub-fuzzy-step-badge mono">2</span>
                    <div>
                      <strong>Fuzzifikasi Segitiga UNM (0–50–100)</strong>
                      <p>
                        Setiap input dipetakan ke 3 himpunan kurva segitiga:{" "}
                        <span className="mono">Rendah [0, 0, 50]</span>,{" "}
                        <span className="mono">Sedang [0, 50, 100]</span>, dan{" "}
                        <span className="mono">Tinggi [50, 100, 100]</span>.
                      </p>
                    </div>
                  </div>

                  <div className="pub-fuzzy-step">
                    <span className="pub-fuzzy-step-badge mono">3</span>
                    <div>
                      <strong>9 Aturan MIN &amp; 5 Konstanta Singleton</strong>
                      <p>
                        Aturan <span className="mono">R1–R9</span> menghitung{" "}
                        <span className="mono">αᵢ = MIN(μ_Akademik, μ_Tes)</span> dan
                        memetakannya ke konstanta singleton <span className="mono">0, 25, 50, 75, 100</span>.
                      </p>
                    </div>
                  </div>

                  <div className="pub-fuzzy-step">
                    <span className="pub-fuzzy-step-badge mono">4</span>
                    <div>
                      <strong>Defuzzifikasi Weighted Average</strong>
                      <p>
                        Skor akhir <span className="mono">Z* = Σ(αᵢ · zᵢ) / Σ(αᵢ)</span> dihitung
                        analitik pada rentang penuh <span className="mono">0,00%–100,00%</span>.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pub-svg-wrap">
                  <svg
                    viewBox="0 0 360 150"
                    role="img"
                    aria-labelledby="pub-fuzzy-svg-title pub-fuzzy-svg-desc"
                    style={{ width: "100%", height: "auto", display: "block" }}
                  >
                    <title id="pub-fuzzy-svg-title">
                      Grafik Fungsi Keanggotaan Input Segitiga UNM Fuzzy Sugeno Orde-0
                    </title>
                    <desc id="pub-fuzzy-svg-desc">
                      Tiga kurva keanggotaan input Segitiga UNM pada domain 0 sampai 100: Rendah
                      segitiga pada 0, 0, 50; Sedang segitiga pada 0, 50, 100; dan Tinggi segitiga
                      pada 50, 100, 100. Variabel output memakai 5 konstanta singleton Sugeno
                      Orde-0 pada 0, 25, 50, 75, 100.
                    </desc>

                    {/* Horizontal gridlines */}
                    <line
                      x1="34"
                      y1="20"
                      x2="344"
                      y2="20"
                      stroke="#E2E0D8"
                      strokeDasharray="3 3"
                    />
                    <line
                      x1="34"
                      y1="72"
                      x2="344"
                      y2="72"
                      stroke="#E2E0D8"
                      strokeDasharray="3 3"
                    />
                    {/* Axes */}
                    <line x1="34" y1="16" x2="34" y2="124" stroke="#BFC7DD" strokeWidth="1.2" />
                    <line x1="34" y1="124" x2="344" y2="124" stroke="#BFC7DD" strokeWidth="1.2" />

                    {/* Key vertex guides (25, 50, 75) */}
                    <line
                      x1="111.5"
                      y1="20"
                      x2="111.5"
                      y2="124"
                      stroke="#E9E6DE"
                      strokeDasharray="2 3"
                    />
                    <line
                      x1="189"
                      y1="20"
                      x2="189"
                      y2="124"
                      stroke="#E9E6DE"
                      strokeDasharray="2 3"
                    />
                    <line
                      x1="266.5"
                      y1="20"
                      x2="266.5"
                      y2="124"
                      stroke="#E9E6DE"
                      strokeDasharray="2 3"
                    />

                    {/* Shaded regions (Segitiga UNM) */}
                    <polygon points="34,124 34,20 189,124" fill="rgba(168, 32, 42, 0.08)" />
                    <polygon points="34,124 189,20 344,124" fill="rgba(106, 127, 192, 0.14)" />
                    <polygon points="189,124 344,20 344,124" fill="rgba(1, 30, 96, 0.1)" />

                    {/* Membership curves */}
                    <polyline
                      className="pub-svg-curve pub-svg-curve-1"
                      pathLength={100}
                      fill="none"
                      stroke="#A8202A"
                      strokeWidth="2.2"
                      points="34,20 189,124"
                    />
                    <polyline
                      className="pub-svg-curve pub-svg-curve-2"
                      pathLength={100}
                      fill="none"
                      stroke="#6A7FC0"
                      strokeWidth="2.2"
                      points="34,124 189,20 344,124"
                    />
                    <polyline
                      className="pub-svg-curve pub-svg-curve-3"
                      pathLength={100}
                      fill="none"
                      stroke="#011E60"
                      strokeWidth="2.2"
                      points="189,124 344,20"
                    />

                    {/* Set Labels */}
                    <text
                      x="52"
                      y="13"
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill="#A8202A"
                    >
                      Rendah
                    </text>
                    <text
                      x="189"
                      y="13"
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill="#4B5F9E"
                    >
                      Sedang
                    </text>
                    <text
                      x="326"
                      y="13"
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill="#011E60"
                    >
                      Tinggi
                    </text>

                    {/* Y ticks */}
                    <text x="28" y="24" textAnchor="end" fontSize="9.5" fill="#4C5670">
                      1.0
                    </text>
                    <text x="28" y="76" textAnchor="end" fontSize="9.5" fill="#4C5670">
                      0.5
                    </text>
                    <text x="28" y="127" textAnchor="end" fontSize="9.5" fill="#4C5670">
                      0.0
                    </text>

                    {/* X ticks (Skala UNM 0-25-50-75-100) */}
                    {[
                      { label: "0", x: 34 },
                      { label: "25", x: 111.5 },
                      { label: "50", x: 189 },
                      { label: "75", x: 266.5 },
                      { label: "100", x: 344 },
                    ].map((tick) => (
                      <text
                        key={tick.label}
                        x={tick.x}
                        y="139"
                        textAnchor="middle"
                        fontSize="9.5"
                        fill="#4C5670"
                      >
                        {tick.label}
                      </text>
                    ))}
                  </svg>
                </div>
              </div>

              <div className="pub-panel">
                <h3 className="pub-panel-title">Konversi Nilai Resmi UNM (12 Tingkat)</h3>
                <p className="pub-panel-desc">
                  Peraturan Rektor UNM No. 2 Tahun 2025 Pasal 37 ayat (6) &amp; (7)
                </p>

                <div className="pub-grade-table-wrap">
                  <table className="pub-grade-table">
                    <thead>
                      <tr>
                        <th>Huruf</th>
                        <th>Bobot Mutu</th>
                        <th>Skala (0–100)</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {UNM_GRADE_CONVERSIONS.map((grade) => (
                        <tr key={grade.letter}>
                          <td className="mono">
                            <strong>{grade.letter}</strong>
                          </td>
                          <td className="mono">{grade.points.toFixed(2).replace(".", ",")}</td>
                          <td className="mono">{grade.normalized.toFixed(2).replace(".", ",")}</td>
                          <td>
                            <span
                              className={grade.passing ? "pub-status-pass" : "pub-status-fail"}
                            >
                              {grade.passing ? "Lulus" : "Tidak Lulus"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Interactive Curriculum Explorer */}
        <section id="kurikulum" className="pub-section pub-section-alt">
          <div className="pub-container">
            <div className="pub-section-head" data-reveal="">
              <span className="eyebrow">Katalog Kurikulum Terbobot</span>
              <h2 className="pub-section-title">
                {courses.length} Mata Kuliah Semester 1–4 ({totalCredits} SKS)
              </h2>
              <p className="pub-section-desc">
                Pemetaan bobot MK inti (<span className="mono">{esCoreCount} ES</span>,{" "}
                <span className="mono">{scCoreCount} SC</span>,{" "}
                <span className="mono">{jdfCoreCount} JDF</span>) dan{" "}
                <span className="mono">{commonCount} MK</span> umum untuk tiap jalur peminatan.
              </p>
            </div>

            <div data-reveal="">
              <PublicCurriculumExplorer courses={courses} />
            </div>
          </div>
        </section>

        {/* Section 5: FAQ */}
        <section id="faq" className="pub-section">
          <div className="pub-container">
            <div className="pub-faq-layout" data-reveal="">
              <div className="pub-faq-intro">
                <span className="eyebrow">Pertanyaan Umum</span>
                <h2 className="pub-section-title">Ketentuan &amp; Informasi Penggunaan</h2>

                <div className="pub-faq-aside-card">
                  <div className="pub-faq-aside-title">Ringkasan Ketentuan Cepat</div>
                  <ul className="pub-faq-aside-list">
                    <li>
                      <CheckCircle2 size={16} strokeWidth={1.5} aria-hidden="true" />
                      <span>Akun NIM dikelola Admin Prodi TEKOM UNM</span>
                    </li>
                    <li>
                      <CheckCircle2 size={16} strokeWidth={1.5} aria-hidden="true" />
                      <span>Tes 30 soal maks. 3× (rata-rata); nilai transkrip bisa diperbaiki</span>
                    </li>
                    <li>
                      <CheckCircle2 size={16} strokeWidth={1.5} aria-hidden="true" />
                      <span>Hasil berupa surat rekomendasi untuk konsultasi Dosen PA</span>
                    </li>
                  </ul>
                </div>
              </div>

              <div className="pub-faq-list">
                {FAQ_ITEMS.map((item, idx) => (
                  <details key={item.q} className="pub-faq-item" open={idx === 0}>
                    <summary className="pub-faq-summary">
                      <span className="pub-faq-icon" aria-hidden="true">
                        <HelpCircle size={16} strokeWidth={1.5} aria-hidden="true" />
                      </span>
                      <span>{item.q}</span>
                    </summary>
                    <div className="pub-faq-answer">{item.a}</div>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Pre-footer CTA */}
        <section className="pub-section pub-section-alt pub-cta-band">
          <div className="pub-container">
            <div className="pub-cta-box" data-reveal="">
              <div>
                <h2 className="pub-cta-title">
                  {sessionRole === "student"
                    ? "Lanjutkan Evaluasi Peminatan Anda"
                    : sessionRole === "admin"
                      ? "Kelola Data & Evaluasi di Panel Admin"
                      : "Siap Mengetahui Peminatan yang Paling Sesuai?"}
                </h2>
                <p className="pub-cta-desc">
                  Masuk ke workspace untuk melengkapi evaluasi dan mencetak surat rekomendasi
                </p>
              </div>
              <div className="pub-cta-actions">
                <Link href={primaryHref} className="btn btn-gold">
                  <span>{primaryLabel}</span>
                  <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="pub-footer">
        <div className="pub-container">
          <div className="pub-footer-grid">
            <div className="pub-footer-brand">
              <div className="pub-brand">
                <img
                  src="/images/logo-unm-white.png"
                  alt="Logo Universitas Negeri Makassar"
                  width={36}
                  height={36}
                  style={{ objectFit: "contain", flexShrink: 0 }}
                />
                <span className="pub-brand-divider" aria-hidden="true" />
                <div className="pub-brand-text">
                  <strong>SI-PINAT</strong>
                  <small>Teknik Komputer • UNM</small>
                </div>
              </div>
            </div>

            <div className="pub-footer-col">
              <h3 className="pub-footer-heading">Navigasi</h3>
              <ul className="pub-footer-links">
                <li>
                  <a href="#peminatan">3 Jalur Peminatan</a>
                </li>
                <li>
                  <a href="#alur">Alur Penggunaan</a>
                </li>
                <li>
                  <a href="#metode">Metode Fuzzy Sugeno Orde-0</a>
                </li>
                <li>
                  <a href="#kurikulum">Kurikulum 32 MK</a>
                </li>
                <li>
                  <a href="#faq">FAQ</a>
                </li>
              </ul>
            </div>

            <div className="pub-footer-col">
              <h3 className="pub-footer-heading">Akses Portal</h3>
              <ul className="pub-footer-links">
                <li>
                  <Link href="/login">Masuk (Mahasiswa &amp; Admin)</Link>
                </li>
                <li>
                  <Link href="/workspace">Workspace Mahasiswa</Link>
                </li>
                <li>
                  <Link href="/admin">Panel Admin</Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="pub-footer-bottom">
            <span>© {currentYear} Prodi Teknik Komputer JTIK FT UNM</span>
            <span>Metode Fuzzy Sugeno Orde-0 • Skala Nilai UNM 2025</span>
          </div>
        </div>
      </footer>

      <button
        type="button"
        className={`pub-scroll-top${showScrollTop ? " is-visible" : ""}`}
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        aria-label="Kembali ke atas"
        title="Kembali ke atas"
      >
        <ArrowUp size={18} strokeWidth={2.2} aria-hidden="true" />
      </button>
    </div>
  );
}

export default PublicLandingPage;
