"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Compass,
  Cpu,
  FileSpreadsheet,
  HelpCircle,
  ShieldCheck,
  Sparkles,
  Users,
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
    title: "Masuk & Pilih Peminatan Awal",
    desc: "Masuk menggunakan akun mahasiswa lalu pilih peminatan awal Anda sebagai tolok ukur pembanding keselarasan di dashboard.",
    tag: "Pembanding Minat",
    Icon: Compass,
  },
  {
    num: "02",
    title: "Input Transkrip Sem 1–4",
    desc: "Impor berkas Excel, unggah PDF SIAKAD, atau isi manual nilai huruf resmi untuk 32 mata kuliah (90 SKS) semester 1 hingga 4.",
    tag: "32 Mata Kuliah",
    Icon: FileSpreadsheet,
  },
  {
    num: "03",
    title: "Tes Kompetensi 30 Soal",
    desc: "Kerjakan 30 soal objektif (10 soal per bidang peminatan). Tes hanya dapat dikirimkan 1 kali dan langsung terkunci permanen.",
    tag: "1× Kesempatan",
    Icon: Sparkles,
  },
  {
    num: "04",
    title: "Hasil Fuzzy & Surat Dosen PA",
    desc: "Sistem menghitung skor kelayakan 0–100 tiap jalur dengan Fuzzy Mamdani dan menyiapkan surat rekomendasi PDF untuk konsultasi Dosen PA.",
    tag: "Cetak PDF PA",
    Icon: CheckCircle2,
  },
] as const;

const FAQ_ITEMS = [
  {
    q: "Siapa yang dapat menggunakan SI-PINAT?",
    a: "SI-PINAT diperuntukkan bagi mahasiswa Program Studi Teknik Komputer JTIK FT UNM yang telah menempuh mata kuliah Semester 1–4 dan bersiap memilih jalur peminatan. Akun mahasiswa didaftarkan dan dikelola oleh administrator program studi.",
  },
  {
    q: "Apa fungsi memilih peminatan awal di tahap 1?",
    a: "Pilihan peminatan awal berfungsi sebagai pembanding atau cek keselarasan minat pribadi Anda terhadap hasil objektif sistem pada dashboard. Pilihan ini tidak memengaruhi bobot maupun skor akhir perhitungan Fuzzy Mamdani.",
  },
  {
    q: "Mengapa tes kompetensi hanya dapat dikerjakan 1 kali?",
    a: "Pembatasan 1 kali pengerjaan menjaga objektivitas pengukuran kemampuan dasar di ketiga bidang peminatan (10 soal per jalur dari total 30 soal), sehingga skor kompetensi mencerminkan penguasaan materi secara autentik.",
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

  useEffect(() => {
    let cancelled = false;
    fetch("/api/courses", { cache: "no-store" })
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
    <div className="pub-page">
      <PublicNavbar sessionRole={sessionRole} />

      <main>
        {/* Hero */}
        <section className="pub-hero">
          <div className="pub-container">
            <div className="pub-hero-grid">
              <div className="pub-hero-copy">
                <span className="pub-hero-eyebrow">PRODI TEKNIK KOMPUTER • JTIK FT UNM</span>
                <h1 className="pub-hero-title">
                  Sistem Pendukung Keputusan Jalur Peminatan Teknik Komputer UNM
                </h1>
                <p className="pub-hero-desc">
                  Evaluasi kesesuaian jalur peminatan secara objektif dan transparan berdasarkan
                  nilai {courses.length} mata kuliah Semester 1–4 serta tes kompetensi 30 soal menggunakan
                  metode inferensi Fuzzy Mamdani.
                </p>
                <div className="pub-hero-actions">
                  <Link href={primaryHref} className="btn btn-gold">
                    <span>{primaryLabel}</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                  <a href="#peminatan" className="btn btn-ghost-light">
                    <Compass size={16} aria-hidden="true" />
                    <span>Pelajari 3 Peminatan</span>
                  </a>
                </div>
              </div>

              <aside className="pub-hero-panel" aria-label="Ringkasan evaluasi objektif">
                <div className="pub-hero-panel-head">
                  <strong>Ringkasan Evaluasi Objektif</strong>
                  <span className="pub-hero-panel-badge mono">Sem 1–4</span>
                </div>
                <div className="pub-hero-track-list">
                  {SPECIALIZATIONS.map((spec) => (
                    <div key={spec.code} className="pub-hero-track-row">
                      <span className="pub-hero-track-code mono">{spec.code}</span>
                      <div className="pub-hero-track-meta">
                        <strong>{spec.name}</strong>
                        <span>{spec.tagline}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="pub-hero-panel-foot">
                  <Users size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
                  <span>
                    Skor kelayakan 0–100 + surat rekomendasi untuk konsultasi Dosen PA
                  </span>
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
                <div className="pub-metric-label">Tes Kompetensi 1×</div>
              </div>
              <div className="pub-metric-card">
                <div className="pub-metric-value">Fuzzy Mamdani</div>
                <div className="pub-metric-label">Metode Inferensi &amp; Centroid</div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 1: Specializations */}
        <section id="peminatan" className="pub-section">
          <div className="pub-container">
            <div className="pub-section-head">
              <span className="eyebrow">Tiga Jalur Peminatan</span>
              <h2 className="pub-section-title">Fokus Keahlian &amp; Mata Kuliah Inti</h2>
              <p className="pub-section-desc">
                Program Studi Teknik Komputer JTIK FT UNM menyediakan tiga jalur peminatan utama
                dengan pemetaan bobot relevansi kurikulum dan profil karier lulusan.
              </p>
            </div>

            <div className="pub-spec-grid">
              {SPECIALIZATIONS.map((spec) => {
                const Icon = SPEC_ICONS[spec.code];
                const coreCourses = courses.filter(
                  (course) => course.weights[spec.code] > 0
                );

                return (
                  <article key={spec.code} className="pub-spec-card">
                    <div className="pub-spec-head">
                      <span className="pub-spec-icon" aria-hidden="true">
                        <Icon size={20} />
                      </span>
                      <span className="pub-spec-code mono">{spec.code}</span>
                    </div>

                    <h3 className="pub-spec-title">{spec.name}</h3>
                    <p className="pub-spec-tagline">{spec.tagline}</p>
                    <p className="pub-spec-desc">{spec.description}</p>

                    <div className="pub-spec-sublabel">Mata Kuliah Inti Peminatan (Bobot &gt; 0)</div>
                    <div className="pub-chip-list">
                      {coreCourses.map((course) => (
                        <span key={course.code} className="pub-chip">
                          {course.name}
                        </span>
                      ))}
                    </div>

                    <div className="pub-spec-sublabel">Fokus Karier</div>
                    <ul className="pub-career-list">
                      {spec.careerFocus.map((career) => (
                        <li key={career}>
                          <CheckCircle2 size={14} aria-hidden="true" />
                          <span>{career}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section 2: Workflow */}
        <section id="alur" className="pub-section pub-section-alt">
          <div className="pub-container">
            <div className="pub-section-head">
              <span className="eyebrow">Alur Penggunaan</span>
              <h2 className="pub-section-title">Empat Tahap di Workspace Mahasiswa</h2>
              <p className="pub-section-desc">
                Mahasiswa menyelesaikan empat langkah terurut dari pencatatan minat awal hingga
                pencetakan surat rekomendasi resmi untuk konsultasi Dosen PA.
              </p>
            </div>

            <div className="pub-steps-grid">
              {WORKFLOW_STEPS.map(({ num, title, desc, tag, Icon }) => (
                <article key={num} className="pub-step-card">
                  <div className="pub-step-num mono">{num}</div>
                  <h3 className="pub-step-title">{title}</h3>
                  <p className="pub-step-desc">{desc}</p>
                  <span className="pub-step-tag">
                    <Icon size={13} aria-hidden="true" />
                    <span>{tag}</span>
                  </span>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Section 3: Methodology & Grade Scale */}
        <section id="metode" className="pub-section">
          <div className="pub-container">
            <div className="pub-section-head">
              <span className="eyebrow">Transparansi Metodologi</span>
              <h2 className="pub-section-title">
                Metode Fuzzy Mamdani &amp; Konversi Nilai UNM
              </h2>
              <p className="pub-section-desc">
                Seluruh skor kelayakan dihitung secara deterministik dengan parameter keanggotaan
                dan skala nilai huruf resmi Universitas Negeri Makassar.
              </p>
            </div>

            <div className="pub-method-grid">
              <div className="pub-panel">
                <h3 className="pub-panel-title">Cara Kerja Fuzzy Mamdani</h3>
                <p className="pub-panel-desc">
                  Setiap jalur dievaluasi secara independen dari dua variabel masukan (Skor Akademik
                  Terbobot dan Skor Tes Kompetensi) pada domain 0–100.
                </p>

                <div className="pub-fuzzy-steps">
                  <div className="pub-fuzzy-step">
                    <span className="pub-fuzzy-step-badge mono">1</span>
                    <div>
                      <strong>Agregasi Nilai Akademik MK Inti + Skor Tes Kompetensi</strong>
                      <p>
                        Nilai huruf {courses.length} MK dinormalisasi ke skala 0–100 lalu dipetakan ke MK
                        inti tiap jalur (<span className="mono">{esCoreCount} ES</span>,{" "}
                        <span className="mono">{scCoreCount} SC</span>,{" "}
                        <span className="mono">{jdfCoreCount} JDF</span>; {commonCount} MK umum/fondasi
                        berbobot <span className="mono">0.0</span>) dengan rata-rata terbobot{" "}
                        <span className="mono">SKS × bobot</span>, lalu dipasangkan dengan skor tes
                        kompetensi (10 soal per bidang).
                      </p>
                    </div>
                  </div>

                  <div className="pub-fuzzy-step">
                    <span className="pub-fuzzy-step-badge mono">2</span>
                    <div>
                      <strong>Fuzzifikasi Segitiga UNM (0–50–100)</strong>
                      <p>
                        Kedua variabel input memakai 3 himpunan kurva segitiga yang selaras
                        dengan skala nilai UNM (<span className="mono">E=0, D=25, C=50, B=75, A=100</span>
                        ): <span className="mono">Rendah [0, 0, 50]</span>,{" "}
                        <span className="mono">Sedang [0, 50, 100]</span>, dan{" "}
                        <span className="mono">Tinggi [50, 100, 100]</span>.
                      </p>
                    </div>
                  </div>

                  <div className="pub-fuzzy-step">
                    <span className="pub-fuzzy-step-badge mono">3</span>
                    <div>
                      <strong>9 Aturan MIN &amp; 5 Himpunan Output Simetris (Agregasi MAX)</strong>
                      <p>
                        Sembilan aturan <span className="mono">IF–THEN</span> (R1–R9) menghitung
                        derajat aktivasi <span className="mono">α = MIN(μ_Akademik, μ_Tes)</span>{" "}
                        dan memetakan keluaran ke 5 himpunan segitiga simetris:{" "}
                        <span className="mono">SR [0, 0, 25]</span>,{" "}
                        <span className="mono">R [0, 25, 50]</span>,{" "}
                        <span className="mono">S [25, 50, 75]</span>,{" "}
                        <span className="mono">T [50, 75, 100]</span>, dan{" "}
                        <span className="mono">ST [75, 100, 100]</span> melalui operator{" "}
                        <span className="mono">MAX</span>.
                      </p>
                    </div>
                  </div>

                  <div className="pub-fuzzy-step">
                    <span className="pub-fuzzy-step-badge mono">4</span>
                    <div>
                      <strong>Defuzzifikasi Centroid (Rentang 8,33%–91,67%)</strong>
                      <p>
                        Titik pusat kurva agregasi dihitung melalui{" "}
                        <span className="mono">Z* = ∫ z·μ(z) dz / ∫ μ(z) dz</span> dengan
                        integrasi numerik (<span className="mono">step = 0,3</span>), menghasilkan
                        skor kelayakan pada rentang teoritis{" "}
                        <span className="mono">8,33%–91,67%</span> secara mulus tanpa saturasi
                        hingga nilai <span className="mono">100</span>.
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
                      Grafik Fungsi Keanggotaan Input Segitiga UNM Fuzzy Mamdani Model B+
                    </title>
                    <desc id="pub-fuzzy-svg-desc">
                      Tiga kurva keanggotaan input Segitiga UNM pada domain 0 sampai 100: Rendah
                      segitiga pada 0, 0, 50; Sedang segitiga pada 0, 50, 100; dan Tinggi segitiga
                      pada 50, 100, 100. Variabel output memakai 5 himpunan simetris pada 0, 25, 50,
                      75, 100.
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
                      fill="none"
                      stroke="#A8202A"
                      strokeWidth="2.2"
                      points="34,20 189,124"
                    />
                    <polyline
                      fill="none"
                      stroke="#6A7FC0"
                      strokeWidth="2.2"
                      points="34,124 189,20 344,124"
                    />
                    <polyline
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
                  <p className="pub-svg-caption">
                    Kurva fungsi keanggotaan input Segitiga UNM (0–100): Rendah [0, 0, 50], Sedang
                    [0, 50, 100], dan Tinggi [50, 100, 100], dipetakan ke 5 himpunan output simetris
                    0–25–50–75–100 (SR, R, S, T, ST).
                  </p>
                </div>
              </div>

              <div className="pub-panel">
                <h3 className="pub-panel-title">Konversi Nilai Resmi UNM (12 Tingkat)</h3>
                <p className="pub-panel-desc">
                  Mengacu pada Peraturan Rektor UNM No. 2 Tahun 2025 Pasal 37 ayat (6) &amp; (7).
                  Nilai <span className="mono">C-</span>, <span className="mono">D+</span>,{" "}
                  <span className="mono">D</span>, <span className="mono">D-</span>, dan{" "}
                  <span className="mono">E</span> dinyatakan tidak lulus.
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
                          <td className="mono">{grade.points.toFixed(2)}</td>
                          <td className="mono">{grade.normalized.toFixed(2)}</td>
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
            <div className="pub-section-head">
              <span className="eyebrow">Katalog Kurikulum Terbobot</span>
              <h2 className="pub-section-title">
                {courses.length} Mata Kuliah Semester 1–4 ({totalCredits} SKS)
              </h2>
              <p className="pub-section-desc">
                Telusuri seluruh mata kuliah dasar Teknik Komputer beserta pemetaan bobot MK inti
                Model B+ (<span className="mono">{esCoreCount} ES</span> /{" "}
                <span className="mono">{scCoreCount} SC</span> /{" "}
                <span className="mono">{jdfCoreCount} JDF</span>, dan{" "}
                <span className="mono">{commonCount} MK</span> umum/fondasi berbobot{" "}
                <span className="mono">0.0</span>) terhadap peminatan{" "}
                <span className="mono">ES-01</span>, <span className="mono">SC-02</span>, dan{" "}
                <span className="mono">JDF-03</span> berdasarkan Buku Panduan ACO JTIK UNM Vol. 8.
              </p>
            </div>

            <PublicCurriculumExplorer courses={courses} />
          </div>
        </section>

        {/* Section 5: FAQ */}
        <section id="faq" className="pub-section">
          <div className="pub-container">
            <div className="pub-faq-layout">
              <div className="pub-faq-intro">
                <span className="eyebrow">Pertanyaan Umum</span>
                <h2 className="pub-section-title">Ketentuan &amp; Informasi Penggunaan</h2>
                <p className="pub-section-desc">
                  Jawaban atas pertanyaan yang sering diajukan mahasiswa sebelum memulai pengisian
                  data transkrip dan tes kompetensi.
                </p>

                <div className="pub-faq-aside-card">
                  <div className="pub-faq-aside-title">Ringkasan Ketentuan Cepat</div>
                  <ul className="pub-faq-aside-list">
                    <li>
                      <CheckCircle2 size={15} aria-hidden="true" />
                      <span>Akun NIM dikelola Admin Prodi TEKOM UNM</span>
                    </li>
                    <li>
                      <CheckCircle2 size={15} aria-hidden="true" />
                      <span>Tes 30 soal hanya 1×; nilai transkrip tetap bisa diperbaiki</span>
                    </li>
                    <li>
                      <CheckCircle2 size={15} aria-hidden="true" />
                      <span>Hasil berupa surat rekomendasi untuk konsultasi Dosen PA</span>
                    </li>
                  </ul>
                  <Link href={primaryHref} className="btn btn-secondary btn-sm">
                    <span>{primaryLabel}</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="pub-faq-list">
                {FAQ_ITEMS.map((item, idx) => (
                  <details key={item.q} className="pub-faq-item" open={idx === 0}>
                    <summary className="pub-faq-summary">
                      <span className="pub-faq-icon" aria-hidden="true">
                        <HelpCircle size={16} aria-hidden="true" />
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
            <div className="pub-cta-box">
              <div>
                <h2 className="pub-cta-title">
                  {sessionRole === "student"
                    ? "Lanjutkan Evaluasi Peminatan Anda"
                    : sessionRole === "admin"
                      ? "Kelola Data & Evaluasi di Panel Admin"
                      : "Siap Mengetahui Peminatan yang Paling Sesuai?"}
                </h2>
                <p className="pub-cta-desc">
                  Masuk ke workspace mahasiswa untuk melengkapi nilai 32 mata kuliah Semester 1–4,
                  mengikuti tes kompetensi 30 soal, dan mencetak surat rekomendasi Dosen PA.
                </p>
              </div>
              <div className="pub-cta-actions">
                <Link href={primaryHref} className="btn btn-gold">
                  <span>{primaryLabel}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <a href="#kurikulum" className="btn btn-ghost-light">
                  Lihat Kurikulum 32 MK
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="pub-footer">
        <div className="pub-container">
          <div className="pub-footer-grid">
            <div className="pub-footer-brand">
              <div className="pub-brand" style={{ marginBottom: 12 }}>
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
              <p style={{ margin: 0, maxWidth: 420, fontSize: 13 }}>
                Sistem Informasi Pemilihan Peminatan Mahasiswa Program Studi Teknik Komputer,
                Jurusan Teknik Informatika dan Komputer, Fakultas Teknik Universitas Negeri
                Makassar.
              </p>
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
                  <a href="#metode">Metode Fuzzy Mamdani</a>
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
            <span>Metode Fuzzy Mamdani • Skala Nilai UNM 2025</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default PublicLandingPage;
