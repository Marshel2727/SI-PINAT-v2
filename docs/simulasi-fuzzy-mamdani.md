# Simulasi Lengkap Fuzzy Logic Mamdani — SI-PINAT v2 (32 Mata Kuliah + 30 Soal Tes)

> Dokumen ini disusun sebagai **edisi lengkap siap laporan skripsi/proposal** untuk memverifikasi seluruh perhitungan Fuzzy Logic Mamdani pada [curriculum.py](file:///c:/PROJECT%20WEB/SI-PINAT-v2/backend/app/domain/curriculum.py) dan [fuzzy.py](file:///c:/PROJECT%20WEB/SI-PINAT-v2/backend/app/domain/fuzzy.py) tanpa satu pun langkah yang diringkas atau dipotong.

---

## Bab 0 — Parameter Dasar, Kebijakan Presisi, dan Basis Pengetahuan

### 0.1 Kebijakan Presisi Aritmetika (`Decimal ROUND_HALF_UP`)
Seluruh perhitungan domain menggunakan tipe `decimal.Decimal` dengan pembulatan `ROUND_HALF_UP` (bukan *binary float* agar bebas galat representasi biner):
- **Input Skor Akademik & Skor Tes:** dikuantisasi ke **4 angka di belakang koma** (misal `85.6486`, `89.9241`, `86.8551`).
- **Derajat Keanggotaan ($\mu$) & Nilai Aktivasi ($\alpha$) saat Agregasi:** dihitung dan disimpan **tanpa pembulatan** selama proses inferensi dan agregasi (misalnya $\frac{2}{3}$ atau $\frac{1}{3}$ dipertahankan presisi penuh `Decimal`), dan baru dibulatkan ke 4 desimal untuk JSON trace atau 2 desimal pada narasi teks.
- **Skor Kesesuaian Centroid ($z^*$):** dihitung memakai integrasi numerik trapesium dengan $\Delta z = 0.1$ ($1.001$ titik sampel / $1.000$ segmen), dikuantisasi ke **5 desimal** untuk pemeringkatan & *tie-breaker*, lalu dibulatkan ke **2 desimal** untuk tampilan antarmuka pengguna.

### 0.2 Tabel Konversi Nilai Huruf UNM 12 Tingkat (Peraturan Rektor UNM No. 2 Tahun 2025)

| Nilai Huruf | Bobot Mutu (0–4) | Normalisasi $N_i = (\text{Mutu}/4)\times 100$ | Status Kelulusan |
|:---:|:---:|:---:|:---:|
| **A** | 4.00 | **100.00** | Lulus |
| **A-** | 3.75 | **93.75** | Lulus |
| **B+** | 3.25 | **81.25** | Lulus |
| **B** | 3.00 | **75.00** | Lulus |
| **B-** | 2.75 | **68.75** | Lulus |
| **C+** | 2.25 | **56.25** | Lulus |
| **C** | 2.00 | **50.00** | Lulus |
| **C-** | 1.75 | **43.75** | Tidak Lulus |
| **D+** | 1.25 | **31.25** | Tidak Lulus |
| **D** | 1.00 | **25.00** | Tidak Lulus |
| **D-** | 0.75 | **18.75** | Tidak Lulus |
| **E** | 0.00 | **0.00** | Tidak Lulus |

### 0.3 Definisi 3 Himpunan Fuzzy (`LOW`, `MEDIUM`, `HIGH`)
Ketiga variabel (*Skor Akademik*, *Skor Tes Kompetensi*, dan *Skor Kesesuaian Output*) memiliki semesta pembicaraan $[0, 100]$ dan fungsi keanggotaan yang identik:

1. **Rendah (`LOW`) — Trapesium $[0, 0, 20, 40]$:**
$$\mu_{\text{LOW}}(x) = \begin{cases} 1, & 0 \le x \le 20 \\ \dfrac{40 - x}{40 - 20}, & 20 < x < 40 \\ 0, & x \ge 40 \end{cases}$$
2. **Sedang (`MEDIUM`) — Segitiga $[20, 50, 80]$:**
$$\mu_{\text{MEDIUM}}(x) = \begin{cases} 0, & x \le 20 \text{ atau } x \ge 80 \\ \dfrac{x - 20}{50 - 20}, & 20 < x \le 50 \\ \dfrac{80 - x}{80 - 50}, & 50 < x < 80 \end{cases}$$
3. **Tinggi (`HIGH`) — Trapesium $[60, 80, 100, 100]$:**
$$\mu_{\text{HIGH}}(x) = \begin{cases} 0, & x \le 60 \\ \dfrac{x - 60}{80 - 60}, & 60 < x < 80 \\ 1, & 80 \le x \le 100 \end{cases}$$

### 0.4 Basis 9 Aturan Fuzzy Mamdani (`R1`–`R9`)

| Kode | Akademik | Tes Kompetensi | Output Kesesuaian | Deskripsi |
|:---:|:---:|:---:|:---:|:---|
| **R1** | `LOW` | `LOW` | `LOW` | Akademik Rendah AND Tes Rendah -> Kesesuaian Rendah |
| **R2** | `LOW` | `MEDIUM` | `LOW` | Akademik Rendah AND Tes Sedang -> Kesesuaian Rendah |
| **R3** | `LOW` | `HIGH` | `MEDIUM` | Akademik Rendah AND Tes Tinggi -> Kesesuaian Sedang |
| **R4** | `MEDIUM` | `LOW` | `LOW` | Akademik Sedang AND Tes Rendah -> Kesesuaian Rendah |
| **R5** | `MEDIUM` | `MEDIUM` | `MEDIUM` | Akademik Sedang AND Tes Sedang -> Kesesuaian Sedang |
| **R6** | `MEDIUM` | `HIGH` | `HIGH` | Akademik Sedang AND Tes Tinggi -> Kesesuaian Tinggi |
| **R7** | `HIGH` | `LOW` | `MEDIUM` | Akademik Tinggi AND Tes Rendah -> Kesesuaian Sedang |
| **R8** | `HIGH` | `MEDIUM` | `HIGH` | Akademik Tinggi AND Tes Sedang -> Kesesuaian Tinggi |
| **R9** | `HIGH` | `HIGH` | `HIGH` | Akademik Tinggi AND Tes Tinggi -> Kesesuaian Tinggi |

---

## Bab 1 — Pra-Pemrosesan Input (32 Mata Kuliah & 30 Soal Tes)

### 1.1 Perhitungan Skor Akademik Tertimbang (32 Mata Kuliah / 90 SKS)

$$\text{Akademik}_j = \frac{\sum_{i=1}^{32} \left(N_i \times \text{SKS}_i \times w_{i,j}\right)}{\sum_{i=1}^{32} \left(\text{SKS}_i \times w_{i,j}\right)}$$

| No | Smt | Kode MK | Nama Mata Kuliah | SKS | Huruf | Mutu | $N_i$ | $w_{\text{ES}}$ | $\text{SKS}\cdot w_{\text{ES}}$ | $N\cdot\text{SKS}\cdot w_{\text{ES}}$ | $w_{\text{SC}}$ | $\text{SKS}\cdot w_{\text{SC}}$ | $N\cdot\text{SKS}\cdot w_{\text{SC}}$ | $w_{\text{JDF}}$ | $\text{SKS}\cdot w_{\text{JDF}}$ | $N\cdot\text{SKS}\cdot w_{\text{JDF}}$ |
|:---:|:---:|:---|:---|:---:|:---:|:---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 1 | `21B01C105` | Pendidikan Pancasila | 2 | A | 4.00 | 100.00 | 0.1 | 0.2 | 20.000 | 0.1 | 0.2 | 20.000 | 0.1 | 0.2 | 20.000 |
| 2 | 1 | `21B01C104` | Aljabar Linear I | 3 | A- | 3.75 | 93.75 | 0.6 | 1.8 | 168.750 | 0.9 | 2.7 | 253.125 | 0.5 | 1.5 | 140.625 |
| 3 | 1 | `21B01C103` | Bahasa Indonesia | 2 | A | 4.00 | 100.00 | 0.1 | 0.2 | 20.000 | 0.1 | 0.2 | 20.000 | 0.1 | 0.2 | 20.000 |
| 4 | 1 | `21B01C108` | Sistem Digital | 3 | B+ | 3.25 | 81.25 | 1.0 | 3.0 | 243.750 | 0.5 | 1.5 | 121.875 | 0.6 | 1.8 | 146.250 |
| 5 | 1 | `21B01C102` | Algoritme & Pemrograman Dasar | 3 | A | 4.00 | 100.00 | 0.8 | 2.4 | 240.000 | 0.9 | 2.7 | 270.000 | 0.8 | 2.4 | 240.000 |
| 6 | 1 | `21B01C107` | Bahasa Inggris | 3 | B+ | 3.25 | 81.25 | 0.2 | 0.6 | 48.750 | 0.2 | 0.6 | 48.750 | 0.2 | 0.6 | 48.750 |
| 7 | 1 | `21B10C101` | Rangkaian Elektronika | 3 | B- | 2.75 | 68.75 | 1.0 | 3.0 | 206.250 | 0.3 | 0.9 | 61.875 | 0.5 | 1.5 | 103.125 |
| 8 | 1 | `21B01C106` | Pengantar Teknik Komputer | 3 | A- | 3.75 | 93.75 | 0.5 | 1.5 | 140.625 | 0.5 | 1.5 | 140.625 | 0.5 | 1.5 | 140.625 |
| 9 | 2 | `21B01C202` | Aljabar Linear II | 3 | A- | 3.75 | 93.75 | 0.5 | 1.5 | 140.625 | 0.9 | 2.7 | 253.125 | 0.5 | 1.5 | 140.625 |
| 10 | 2 | `21B01C207` | Sistem Operasi | 3 | B | 3.00 | 75.00 | 0.7 | 2.1 | 157.500 | 0.6 | 1.8 | 135.000 | 0.9 | 2.7 | 202.500 |
| 11 | 2 | `21B01C201` | Arsitektur & Organisasi Komputer | 3 | B | 3.00 | 75.00 | 1.0 | 3.0 | 225.000 | 0.5 | 1.5 | 112.500 | 0.7 | 2.1 | 157.500 |
| 12 | 2 | `21B01C206` | Basis Data + Lab | 3 | A | 4.00 | 100.00 | 0.4 | 1.2 | 120.000 | 0.9 | 2.7 | 270.000 | 0.7 | 2.1 | 210.000 |
| 13 | 2 | `21B01C205` | Pendidikan Agama | 2 | A | 4.00 | 100.00 | 0.1 | 0.2 | 20.000 | 0.1 | 0.2 | 20.000 | 0.1 | 0.2 | 20.000 |
| 14 | 2 | `21B01C204` | Struktur Data + Lab | 3 | A | 4.00 | 100.00 | 0.7 | 2.1 | 210.000 | 1.0 | 3.0 | 300.000 | 0.7 | 2.1 | 210.000 |
| 15 | 2 | `21B01C203` | Pendidikan Kewarganegaraan | 2 | A- | 3.75 | 93.75 | 0.1 | 0.2 | 18.750 | 0.1 | 0.2 | 18.750 | 0.1 | 0.2 | 18.750 |
| 16 | 2 | `21B01C208` | Jaringan Komputer + Lab | 3 | B+ | 3.25 | 81.25 | 0.6 | 1.8 | 146.250 | 0.5 | 1.5 | 121.875 | 1.0 | 3.0 | 243.750 |
| 17 | 3 | `21B01C305` | Inovasi Teknologi | 2 | B+ | 3.25 | 81.25 | 0.5 | 1.0 | 81.250 | 0.5 | 1.0 | 81.250 | 0.5 | 1.0 | 81.250 |
| 18 | 3 | `21B01C304` | Matematika Diskrit | 3 | A- | 3.75 | 93.75 | 0.6 | 1.8 | 168.750 | 0.9 | 2.7 | 253.125 | 0.8 | 2.4 | 225.000 |
| 19 | 3 | `21B01C303` | Analisis & Desain Algoritme | 3 | A | 4.00 | 100.00 | 0.7 | 2.1 | 210.000 | 1.0 | 3.0 | 300.000 | 0.7 | 2.1 | 210.000 |
| 20 | 3 | `21B01C308` | Desain Antarmuka Pengguna | 3 | B+ | 3.25 | 81.25 | 0.4 | 1.2 | 97.500 | 0.7 | 2.1 | 170.625 | 0.5 | 1.5 | 121.875 |
| 21 | 3 | `21B01C302` | Sistem Mikroprosesor + Lab | 3 | C+ | 2.25 | 56.25 | 1.0 | 3.0 | 168.750 | 0.4 | 1.2 | 67.500 | 0.6 | 1.8 | 101.250 |
| 22 | 3 | `21B01C307` | Pemrograman Web | 3 | A- | 3.75 | 93.75 | 0.4 | 1.2 | 112.500 | 0.7 | 2.1 | 196.875 | 0.8 | 2.4 | 225.000 |
| 23 | 3 | `21B01C301` | Pemrograman Lanjut | 3 | A | 4.00 | 100.00 | 0.7 | 2.1 | 210.000 | 0.9 | 2.7 | 270.000 | 0.7 | 2.1 | 210.000 |
| 24 | 3 | `21B01C306` | Kecerdasan Buatan | 3 | A | 4.00 | 100.00 | 0.6 | 1.8 | 180.000 | 1.0 | 3.0 | 300.000 | 0.6 | 1.8 | 180.000 |
| 25 | 4 | `21B01C402` | Statistik & Probabilitas | 3 | A- | 3.75 | 93.75 | 0.5 | 1.5 | 140.625 | 1.0 | 3.0 | 281.250 | 0.6 | 1.8 | 168.750 |
| 26 | 4 | `21B01C407` | Pemrograman Mobile | 3 | B+ | 3.25 | 81.25 | 0.6 | 1.8 | 146.250 | 0.7 | 2.1 | 170.625 | 0.6 | 1.8 | 146.250 |
| 27 | 4 | `21B01C401` | Etika Profesi | 2 | A | 4.00 | 100.00 | 0.1 | 0.2 | 20.000 | 0.1 | 0.2 | 20.000 | 0.1 | 0.2 | 20.000 |
| 28 | 4 | `21B01C406` | Rekayasa Perangkat Lunak | 3 | A- | 3.75 | 93.75 | 0.6 | 1.8 | 168.750 | 0.9 | 2.7 | 253.125 | 0.7 | 2.1 | 196.875 |
| 29 | 4 | `21B01C405` | Internet of Things (IoT) | 3 | B | 3.00 | 75.00 | 1.0 | 3.0 | 225.000 | 0.7 | 2.1 | 157.500 | 0.9 | 2.7 | 202.500 |
| 30 | 4 | `21B01C404` | Keamanan Informasi | 3 | B- | 2.75 | 68.75 | 0.5 | 1.5 | 103.125 | 0.6 | 1.8 | 123.750 | 1.0 | 3.0 | 206.250 |
| 31 | 4 | `21B01C403` | Pemodelan & Metode Numerik | 3 | B+ | 3.25 | 81.25 | 0.7 | 2.1 | 170.625 | 0.9 | 2.7 | 219.375 | 0.5 | 1.5 | 121.875 |
| 32 | 4 | `21B01C408` | Logika Fuzzy | 3 | A | 4.00 | 100.00 | 0.7 | 2.1 | 210.000 | 1.0 | 3.0 | 300.000 | 0.5 | 1.5 | 150.000 |
| **∑** | | | **TOTAL (32 Mata Kuliah / 90 SKS)** | **90** | | | | | **53.0** | **4539.375** | | **59.3** | **5332.500** | | **53.3** | **4629.375** |

**Ringkasan Skor Akademik Hasil Pembagian Eksak:**
1. **Embedded System (`ES-01`):** $\dfrac{4539.375}{53.0} = 85.6485849056\ldots \xrightarrow{\text{4 dp}} \mathbf{85.6486}$ (tampilan UI: **85.65**)
2. **Sistem Cerdas (`SC-02`):** $\dfrac{5332.500}{59.3} = 89.9241146711\ldots \xrightarrow{\text{4 dp}} \mathbf{89.9241}$ (tampilan UI: **89.92**)
3. **Jaringan & Digital Forensik (`JDF-03`):** $\dfrac{4629.375}{53.3} = 86.8550656660\ldots \xrightarrow{\text{4 dp}} \mathbf{86.8551}$ (tampilan UI: **86.86**)

### 1.2 Asal-Usul Input Skor Tes Kompetensi (30 Soal Aktual Database)
Pada SI-PINAT v2, tes kompetensi terdiri atas **30 soal acak** (10 soal per jalur peminatan) dengan batas waktu 15 menit yang nilainya langsung dikunci (`test_locked = true`) begitu selesai. Rumus konversi skor per jalur:

$$\text{Tes}_j = \left(\frac{\text{Jumlah Benar}_j}{10}\right) \times 100$$

Berikut rekap lengkap **30 item soal tes** milik akun mahasiswa pada backup database (`student_id = 3`, preferensi awal = `SC-02`):

| Jalur Peminatan | Urutan Soal (`order_no`) | Kode Soal (`question_code`) | Status Jawaban | Akumulasi Benar | Skor Tes |
|:---|:---|:---|:---|:---:|:---:|
| `ES-01` (Embedded System) | Soal #5 | `REF-ES-01-008` | Salah (0) | — | — |
| `ES-01` (Embedded System) | Soal #6 | `REF-ES-01-005` | Salah (0) | — | — |
| `ES-01` (Embedded System) | Soal #7 | `REF-ES-01-003` | Salah (0) | — | — |
| `ES-01` (Embedded System) | Soal #11 | `REF-ES-01-001` | Salah (0) | — | — |
| `ES-01` (Embedded System) | Soal #14 | `REF-ES-01-004` | Benar (1) | — | — |
| `ES-01` (Embedded System) | Soal #16 | `REF-ES-01-002` | Salah (0) | — | — |
| `ES-01` (Embedded System) | Soal #20 | `REF-ES-01-007` | Salah (0) | — | — |
| `ES-01` (Embedded System) | Soal #27 | `REF-ES-01-006` | Salah (0) | — | — |
| `ES-01` (Embedded System) | Soal #28 | `REF-ES-01-010` | Benar (1) | — | — |
| `ES-01` (Embedded System) | Soal #30 | `REF-ES-01-009` | Salah (0) | **2 / 10** | **20.0000** |
| `SC-02` (Sistem Cerdas) | Soal #1 | `REF-SC-02-004` | Salah (0) | — | — |
| `SC-02` (Sistem Cerdas) | Soal #2 | `REF-SC-02-005` | Benar (1) | — | — |
| `SC-02` (Sistem Cerdas) | Soal #3 | `REF-SC-02-002` | Benar (1) | — | — |
| `SC-02` (Sistem Cerdas) | Soal #4 | `REF-SC-02-001` | Salah (0) | — | — |
| `SC-02` (Sistem Cerdas) | Soal #8 | `REF-SC-02-006` | Benar (1) | — | — |
| `SC-02` (Sistem Cerdas) | Soal #9 | `REF-SC-02-008` | Salah (0) | — | — |
| `SC-02` (Sistem Cerdas) | Soal #17 | `REF-SC-02-009` | Salah (0) | — | — |
| `SC-02` (Sistem Cerdas) | Soal #18 | `REF-SC-02-003` | Salah (0) | — | — |
| `SC-02` (Sistem Cerdas) | Soal #25 | `REF-SC-02-007` | Benar (1) | — | — |
| `SC-02` (Sistem Cerdas) | Soal #29 | `REF-SC-02-010` | Benar (1) | **5 / 10** | **50.0000** |
| `JDF-03` (Jaringan & Digital Forensik) | Soal #10 | `REF-JDF-03-008` | Salah (0) | — | — |
| `JDF-03` (Jaringan & Digital Forensik) | Soal #12 | `REF-JDF-03-009` | Benar (1) | — | — |
| `JDF-03` (Jaringan & Digital Forensik) | Soal #13 | `REF-JDF-03-002` | Salah (0) | — | — |
| `JDF-03` (Jaringan & Digital Forensik) | Soal #15 | `REF-JDF-03-005` | Benar (1) | — | — |
| `JDF-03` (Jaringan & Digital Forensik) | Soal #19 | `REF-JDF-03-010` | Salah (0) | — | — |
| `JDF-03` (Jaringan & Digital Forensik) | Soal #21 | `REF-JDF-03-006` | Benar (1) | — | — |
| `JDF-03` (Jaringan & Digital Forensik) | Soal #22 | `REF-JDF-03-007` | Benar (1) | — | — |
| `JDF-03` (Jaringan & Digital Forensik) | Soal #23 | `REF-JDF-03-003` | Salah (0) | — | — |
| `JDF-03` (Jaringan & Digital Forensik) | Soal #24 | `REF-JDF-03-001` | Salah (0) | — | — |
| `JDF-03` (Jaringan & Digital Forensik) | Soal #26 | `REF-JDF-03-004` | Salah (0) | **4 / 10** | **40.0000** |

---

## Bab 2 — Simulasi Lengkap 3 Siklus Inferensi Fuzzy Mamdani

### Siklus 1: Embedded System (ES-01)
**Masukan crisp:** $\text{Akademik} = 85.6486$, $\text{Tes Kompetensi} = 20.0000$.

#### Tahap 1 — Fuzzifikasi (Substitusi Semua 6 Kurva)
- **Input 1: Skor Akademik ($x = 85.6486$):**
  - $\mu_{\text{LOW}}$ (LOW [0,0,20,40]): 85.6486 ≥ 40 $\Rightarrow \mathbf{0.0000}$
  - $\mu_{\text{MEDIUM}}$ (MEDIUM [20,50,80]): 85.6486 ≥ 80 $\Rightarrow \mathbf{0.0000}$
  - $\mu_{\text{HIGH}}$ (HIGH [60,80,100,100]): 80 ≤ 85.6486 ≤ 100 $\Rightarrow \mathbf{1.0000}$
- **Input 2: Skor Tes Kompetensi ($y = 20.0000$):**
  - $\mu_{\text{LOW}}$ (LOW [0,0,20,40]): 0 ≤ 20.0000 ≤ 20 (tepat di bahu kanan datar trapesium) $\Rightarrow \mathbf{1.0000}$
  - $\mu_{\text{MEDIUM}}$ (MEDIUM [20,50,80]): y = 20.0000 ≤ 20 → (20 - 20)/(50 - 20) = 0 $\Rightarrow \mathbf{0.0000}$
  - $\mu_{\text{HIGH}}$ (HIGH [60,80,100,100]): 20.0000 ≤ 60 $\Rightarrow \mathbf{0.0000}$

#### Tahap 2 — Evaluasi Lengkap 9 Aturan (`R1`–`R9`, Implikasi `MIN`)

| Rule | Kondisi Antecedent | $\mu_{\text{Akad}}$ | $\mu_{\text{Tes}}$ | $\alpha_k = \min(\mu_{\text{Akad}}, \mu_{\text{Tes}})$ | Output | Status |
|:---:|:---|:---:|:---:|:---:|:---:|:---:|
| R1 | `LOW` AND `LOW` | 0.0000 | 1.0000 | 0.0000 | `LOW` | Tidak aktif |
| R2 | `LOW` AND `MEDIUM` | 0.0000 | 0.0000 | 0.0000 | `LOW` | Tidak aktif |
| R3 | `LOW` AND `HIGH` | 0.0000 | 0.0000 | 0.0000 | `MEDIUM` | Tidak aktif |
| R4 | `MEDIUM` AND `LOW` | 0.0000 | 1.0000 | 0.0000 | `LOW` | Tidak aktif |
| R5 | `MEDIUM` AND `MEDIUM` | 0.0000 | 0.0000 | 0.0000 | `MEDIUM` | Tidak aktif |
| R6 | `MEDIUM` AND `HIGH` | 0.0000 | 0.0000 | 0.0000 | `HIGH` | Tidak aktif |
| **R7** | `HIGH` AND `LOW` | **1.0000** | **1.0000** | **1.0000** | **`MEDIUM`** | **AKTIF** |
| R8 | `HIGH` AND `MEDIUM` | 1.0000 | 0.0000 | 0.0000 | `HIGH` | Tidak aktif |
| R9 | `HIGH` AND `HIGH` | 1.0000 | 0.0000 | 0.0000 | `HIGH` | Tidak aktif |

#### Tahap 3 — Agregasi (Komposisi `MAX` & Aljabar Titik Potong)
Pengelompokan aturan per himpunan output:
- $\alpha_{\text{LOW}}^{\max} = max(R1, R2, R4) = max(0, 0, 0) = \mathbf{0.0000}$
- $\alpha_{\text{MEDIUM}}^{\max} = max(R3, R5, R7) = max(0, 0, 1) = \mathbf{1.0000}$
- $\alpha_{\text{HIGH}}^{\max} = max(R6, R8, R9) = max(0, 0, 0) = \mathbf{0.0000}$

- Hanya himpunan MEDIUM [20, 50, 80] yang aktif dengan ketinggian penuh α_MED = 1.
- Kurva tidak terpotong datar: sisi naik dari z = 20 hingga puncak z = 50 (μ = 1), lalu turun dari z = 50 ke z = 80.

Persamaan kurva agregasi *piecewise* $\mu_{\text{agg}}(z)$:

| Interval $z$ | Persamaan $\mu_{\text{agg}}(z)$ |
|:---:|:---|
| [20, 50] | $\mu(z) = (z - 20) / 30$ |
| [50, 80] | $\mu(z) = (80 - z) / 30$ |

#### Tahap 4 — Defuzzifikasi Centroid (Analitik Eksak vs Numerik Trapesium)
**A. Penurunan Integral Kalkulus Eksak:**
$$A = \int_0^{100} \mu_{\text{agg}}(z)\,dz, \qquad M = \int_0^{100} z \cdot \mu_{\text{agg}}(z)\,dz, \qquad z^* = \frac{M}{A}$$

| Segmen | Fungsi $\mu(z)$ | Luas $A_i = \int \mu(z)\,dz$ | Momen $M_i = \int z\,\mu(z)\,dz$ |
|:---:|:---|:---:|:---:|
| [20, 50] | $(z - 20) / 30$ | **15** | **600** |
| [50, 80] | $(80 - z) / 30$ | **15** | **900** |
| **TOTAL ANALITIK** | | **30 (30.000000)** | **1500 (1500.000000)** |

- **Centroid Eksak Analitik:** $z^*_{\text{analitik}} = \dfrac{M}{A} = \mathbf{50.000000}$

**B. Verifikasi Integrasi Numerik Trapesium SI-PINAT ($\Delta z = 0.1$, 1.000 segmen):**
$$A_{\text{num}} = \sum_{k=0}^{999} \Delta z \cdot \frac{\mu(z_k) + \mu(z_{k+1})}{2}, \qquad M_{\text{num}} = \sum_{k=0}^{999} \Delta z \cdot \frac{z_k\mu(z_k) + z_{k+1}\mu(z_{k+1})}{2}$$
- **Numerator ($M_{\text{num}}$):** `1500.0000`
- **Denominator ($A_{\text{num}}$):** `30.0000`
- **Centroid 5 desimal:** `50.00000` → **Tampilan UI (2 desimal):** **`50.00%`** *(selisih vs analitik: `+0.000000`)*

---

### Siklus 2: Sistem Cerdas (SC-02)
**Masukan crisp:** $\text{Akademik} = 89.9241$, $\text{Tes Kompetensi} = 50.0000$.

#### Tahap 1 — Fuzzifikasi (Substitusi Semua 6 Kurva)
- **Input 1: Skor Akademik ($x = 89.9241$):**
  - $\mu_{\text{LOW}}$ (LOW [0,0,20,40]): 89.9241 ≥ 40 $\Rightarrow \mathbf{0.0000}$
  - $\mu_{\text{MEDIUM}}$ (MEDIUM [20,50,80]): 89.9241 ≥ 80 $\Rightarrow \mathbf{0.0000}$
  - $\mu_{\text{HIGH}}$ (HIGH [60,80,100,100]): 80 ≤ 89.9241 ≤ 100 $\Rightarrow \mathbf{1.0000}$
- **Input 2: Skor Tes Kompetensi ($y = 50.0000$):**
  - $\mu_{\text{LOW}}$ (LOW [0,0,20,40]): 50.0000 ≥ 40 $\Rightarrow \mathbf{0.0000}$
  - $\mu_{\text{MEDIUM}}$ (MEDIUM [20,50,80]): y = 50.0000 tepat di puncak b = 50 → (50 - 20)/30 = 1 $\Rightarrow \mathbf{1.0000}$
  - $\mu_{\text{HIGH}}$ (HIGH [60,80,100,100]): 50.0000 ≤ 60 $\Rightarrow \mathbf{0.0000}$

#### Tahap 2 — Evaluasi Lengkap 9 Aturan (`R1`–`R9`, Implikasi `MIN`)

| Rule | Kondisi Antecedent | $\mu_{\text{Akad}}$ | $\mu_{\text{Tes}}$ | $\alpha_k = \min(\mu_{\text{Akad}}, \mu_{\text{Tes}})$ | Output | Status |
|:---:|:---|:---:|:---:|:---:|:---:|:---:|
| R1 | `LOW` AND `LOW` | 0.0000 | 0.0000 | 0.0000 | `LOW` | Tidak aktif |
| R2 | `LOW` AND `MEDIUM` | 0.0000 | 1.0000 | 0.0000 | `LOW` | Tidak aktif |
| R3 | `LOW` AND `HIGH` | 0.0000 | 0.0000 | 0.0000 | `MEDIUM` | Tidak aktif |
| R4 | `MEDIUM` AND `LOW` | 0.0000 | 0.0000 | 0.0000 | `LOW` | Tidak aktif |
| R5 | `MEDIUM` AND `MEDIUM` | 0.0000 | 1.0000 | 0.0000 | `MEDIUM` | Tidak aktif |
| R6 | `MEDIUM` AND `HIGH` | 0.0000 | 0.0000 | 0.0000 | `HIGH` | Tidak aktif |
| R7 | `HIGH` AND `LOW` | 1.0000 | 0.0000 | 0.0000 | `MEDIUM` | Tidak aktif |
| **R8** | `HIGH` AND `MEDIUM` | **1.0000** | **1.0000** | **1.0000** | **`HIGH`** | **AKTIF** |
| R9 | `HIGH` AND `HIGH` | 1.0000 | 0.0000 | 0.0000 | `HIGH` | Tidak aktif |

#### Tahap 3 — Agregasi (Komposisi `MAX` & Aljabar Titik Potong)
Pengelompokan aturan per himpunan output:
- $\alpha_{\text{LOW}}^{\max} = max(R1, R2, R4) = max(0, 0, 0) = \mathbf{0.0000}$
- $\alpha_{\text{MEDIUM}}^{\max} = max(R3, R5, R7) = max(0, 0, 0) = \mathbf{0.0000}$
- $\alpha_{\text{HIGH}}^{\max} = max(R6, R8, R9) = max(0, 1, 0) = \mathbf{1.0000}$

- Hanya himpunan HIGH [60, 80, 100, 100] yang aktif dengan ketinggian penuh α_HIGH = 1.
- Sisi naik dimulai pada z = 60, mencapai μ = 1 di z = 80, lalu datar pada μ = 1 hingga z = 100.

Persamaan kurva agregasi *piecewise* $\mu_{\text{agg}}(z)$:

| Interval $z$ | Persamaan $\mu_{\text{agg}}(z)$ |
|:---:|:---|
| [60, 80] | $\mu(z) = (z - 60) / 20$ |
| [80, 100] | $\mu(z) = 1$ |

#### Tahap 4 — Defuzzifikasi Centroid (Analitik Eksak vs Numerik Trapesium)
**A. Penurunan Integral Kalkulus Eksak:**
$$A = \int_0^{100} \mu_{\text{agg}}(z)\,dz, \qquad M = \int_0^{100} z \cdot \mu_{\text{agg}}(z)\,dz, \qquad z^* = \frac{M}{A}$$

| Segmen | Fungsi $\mu(z)$ | Luas $A_i = \int \mu(z)\,dz$ | Momen $M_i = \int z\,\mu(z)\,dz$ |
|:---:|:---|:---:|:---:|
| [60, 80] | $(z - 60) / 20$ | **10** | **2200/3 (≈ 733.333333)** |
| [80, 100] | $1$ | **20** | **1800** |
| **TOTAL ANALITIK** | | **30 (30.000000)** | **7600/3 (≈ 2533.333333)** |

- **Centroid Eksak Analitik:** $z^*_{\text{analitik}} = \dfrac{M}{A} = \mathbf{760/9 (≈ 84.444444)}$

**B. Verifikasi Integrasi Numerik Trapesium SI-PINAT ($\Delta z = 0.1$, 1.000 segmen):**
$$A_{\text{num}} = \sum_{k=0}^{999} \Delta z \cdot \frac{\mu(z_k) + \mu(z_{k+1})}{2}, \qquad M_{\text{num}} = \sum_{k=0}^{999} \Delta z \cdot \frac{z_k\mu(z_k) + z_{k+1}\mu(z_{k+1})}{2}$$
- **Numerator ($M_{\text{num}}$):** `2533.3350`
- **Denominator ($A_{\text{num}}$):** `30.0000`
- **Centroid 5 desimal:** `84.44450` → **Tampilan UI (2 desimal):** **`84.44%`** *(selisih vs analitik: `+0.000056`)*

**Contoh 6 Segmen Sampel Aturan Trapesium pada Siklus 2 (`SC-02`, $\Delta z = 0.1$):**

| Indeks Segmen | Interval $[z_k, z_{k+1}]$ | $\mu(z_k)$ | $\mu(z_{k+1})$ | $\Delta A_k$ | $\Delta M_k$ |
|:---:|:---:|:---:|:---:|:---:|:---:|
| `600` | `[60.0, 60.1]` | 0.0000 | 0.0050 | 0.000250 | 0.015025 |
| `601` | `[60.1, 60.2]` | 0.0050 | 0.0100 | 0.000750 | 0.045125 |
| `602` | `[60.2, 60.3]` | 0.0100 | 0.0150 | 0.001250 | 0.075325 |
| `799` | `[79.9, 80.0]` | 0.9950 | 1.0000 | 0.099750 | 7.975025 |
| `800` | `[80.0, 80.1]` | 1.0000 | 1.0000 | 0.100000 | 8.005000 |
| `999` | `[99.9, 100.0]` | 1.0000 | 1.0000 | 0.100000 | 9.995000 |

**Bukti Matematis Selisih $+0.001667$ pada Momen Siklus 2:**
- Pada interval $[80, 100]$, $\mu(z) = 1$ (linear), sehingga $z\cdot\mu(z) = z$ berderajat 1 → aturan trapesium **eksak sempurna** (galat $= 0$).
- Pada interval $[60, 80]$, $\mu(z) = \frac{z - 60}{20}$, sehingga integran momen adalah **kuadratik** $f(z) = z\cdot\mu(z) = \frac{z^2 - 60z}{20}$ dengan turunan kedua konstan $f''(z) = \frac{2}{20} = \frac{1}{10}$.
- Rumus galat aturan trapesium komposit dengan lebar $L = 20$ dan langkah $\Delta z = 0.1$ memberikan:
$$E_T = +\frac{L}{12}\cdot f''(\xi)\cdot (\Delta z)^2 = \frac{20}{12}\cdot \frac{1}{10}\cdot (0.1)^2 = \frac{1}{600} \approx \mathbf{+0.001667}$$
- Maka $M_{\text{num}} = 2533.333333 + 0.001667 = \mathbf{2533.335000}$, identik persis dengan `centroidNumerator = 2533.335` pada mesin Mamdani!

---

### Siklus 3: Jaringan & Digital Forensik (JDF-03)
**Masukan crisp:** $\text{Akademik} = 86.8551$, $\text{Tes Kompetensi} = 40.0000$.

#### Tahap 1 — Fuzzifikasi (Substitusi Semua 6 Kurva)
- **Input 1: Skor Akademik ($x = 86.8551$):**
  - $\mu_{\text{LOW}}$ (LOW [0,0,20,40]): 86.8551 ≥ 40 $\Rightarrow \mathbf{0.0000}$
  - $\mu_{\text{MEDIUM}}$ (MEDIUM [20,50,80]): 86.8551 ≥ 80 $\Rightarrow \mathbf{0.0000}$
  - $\mu_{\text{HIGH}}$ (HIGH [60,80,100,100]): 80 ≤ 86.8551 ≤ 100 $\Rightarrow \mathbf{1.0000}$
- **Input 2: Skor Tes Kompetensi ($y = 40.0000$):**
  - $\mu_{\text{LOW}}$ (LOW [0,0,20,40]): Titik batas d = 40 → (40 - 40)/(40 - 20) = 0 $\Rightarrow \mathbf{0.0000}$
  - $\mu_{\text{MEDIUM}}$ (MEDIUM [20,50,80]): 20 < 40 ≤ 50 → (40 - 20)/(50 - 20) = 20/30 = 2/3 $\Rightarrow \mathbf{2/3 (≈ 0.6667)}$
  - $\mu_{\text{HIGH}}$ (HIGH [60,80,100,100]): 40.0000 ≤ 60 $\Rightarrow \mathbf{0.0000}$

#### Tahap 2 — Evaluasi Lengkap 9 Aturan (`R1`–`R9`, Implikasi `MIN`)

| Rule | Kondisi Antecedent | $\mu_{\text{Akad}}$ | $\mu_{\text{Tes}}$ | $\alpha_k = \min(\mu_{\text{Akad}}, \mu_{\text{Tes}})$ | Output | Status |
|:---:|:---|:---:|:---:|:---:|:---:|:---:|
| R1 | `LOW` AND `LOW` | 0.0000 | 0.0000 | 0.0000 | `LOW` | Tidak aktif |
| R2 | `LOW` AND `MEDIUM` | 0.0000 | 2/3 (≈ 0.6667) | 0.0000 | `LOW` | Tidak aktif |
| R3 | `LOW` AND `HIGH` | 0.0000 | 0.0000 | 0.0000 | `MEDIUM` | Tidak aktif |
| R4 | `MEDIUM` AND `LOW` | 0.0000 | 0.0000 | 0.0000 | `LOW` | Tidak aktif |
| R5 | `MEDIUM` AND `MEDIUM` | 0.0000 | 2/3 (≈ 0.6667) | 0.0000 | `MEDIUM` | Tidak aktif |
| R6 | `MEDIUM` AND `HIGH` | 0.0000 | 0.0000 | 0.0000 | `HIGH` | Tidak aktif |
| R7 | `HIGH` AND `LOW` | 1.0000 | 0.0000 | 0.0000 | `MEDIUM` | Tidak aktif |
| **R8** | `HIGH` AND `MEDIUM` | **1.0000** | **2/3 (≈ 0.6667)** | **2/3 (≈ 0.6667)** | **`HIGH`** | **AKTIF** |
| R9 | `HIGH` AND `HIGH` | 1.0000 | 0.0000 | 0.0000 | `HIGH` | Tidak aktif |

#### Tahap 3 — Agregasi (Komposisi `MAX` & Aljabar Titik Potong)
Pengelompokan aturan per himpunan output:
- $\alpha_{\text{LOW}}^{\max} = max(R1, R2, R4) = max(0, 0, 0) = \mathbf{0.0000}$
- $\alpha_{\text{MEDIUM}}^{\max} = max(R3, R5, R7) = max(0, 0, 0) = \mathbf{0.0000}$
- $\alpha_{\text{HIGH}}^{\max} = max(R6, R8, R9) = max(0, 2/3, 0) = \mathbf{2/3 (≈ 0.6667)}$

- Catatan presisi: kode Python mempertahankan pecahan eksak Decimal(2)/Decimal(3) (= 0.6666666...) selama agregasi dan hanya membulatkan ke 0.67/0.6667 untuk teks alasan & trace.
- Pemotongan (clipping) pada sisi naik HIGH: (z - 60) / 20 = 2/3  =>  z - 60 = 40/3  =>  z = 220/3 = 73.333333...

Persamaan kurva agregasi *piecewise* $\mu_{\text{agg}}(z)$:

| Interval $z$ | Persamaan $\mu_{\text{agg}}(z)$ |
|:---:|:---|
| [60, 220/3] | $\mu(z) = (z - 60) / 20$ |
| [220/3, 100] | $\mu(z) = 2/3$ |

#### Tahap 4 — Defuzzifikasi Centroid (Analitik Eksak vs Numerik Trapesium)
**A. Penurunan Integral Kalkulus Eksak:**
$$A = \int_0^{100} \mu_{\text{agg}}(z)\,dz, \qquad M = \int_0^{100} z \cdot \mu_{\text{agg}}(z)\,dz, \qquad z^* = \frac{M}{A}$$

| Segmen | Fungsi $\mu(z)$ | Luas $A_i = \int \mu(z)\,dz$ | Momen $M_i = \int z\,\mu(z)\,dz$ |
|:---:|:---|:---:|:---:|
| [60, 220/3] | $(z - 60) / 20$ | **40/9 (≈ 4.444444)** | **24800/81 (≈ 306.172840)** |
| [220/3, 100] | $2/3$ | **160/9 (≈ 17.777778)** | **41600/27 (≈ 1540.740741)** |
| **TOTAL ANALITIK** | | **200/9 (≈ 22.222222)** | **149600/81 (≈ 1846.913580)** |

- **Centroid Eksak Analitik:** $z^*_{\text{analitik}} = \dfrac{M}{A} = \mathbf{748/9 (≈ 83.111111)}$

**B. Verifikasi Integrasi Numerik Trapesium SI-PINAT ($\Delta z = 0.1$, 1.000 segmen):**
$$A_{\text{num}} = \sum_{k=0}^{999} \Delta z \cdot \frac{\mu(z_k) + \mu(z_{k+1})}{2}, \qquad M_{\text{num}} = \sum_{k=0}^{999} \Delta z \cdot \frac{z_k\mu(z_k) + z_{k+1}\mu(z_{k+1})}{2}$$
- **Numerator ($M_{\text{num}}$):** `1846.9106`
- **Denominator ($A_{\text{num}}$):** `22.2222`
- **Centroid 5 desimal:** `83.11119` → **Tampilan UI (2 desimal):** **`83.11%`** *(selisih vs analitik: `+0.000079`)*

---

## Bab 3 — Pemeringkatan, *Tie-Breaker* 4 Tingkat, & Generator Saran (`_build_advice`)

### 3.1 Mekanisme Pengurutan & *Tie-Breaker* 4 Tingkat
Ketiga jalur peminatan diurutkan berdasarkan tuple kunci berurutan di `compute_full_recommendations`:
1. `-suitabilityScoreExact` (skor kesesuaian **5 desimal**, tertinggi di atas)
2. `-competencyScoreExact` (skor tes kompetensi **4 desimal**, jika kesesuaian sama persis)
3. `-academicScoreExact` (skor akademik **4 desimal**, jika keduanya sama persis)
4. `specializationCode` (urutan alfabetis kode `ES-01`, `JDF-03`, `SC-02` sebagai penentu akhir)

| Peringkat | Kode | Jalur Peminatan | Akademik (4dp / UI) | Tes (4dp / UI) | Aturan Aktif | Kesesuaian (5dp) | UI |
|:---:|:---:|:---|---:|---:|:---:|---:|---:|
| **1** | `SC-02` | Sistem Cerdas | `89.9241` (89.92) | `50.0000` (50.00) | `R8 (1.00)` | `84.44450` | **84.44%** |
| **2** | `JDF-03` | Jaringan & Digital Forensik | `86.8551` (86.86) | `40.0000` (40.00) | `R8 (0.67)` | `83.11119` | **83.11%** |
| **3** | `ES-01` | Embedded System | `85.6486` (85.65) | `20.0000` (20.00) | `R7 (1.00)` | `50.00000` | **50.00%** |

- **Top Codes:** `['SC-02']` (`hasTie = False`)
- **Preferensi Mahasiswa (`SC-02`):** `preferenceStatus = SANGAT_SESUAI`, `gapToTop = 0.00%`

### 3.2 Matriks 9 Cabang Generator Saran (`_build_advice`)
Sistem membangkitkan teks saran dari matriks 3×3 menggunakan ambang batas crisp `< 60`, `[60, 70)`, dan `>= 70`:

| Kondisi Akademik | Kondisi Tes Kompetensi | Pola Saran Sistem | Jalur pada Simulasi Ini |
|:---:|:---:|:---|:---:|
| < 60 | < 60 | Nilai mata kuliah dan skor tes masih rendah; konsultasikan dengan Dosen PA. | — |
| < 60 | >= 70 | Hasil tes sudah kuat, namun nilai mata kuliah terkait masih perlu ditingkatkan. | — |
| < 60 | 60 – 69.99 | Skor tes cukup, namun nilai mata kuliah terkait masih rendah dan perlu ditingkatkan. | — |
| >= 70 | < 60 | Nilai mata kuliah sudah tinggi, namun hasil tes kompetensinya masih rendah. | **`ES-01`, `SC-02`, `JDF-03`** |
| 60 – 69.99 | < 60 | Nilai mata kuliah cukup, namun hasil tes kompetensinya masih rendah; perlu pendalaman materi. | — |
| 60 – 69.99 | 60 – 69.99 | Capaian akademik dan tes cukup seimbang, namun masih berpeluang ditingkatkan. | — |
| 60 – 69.99 | >= 70 | Hasil tes sudah kuat dan nilai mata kuliah cukup baik; pertahankan konsistensi belajar. | — |
| >= 70 | 60 – 69.99 | Nilai mata kuliah sudah tinggi dengan skor tes cukup; perkuat latihan teknis. | — |
| >= 70 | >= 70 | Konsistensi nilai dan kompetensi Anda pada jalur ini sudah baik. | *(Bonus: Tes=70 pada SC-02)* |

---

## Bab 4 — Bonus Simulasi Kasus *Overlap* Multi-Aturan (`ES-01`: Akademik `85.6486`, Tes `30.0000`)

Skenario ini menunjukkan secara lengkap cara sistem menangani **2 aturan aktif bersamaan** dengan himpunan output berbeda (`MEDIUM` dan `HIGH`) saat skor tes jatuh di daerah transisi $y = 30.00$.

### 4.1 Tahap 1 — Fuzzifikasi Lengkap
- **Akademik ($x = 85.6486$):** $\mu_{\text{LOW}} = 0.0000$, $\mu_{\text{MEDIUM}} = 0.0000$, $\mu_{\text{HIGH}} = \mathbf{1.0000}$.
- **Tes Kompetensi ($y = 30.0000$):**
  - $\mu_{\text{LOW}}(30)$: $20 < 30 < 40 \Rightarrow \dfrac{40 - 30}{20} = \mathbf{0.5000}$
  - $\mu_{\text{MEDIUM}}(30)$: $20 < 30 \le 50 \Rightarrow \dfrac{30 - 20}{30} = \dfrac{1}{3} \approx \mathbf{0.3333}$
  - $\mu_{\text{HIGH}}(30)$: $30 \le 60 \Rightarrow 0.0000$

### 4.2 Tahap 2 — Evaluasi Lengkap 9 Aturan (`R1`–`R9`)

| Rule | Kondisi Antecedent | $\mu_{\text{Akad}}$ | $\mu_{\text{Tes}}$ | $\alpha_k = \min$ | Output | Status |
|:---:|:---|:---:|:---:|:---:|:---:|:---:|
| R1 | `LOW` AND `LOW` | 0.0000 | 0.5000 | 0.0000 | `LOW` | Tidak aktif |
| R2 | `LOW` AND `MEDIUM` | 0.0000 | 1/3 (≈ 0.3333) | 0.0000 | `LOW` | Tidak aktif |
| R3 | `LOW` AND `HIGH` | 0.0000 | 0.0000 | 0.0000 | `MEDIUM` | Tidak aktif |
| R4 | `MEDIUM` AND `LOW` | 0.0000 | 0.5000 | 0.0000 | `LOW` | Tidak aktif |
| R5 | `MEDIUM` AND `MEDIUM` | 0.0000 | 1/3 (≈ 0.3333) | 0.0000 | `MEDIUM` | Tidak aktif |
| R6 | `MEDIUM` AND `HIGH` | 0.0000 | 0.0000 | 0.0000 | `HIGH` | Tidak aktif |
| **R7** | `HIGH` AND `LOW` | **1.0000** | **0.5000** | **0.5000** | **`MEDIUM`** | **AKTIF** |
| **R8** | `HIGH` AND `MEDIUM` | **1.0000** | **1/3 (≈ 0.3333)** | **1/3 (≈ 0.3333)** | **`HIGH`** | **AKTIF** |
| R9 | `HIGH` AND `HIGH` | 1.0000 | 0.0000 | 0.0000 | `HIGH` | Tidak aktif |

### 4.3 Tahap 3 — Agregasi MAX & Aljabar Titik Potong Kurva
- $\alpha_{\text{LOW}}^{\max} = \max(R1, R2, R4) = 0.0000$
- $\alpha_{\text{MEDIUM}}^{\max} = \max(R3, R5, R7) = \mathbf{0.5000}$ ($\frac{1}{2}$)
- $\alpha_{\text{HIGH}}^{\max} = \max(R6, R8, R9) = \mathbf{1/3}$ ($\approx 0.3333$)

**Pencarian Aljabar 4 Titik Batas Kurva Gabungan:**
1. **Clipping naik `MEDIUM` ($\alpha_{\text{MED}} = 0.5$):** $\dfrac{z - 20}{30} = 0.5 \Rightarrow z - 20 = 15 \Rightarrow \mathbf{z = 35}$.
2. **Clipping turun `MEDIUM` ($\alpha_{\text{MED}} = 0.5$):** $\dfrac{80 - z}{30} = 0.5 \Rightarrow 80 - z = 15 \Rightarrow \mathbf{z = 65}$.
3. **Clipping naik `HIGH` ($\alpha_{\text{HIGH}} = 1/3$):** $\dfrac{z - 60}{20} = \dfrac{1}{3} \Rightarrow z = 60 + \dfrac{20}{3} = \dfrac{200}{3} \approx \mathbf{66.6667}$.
4. **Titik potong sisi turun `MEDIUM` dengan kurva `HIGH`:**
   - Sisi turun `MEDIUM` pada $[65, 80]$ bernilai $\dfrac{80 - z}{30}$.
   - Pada $z = 66.\overline{6}$, nilai `MEDIUM` masih $\dfrac{80 - 200/3}{30} = \dfrac{40/3}{30} = \dfrac{4}{9} \approx 0.4444 > \dfrac{1}{3}$, sehingga kurva `MEDIUM` masih berada di atas dataran `HIGH`.
   - Keduanya bertemu saat $\dfrac{80 - z}{30} = \dfrac{1}{3} \Rightarrow 80 - z = 10 \Rightarrow \mathbf{z = 70}$ (di titik ini $\mu_{\text{HIGH}}(70) = 0.5 \ge \frac{1}{3}$, sehingga setelah $z = 70$ nilai maksimum dikuasai oleh dataran $\frac{1}{3}$ dari `HIGH`).

### 4.4 Tahap 4 — Penurunan Integral Lengkap 4 Segmen ($A_1..A_4$ dan $M_1..M_4$)

| Segmen $z$ | Fungsi $\mu_{\text{agg}}(z)$ | Penurunan Luas $A_i = \int_a^b \mu(z)\,dz$ | Penurunan Momen $M_i = \int_a^b z\,\mu(z)\,dz$ |
|:---:|:---|:---|:---|
| $[20, 35]$ | $\dfrac{z - 20}{30}$ | $\left[\frac{z^2}{60} - \frac{2z}{3}\right]_{20}^{35} = \mathbf{15/4}$ (`3.750000`) | $\left[\frac{z^3}{90} - \frac{z^2}{3}\right]_{20}^{35} = \mathbf{225/2}$ (`112.500000`) |
| $[35, 65]$ | $0.5$ ($\frac{1}{2}$) | $\left[\frac{z}{2}\right]_{35}^{65} = 0.5(30) = \mathbf{15}$ (`15.000000`) | $\left[\frac{z^2}{4}\right]_{35}^{65} = \frac{4225 - 1225}{4} = \mathbf{750}$ (`750.000000`) |
| $[65, 70]$ | $\dfrac{80 - z}{30}$ | $\left[\frac{8z}{3} - \frac{z^2}{60}\right]_{65}^{70} = \mathbf{25/12}$ (`2.083333`) | $\left[\frac{4z^2}{3} - \frac{z^3}{90}\right]_{65}^{70} = \mathbf{2525/18}$ (`140.277778`) |
| $[70, 100]$ | $1/3$ | $\left[\frac{z}{3}\right]_{70}^{100} = \mathbf{10}$ (`10.000000`) | $\left[\frac{z^2}{6}\right]_{70}^{100} = \frac{10000 - 4900}{6} = \mathbf{850}$ (`850.000000`) |
| **TOTAL** | | **$A = 185/6 \approx \mathbf{30.833333}$** | **$M = 16675/9 \approx \mathbf{1852.777778}$** |

- **Centroid Analitik:** $z^*_{\text{analitik}} = \dfrac{16675/9}{185/6} = \dfrac{6670}{111} \approx \mathbf{60.090090}$
- **Verifikasi Numerik SI-PINAT ($\Delta z = 0.1$):** Numerator = `1852.7783`, Denominator = `30.8333`, $z^*_{5\text{dp}} = \mathbf{60.09011}$ (**UI: `60.09%`**, selisih `+0.000020`).

---

## Bab 5 — Ringkasan Validasi Analitik vs Numerik Trapesium ($\Delta z = 0.1$)

| Kasus Simulasi | $A_{\text{analitik}}$ | $A_{\text{num}}$ | $M_{\text{analitik}}$ | $M_{\text{num}}$ | $z^*_{\text{analitik}}$ | $z^*_{\text{num}}$ (5dp) | UI | Galat $|\Delta z^*|$ |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|
| Siklus 1: `ES-01` (85.6486, 20) | 30.000000 | 30.0000 | 1500.000000 | 1500.0000 | 50.000000 | **50.00000** | **50.00%** | `0.000000` |
| Siklus 2: `SC-02` (89.9241, 50) | 30.000000 | 30.0000 | 2533.333333 | 2533.3350 | 84.444444 | **84.44450** | **84.44%** | `0.000056` |
| Siklus 3: `JDF-03` (86.8551, 40) | 22.222222 | 22.2222 | 1846.913580 | 1846.9106 | 83.111111 | **83.11119** | **83.11%** | `0.000079` |
| Bonus Overlap: `ES-01` (85.6486, 30) | 30.833333 | 30.8333 | 1852.777778 | 1852.7783 | 60.090090 | **60.09011** | **60.09%** | `0.000020` |
