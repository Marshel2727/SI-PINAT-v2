# Penjabaran Perhitungan Matematika Lengkap — Simulasi SI-PINAT v2

> **Metode:** Fuzzy Inference System **Mamdani** (`MIN` → `MAX` → **Centroid**)  
> **Aturan Nilai:** Peraturan Rektor UNM Nomor 2 Tahun 2025 Pasal 37 ayat (6) & (7)  
> **Kurikulum:** 32 Mata Kuliah Semester 1–4 Teknik Komputer JTIK FT-UNM (90 SKS)  
> **Sumber Data & Verifikasi:** [curriculum.py](../backend/app/domain/curriculum.py), [fuzzy.py](../backend/app/domain/fuzzy.py), [simulasi-perhitungan-sipinat.figcraft](./simulasi-perhitungan-sipinat.figcraft)

---

## 0. Mengapa Nilai Bobot ($w_{i,p}$) dan $\sum w$ Berbeda-Beda Antar Jalur?

Pada transkrip, setiap mata kuliah ke-$i$ ($i = 1, 2, \dots, 32$) memiliki bobot relevansi $w_{i,p} \in [0.1,\; 1.0]$ terhadap masing-masing jalur peminatan $p \in \{\text{ES-01},\; \text{SC-02},\; \text{JDF-03}\}$ sesuai Tabel 3 Proposal SI-PINAT:

- Pada **Semester 1**, terdapat 2 mata kuliah inti *Embedded System* berbobot `1.0` (`Sistem Digital` dan `Rangkaian Elektronika`), sehingga $\sum_{i \in S1} w_{i,\text{ES-01}} = 4.3$ lebih besar daripada $\sum w_{\text{SC-02}} = 3.5$ dan $\sum w_{\text{JDF-03}} = 3.3$.
- Pada **Semester 2–4**, porsi mata kuliah komputasi, basis data, kecerdasan buatan, statistika, dan logika fuzzy lebih banyak berelasi kuat dengan *Sistem Cerdas*, sehingga akumulasi total 32 mata kuliah menghasilkan $\sum w_{\text{ES-01}} = 18.0$, $\sum w_{\text{SC-02}} = 20.1$, dan $\sum w_{\text{JDF-03}} = 18.1$ (dengan penyebut $\sum \text{SKS}_i \cdot w_{i,p}$ masing-masing **`53.0`**, **`59.3`**, dan **`53.3`**).

### Bukti Matematis bahwa Perbedaan $\sum w$ Tidak Menguntungkan Jalur Tertentu

Skor akademik $X_p$ didefinisikan sebagai **rata-rata tertimbang (*weighted arithmetic mean*)** yang membagi total kontribusi dengan penyebut bobot efektif jalurnya sendiri:

$$
X_p = \frac{\sum_{i=1}^{32} S_i \cdot (\text{SKS}_i \cdot w_{i,p})}{\sum_{i=1}^{32} (\text{SKS}_i \cdot w_{i,p})}
$$

Jika seluruh 32 mata kuliah mendapat nilai sempurna **A** ($S_i = 100$ untuk semua $i$), maka:

$$
\begin{aligned}
X_{\text{ES-01}} &= \frac{100 \times 53.0}{53.0} = 100.00, \\
X_{\text{SC-02}} &= \frac{100 \times 59.3}{59.3} = 100.00, \\
X_{\text{JDF-03}} &= \frac{100 \times 53.3}{53.3} = 100.00.
\end{aligned}
$$

Ketiganya tetap berada pada skala adil $[0,\; 100]$. Besarnya $w_{i,p}$ hanya menentukan **seberapa sensitif** skor $X_p$ terhadap nilai mata kuliah tersebut.

---

## Tahap 1 — Konversi Nilai Huruf, Skor Normalisasi ($S_i$), dan Perhitungan IPK

### 1.1 Rumus Konversi Pasal 37 ayat (6) & (7)

Setiap nilai huruf dikonversi ke Angka Mutu $M_i \in [0.00,\; 4.00]$, kemudian dinormalisasi ke skala $[0.00,\; 100.00]$:

$$
S_i = M_i \times 25, \qquad \text{Status Lulus} \iff M_i \ge 2.00 \; (\text{huruf A s.d. C})
$$

Distribusi nilai transkrip 32 MK pada simulasi ini ($32/32$ lulus, $0$ tidak lulus):

$$ \text{A}=11 \; (M=4.00,\; S=100.00),\quad \text{A-}=8 \; (M=3.75,\; S=93.75),\quad \text{B+}=7 \; (M=3.25,\; S=81.25),\quad \text{B}=3 \; (M=3.00,\; S=75.00),\quad \text{B-}=2 \; (M=2.75,\; S=68.75),\quad \text{C+}=1 \; (M=2.25,\; S=56.25) $$

### 1.2 Penjabaran Perhitungan IPS per Semester dan IPK Keseluruhan

$$
\text{IPS}_s = \frac{\sum_{i \in s} (\text{SKS}_i \cdot M_i)}{\sum_{i \in s} \text{SKS}_i}, \qquad \text{IPK} = \frac{\sum_{i=1}^{32} (\text{SKS}_i \cdot M_i)}{\sum_{i=1}^{32} \text{SKS}_i}
$$

$$
\begin{aligned}
\text{Semester 1}:\quad \sum(\text{SKS} \cdot M)_{S1} &= (2 \times 4.00) + (3 \times 3.75) + (2 \times 4.00) + (3 \times 3.25) + (3 \times 4.00) + (3 \times 3.25) + (3 \times 2.75) + (3 \times 3.75) \\
&= 8.00 + 11.25 + 8.00 + 9.75 + 12.00 + 9.75 + 8.25 + 11.25 = 78.25, \quad \text{IPS}_{S1} = \frac{78.25}{22} = 3.5568 \approx 3.56 \\
\text{Semester 2}:\quad \sum(\text{SKS} \cdot M)_{S2} &= (3 \times 3.75) + (3 \times 3.00) + (3 \times 3.00) + (3 \times 4.00) + (2 \times 4.00) + (3 \times 4.00) + (2 \times 3.75) + (3 \times 3.25) \\
&= 11.25 + 9.00 + 9.00 + 12.00 + 8.00 + 12.00 + 7.50 + 9.75 = 78.50, \quad \text{IPS}_{S2} = \frac{78.50}{22} = 3.5682 \approx 3.57 \\
\text{Semester 3}:\quad \sum(\text{SKS} \cdot M)_{S3} &= (2 \times 3.25) + (3 \times 3.75) + (3 \times 4.00) + (3 \times 3.25) + (3 \times 2.25) + (3 \times 3.75) + (3 \times 4.00) + (3 \times 4.00) \\
&= 6.50 + 11.25 + 12.00 + 9.75 + 6.75 + 11.25 + 12.00 + 12.00 = 81.50, \quad \text{IPS}_{S3} = \frac{81.50}{23} = 3.5435 \approx 3.54 \\
\text{Semester 4}:\quad \sum(\text{SKS} \cdot M)_{S4} &= (3 \times 3.75) + (3 \times 3.25) + (2 \times 4.00) + (3 \times 3.75) + (3 \times 3.00) + (3 \times 2.75) + (3 \times 3.25) + (3 \times 4.00) \\
&= 11.25 + 9.75 + 8.00 + 11.25 + 9.00 + 8.25 + 9.75 + 12.00 = 79.25, \quad \text{IPS}_{S4} = \frac{79.25}{23} = 3.4457 \approx 3.45 \\
\text{IPK Total} &= \frac{78.25 + 78.50 + 81.50 + 79.25}{22 + 22 + 23 + 23} = \frac{317.50}{90} = 3.5278 \approx \mathbf{3.53}
\end{aligned}
$$

---

## Tahap 2 — Penjabaran Eksplisit Skor Akademik Tertimbang ($X_p$) untuk Ketiga Jalur

Untuk setiap jalur $p$, didefinisikan bobot efektif per mata kuliah $b_{i,p} = \text{SKS}_i \cdot w_{i,p}$ dan kontribusi tertimbang $K_{i,p} = S_i \cdot b_{i,p} = S_i \cdot \text{SKS}_i \cdot w_{i,p}$, sehingga:

$$
X_p = \frac{\sum_{i=1}^{32} K_{i,p}}{\sum_{i=1}^{32} b_{i,p}}
$$

### 2.1 Jalur ES-01 — Embedded System

**A. Penjabaran Penyebut Bobot Efektif $\sum (\text{SKS}_i \cdot w_{i,\text{ES-01}})$ per Semester:**

$$
\begin{aligned}
\text{S1}:\quad & (2 \times 0.1) + (3 \times 0.6) + (2 \times 0.1) + (3 \times 1.0) + (3 \times 0.8) + (3 \times 0.2) + (3 \times 1.0) + (3 \times 0.5) \\
&= 0.2 + 1.8 + 0.2 + 3.0 + 2.4 + 0.6 + 3.0 + 1.5 = \mathbf{12.7} \\
\text{S2}:\quad & (3 \times 0.5) + (3 \times 0.7) + (3 \times 1.0) + (3 \times 0.4) + (2 \times 0.1) + (3 \times 0.7) + (2 \times 0.1) + (3 \times 0.6) \\
&= 1.5 + 2.1 + 3.0 + 1.2 + 0.2 + 2.1 + 0.2 + 1.8 = \mathbf{12.1} \\
\text{S3}:\quad & (2 \times 0.5) + (3 \times 0.6) + (3 \times 0.7) + (3 \times 0.4) + (3 \times 1.0) + (3 \times 0.4) + (3 \times 0.7) + (3 \times 0.6) \\
&= 1.0 + 1.8 + 2.1 + 1.2 + 3.0 + 1.2 + 2.1 + 1.8 = \mathbf{14.2} \\
\text{S4}:\quad & (3 \times 0.5) + (3 \times 0.6) + (2 \times 0.1) + (3 \times 0.6) + (3 \times 1.0) + (3 \times 0.5) + (3 \times 0.7) + (3 \times 0.7) \\
&= 1.5 + 1.8 + 0.2 + 1.8 + 3.0 + 1.5 + 2.1 + 2.1 = \mathbf{14.0} \\
\sum_{i=1}^{32} (\text{SKS}_i \cdot w_{i,\text{ES-01}}) &= 12.7 + 12.1 + 14.2 + 14.0 = \mathbf{53.0}
\end{aligned}
$$

**B. Penjabaran Pembilang Kontribusi $\sum (S_i \cdot \text{SKS}_i \cdot w_{i,\text{ES-01}})$ per Semester:**

$$
\begin{aligned}
\text{S1}:\quad & (100.00 \times 0.2) + (93.75 \times 1.8) + (100.00 \times 0.2) + (81.25 \times 3.0) + (100.00 \times 2.4) + (81.25 \times 0.6) + (68.75 \times 3.0) + (93.75 \times 1.5) \\
&= 20 + 168.75 + 20 + 243.75 + 240 + 48.75 + 206.25 + 140.625 = \mathbf{1088.125} \\
\text{S2}:\quad & (93.75 \times 1.5) + (75.00 \times 2.1) + (75.00 \times 3.0) + (100.00 \times 1.2) + (100.00 \times 0.2) + (100.00 \times 2.1) + (93.75 \times 0.2) + (81.25 \times 1.8) \\
&= 140.625 + 157.5 + 225 + 120 + 20 + 210 + 18.75 + 146.25 = \mathbf{1038.125} \\
\text{S3}:\quad & (81.25 \times 1.0) + (93.75 \times 1.8) + (100.00 \times 2.1) + (81.25 \times 1.2) + (56.25 \times 3.0) + (93.75 \times 1.2) + (100.00 \times 2.1) + (100.00 \times 1.8) \\
&= 81.25 + 168.75 + 210 + 97.5 + 168.75 + 112.5 + 210 + 180 = \mathbf{1228.75} \\
\text{S4}:\quad & (93.75 \times 1.5) + (81.25 \times 1.8) + (100.00 \times 0.2) + (93.75 \times 1.8) + (75.00 \times 3.0) + (68.75 \times 1.5) + (81.25 \times 2.1) + (100.00 \times 2.1) \\
&= 140.625 + 146.25 + 20 + 168.75 + 225 + 103.125 + 170.625 + 210 = \mathbf{1184.375} \\
\sum_{i=1}^{32} K_{i,\text{ES-01}} &= 1088.125 + 1038.125 + 1228.75 + 1184.375 = \mathbf{4539.375}
\end{aligned}
$$

**C. Pembagian Skor Akademik Akhir $X_{\text{ES-01}}$:**

$$
X_{\text{ES-01}} = \frac{4539.375}{53.0} = 85.648585 \xrightarrow{\text{ROUND\_HALF\_UP}} \mathbf{85.6486} \approx \mathbf{85.65}
$$

### 2.2 Jalur SC-02 — Sistem Cerdas

**A. Penjabaran Penyebut Bobot Efektif $\sum (\text{SKS}_i \cdot w_{i,\text{SC-02}})$ per Semester:**

$$
\begin{aligned}
\text{S1}:\quad & (2 \times 0.1) + (3 \times 0.9) + (2 \times 0.1) + (3 \times 0.5) + (3 \times 0.9) + (3 \times 0.2) + (3 \times 0.3) + (3 \times 0.5) \\
&= 0.2 + 2.7 + 0.2 + 1.5 + 2.7 + 0.6 + 0.9 + 1.5 = \mathbf{10.3} \\
\text{S2}:\quad & (3 \times 0.9) + (3 \times 0.6) + (3 \times 0.5) + (3 \times 0.9) + (2 \times 0.1) + (3 \times 1.0) + (2 \times 0.1) + (3 \times 0.5) \\
&= 2.7 + 1.8 + 1.5 + 2.7 + 0.2 + 3.0 + 0.2 + 1.5 = \mathbf{13.6} \\
\text{S3}:\quad & (2 \times 0.5) + (3 \times 0.9) + (3 \times 1.0) + (3 \times 0.7) + (3 \times 0.4) + (3 \times 0.7) + (3 \times 0.9) + (3 \times 1.0) \\
&= 1.0 + 2.7 + 3.0 + 2.1 + 1.2 + 2.1 + 2.7 + 3.0 = \mathbf{17.8} \\
\text{S4}:\quad & (3 \times 1.0) + (3 \times 0.7) + (2 \times 0.1) + (3 \times 0.9) + (3 \times 0.7) + (3 \times 0.6) + (3 \times 0.9) + (3 \times 1.0) \\
&= 3.0 + 2.1 + 0.2 + 2.7 + 2.1 + 1.8 + 2.7 + 3.0 = \mathbf{17.6} \\
\sum_{i=1}^{32} (\text{SKS}_i \cdot w_{i,\text{SC-02}}) &= 10.3 + 13.6 + 17.8 + 17.6 = \mathbf{59.3}
\end{aligned}
$$

**B. Penjabaran Pembilang Kontribusi $\sum (S_i \cdot \text{SKS}_i \cdot w_{i,\text{SC-02}})$ per Semester:**

$$
\begin{aligned}
\text{S1}:\quad & (100.00 \times 0.2) + (93.75 \times 2.7) + (100.00 \times 0.2) + (81.25 \times 1.5) + (100.00 \times 2.7) + (81.25 \times 0.6) + (68.75 \times 0.9) + (93.75 \times 1.5) \\
&= 20 + 253.125 + 20 + 121.875 + 270 + 48.75 + 61.875 + 140.625 = \mathbf{936.25} \\
\text{S2}:\quad & (93.75 \times 2.7) + (75.00 \times 1.8) + (75.00 \times 1.5) + (100.00 \times 2.7) + (100.00 \times 0.2) + (100.00 \times 3.0) + (93.75 \times 0.2) + (81.25 \times 1.5) \\
&= 253.125 + 135 + 112.5 + 270 + 20 + 300 + 18.75 + 121.875 = \mathbf{1231.25} \\
\text{S3}:\quad & (81.25 \times 1.0) + (93.75 \times 2.7) + (100.00 \times 3.0) + (81.25 \times 2.1) + (56.25 \times 1.2) + (93.75 \times 2.1) + (100.00 \times 2.7) + (100.00 \times 3.0) \\
&= 81.25 + 253.125 + 300 + 170.625 + 67.5 + 196.875 + 270 + 300 = \mathbf{1639.375} \\
\text{S4}:\quad & (93.75 \times 3.0) + (81.25 \times 2.1) + (100.00 \times 0.2) + (93.75 \times 2.7) + (75.00 \times 2.1) + (68.75 \times 1.8) + (81.25 \times 2.7) + (100.00 \times 3.0) \\
&= 281.25 + 170.625 + 20 + 253.125 + 157.5 + 123.75 + 219.375 + 300 = \mathbf{1525.625} \\
\sum_{i=1}^{32} K_{i,\text{SC-02}} &= 936.25 + 1231.25 + 1639.375 + 1525.625 = \mathbf{5332.5}
\end{aligned}
$$

**C. Pembagian Skor Akademik Akhir $X_{\text{SC-02}}$:**

$$
X_{\text{SC-02}} = \frac{5332.5}{59.3} = 89.924115 \xrightarrow{\text{ROUND\_HALF\_UP}} \mathbf{89.9241} \approx \mathbf{89.92}
$$

### 2.3 Jalur JDF-03 — Jaringan & Digital Forensik

**A. Penjabaran Penyebut Bobot Efektif $\sum (\text{SKS}_i \cdot w_{i,\text{JDF-03}})$ per Semester:**

$$
\begin{aligned}
\text{S1}:\quad & (2 \times 0.1) + (3 \times 0.5) + (2 \times 0.1) + (3 \times 0.6) + (3 \times 0.8) + (3 \times 0.2) + (3 \times 0.5) + (3 \times 0.5) \\
&= 0.2 + 1.5 + 0.2 + 1.8 + 2.4 + 0.6 + 1.5 + 1.5 = \mathbf{9.7} \\
\text{S2}:\quad & (3 \times 0.5) + (3 \times 0.9) + (3 \times 0.7) + (3 \times 0.7) + (2 \times 0.1) + (3 \times 0.7) + (2 \times 0.1) + (3 \times 1.0) \\
&= 1.5 + 2.7 + 2.1 + 2.1 + 0.2 + 2.1 + 0.2 + 3.0 = \mathbf{13.9} \\
\text{S3}:\quad & (2 \times 0.5) + (3 \times 0.8) + (3 \times 0.7) + (3 \times 0.5) + (3 \times 0.6) + (3 \times 0.8) + (3 \times 0.7) + (3 \times 0.6) \\
&= 1.0 + 2.4 + 2.1 + 1.5 + 1.8 + 2.4 + 2.1 + 1.8 = \mathbf{15.1} \\
\text{S4}:\quad & (3 \times 0.6) + (3 \times 0.6) + (2 \times 0.1) + (3 \times 0.7) + (3 \times 0.9) + (3 \times 1.0) + (3 \times 0.5) + (3 \times 0.5) \\
&= 1.8 + 1.8 + 0.2 + 2.1 + 2.7 + 3.0 + 1.5 + 1.5 = \mathbf{14.6} \\
\sum_{i=1}^{32} (\text{SKS}_i \cdot w_{i,\text{JDF-03}}) &= 9.7 + 13.9 + 15.1 + 14.6 = \mathbf{53.3}
\end{aligned}
$$

**B. Penjabaran Pembilang Kontribusi $\sum (S_i \cdot \text{SKS}_i \cdot w_{i,\text{JDF-03}})$ per Semester:**

$$
\begin{aligned}
\text{S1}:\quad & (100.00 \times 0.2) + (93.75 \times 1.5) + (100.00 \times 0.2) + (81.25 \times 1.8) + (100.00 \times 2.4) + (81.25 \times 0.6) + (68.75 \times 1.5) + (93.75 \times 1.5) \\
&= 20 + 140.625 + 20 + 146.25 + 240 + 48.75 + 103.125 + 140.625 = \mathbf{859.375} \\
\text{S2}:\quad & (93.75 \times 1.5) + (75.00 \times 2.7) + (75.00 \times 2.1) + (100.00 \times 2.1) + (100.00 \times 0.2) + (100.00 \times 2.1) + (93.75 \times 0.2) + (81.25 \times 3.0) \\
&= 140.625 + 202.5 + 157.5 + 210 + 20 + 210 + 18.75 + 243.75 = \mathbf{1203.125} \\
\text{S3}:\quad & (81.25 \times 1.0) + (93.75 \times 2.4) + (100.00 \times 2.1) + (81.25 \times 1.5) + (56.25 \times 1.8) + (93.75 \times 2.4) + (100.00 \times 2.1) + (100.00 \times 1.8) \\
&= 81.25 + 225 + 210 + 121.875 + 101.25 + 225 + 210 + 180 = \mathbf{1354.375} \\
\text{S4}:\quad & (93.75 \times 1.8) + (81.25 \times 1.8) + (100.00 \times 0.2) + (93.75 \times 2.1) + (75.00 \times 2.7) + (68.75 \times 3.0) + (81.25 \times 1.5) + (100.00 \times 1.5) \\
&= 168.75 + 146.25 + 20 + 196.875 + 202.5 + 206.25 + 121.875 + 150 = \mathbf{1212.5} \\
\sum_{i=1}^{32} K_{i,\text{JDF-03}} &= 859.375 + 1203.125 + 1354.375 + 1212.5 = \mathbf{4629.375}
\end{aligned}
$$

**C. Pembagian Skor Akademik Akhir $X_{\text{JDF-03}}$:**

$$
X_{\text{JDF-03}} = \frac{4629.375}{53.3} = 86.855066 \xrightarrow{\text{ROUND\_HALF\_UP}} \mathbf{86.8551} \approx \mathbf{86.86}
$$

![Gambar 1. Langkah 1–2: Konversi Nilai 32 MK, Skor Akademik, & Grafik Distribusi/Tren](./simulasi-artboards/01_Langkah_1-2_Konversi_dan_Skor_Akademik.png)

---

## Tahap 3 — Perhitungan Skor Tes Kompetensi ($Y_p$)

Tes kompetensi terdiri atas **30 soal** (**10 soal** per jalur peminatan). Karena transkrip masukan hanya berisi nilai 32 mata kuliah, simulasi menggunakan skenario jawaban benar `SC-02 = 9/10`, `JDF-03 = 7/10`, dan `ES-01 = 3/10`:

$$
Y_p = \frac{\text{Jumlah Benar}_p}{10} \times 100
$$

$$
\begin{aligned}
Y_{\text{ES-01}} &= \frac{3}{10} \times 100 = \mathbf{30.00} \\
Y_{\text{SC-02}} &= \frac{9}{10} \times 100 = \mathbf{90.00} \\
Y_{\text{JDF-03}} &= \frac{7}{10} \times 100 = \mathbf{70.00} \\
\end{aligned}
$$

---

## Tahap 4 — Fuzzifikasi ($\mu$): Definisi Piecewise & Substitusi Aljabar

Ketiga variabel linguistik — Input Akademik ($X$), Input Tes ($Y$), dan Output Kesesuaian ($z$) — menggunakan himpunan keanggotaan identik pada domain $v \in [0,\; 100]$:

$$
\mu_{\text{Rendah}}(v) = \begin{cases} 1, & 0 \le v \le 20 \\ \dfrac{40 - v}{40 - 20} = \dfrac{40 - v}{20}, & 20 < v < 40 \\ 0, & v \ge 40 \end{cases}
\qquad
\mu_{\text{Sedang}}(v) = \begin{cases} 0, & v \le 20 \text{ atau } v \ge 80 \\ \dfrac{v - 20}{50 - 20} = \dfrac{v - 20}{30}, & 20 < v \le 50 \\ \dfrac{80 - v}{80 - 50} = \dfrac{80 - v}{30}, & 50 < v < 80 \end{cases}
$$

$$
\mu_{\text{Tinggi}}(v) = \begin{cases} 0, & v \le 60 \\ \dfrac{v - 60}{80 - 60} = \dfrac{v - 60}{20}, & 60 < v < 80 \\ 1, & 80 \le v \le 100 \end{cases}
$$

### Substitusi Nilai Numerik ke Fungsi Keanggotaan

1. **Jalur ES-01** ($X = 85.6486$, $Y = 30.00$):
   $$
   \begin{aligned}
   X = 85.6486 \ge 80 \;&\Rightarrow\; \mu_R(X) = 0, \quad \mu_S(X) = 0, \quad \mu_T(X) = \mathbf{1.0000} \\
   Y = 30.00 \in (20, 40) \;&\Rightarrow\; \mu_R(30) = \frac{40 - 30}{20} = \frac{10}{20} = \mathbf{0.5000}, \quad \mu_S(30) = \frac{30 - 20}{30} = \frac{10}{30} = \mathbf{0.3333}, \quad \mu_T(30) = 0
   \end{aligned}
   $$
2. **Jalur SC-02** ($X = 89.9241$, $Y = 90.00$):
   $$
   \begin{aligned}
   X = 89.9241 \ge 80 \;&\Rightarrow\; \mu_R(X) = 0, \quad \mu_S(X) = 0, \quad \mu_T(X) = \mathbf{1.0000} \\
   Y = 90.00 \ge 80 \;&\Rightarrow\; \mu_R(90) = 0, \quad \mu_S(90) = 0, \quad \mu_T(90) = \mathbf{1.0000}
   \end{aligned}
   $$
3. **Jalur JDF-03** ($X = 86.8551$, $Y = 70.00$):
   $$
   \begin{aligned}
   X = 86.8551 \ge 80 \;&\Rightarrow\; \mu_R(X) = 0, \quad \mu_S(X) = 0, \quad \mu_T(X) = \mathbf{1.0000} \\
   Y = 70.00 \in (60, 80) \;&\Rightarrow\; \mu_R(70) = 0, \quad \mu_S(70) = \frac{80 - 70}{30} = \frac{10}{30} = \mathbf{0.3333}, \quad \mu_T(70) = \frac{70 - 60}{20} = \frac{10}{20} = \mathbf{0.5000}
   \end{aligned}
   $$

![Gambar 2. Langkah 3–4: Skor Tes Kompetensi & Grafik Fungsi Keanggotaan (X, Y, z)](./simulasi-artboards/02_Langkah_3-4_Tes_Kompetensi_dan_Fuzzifikasi.png)

---

## Tahap 5 — Inferensi Implikasi Mamdani (`MIN`) untuk 9 Aturan (`R1–R9`)

Setiap aturan ke-$k$ ($k = 1 \dots 9$) menghitung kekuatan aktivasi $\alpha_k = \min\big(\mu_A(X_p),\; \mu_T(Y_p)\big)$ lalu memotong himpunan output konsekuen dengan operator **MIN**:

$$ \mu_k(z) = \min\big(\alpha_k,\; \mu_{\text{out}, k}(z)\big) $$

$$
\begin{aligned}
\text{R1} \; (R \cap R \Rightarrow \text{Rendah}):\quad & \text{ES: } \min(0.0000, 0.5000) = 0 \;\big|\; \text{SC: } \min(0.0000, 0.0000) = 0 \;\big|\; \text{JDF: } \min(0.0000, 0.0000) = 0 \\
\text{R2} \; (R \cap S \Rightarrow \text{Rendah}):\quad & \text{ES: } \min(0.0000, 0.3333) = 0 \;\big|\; \text{SC: } \min(0.0000, 0.0000) = 0 \;\big|\; \text{JDF: } \min(0.0000, 0.3333) = 0 \\
\text{R3} \; (R \cap T \Rightarrow \text{Sedang}):\quad & \text{ES: } \min(0.0000, 0.0000) = 0 \;\big|\; \text{SC: } \min(0.0000, 1.0000) = 0 \;\big|\; \text{JDF: } \min(0.0000, 0.5000) = 0 \\
\text{R4} \; (S \cap R \Rightarrow \text{Rendah}):\quad & \text{ES: } \min(0.0000, 0.5000) = 0 \;\big|\; \text{SC: } \min(0.0000, 0.0000) = 0 \;\big|\; \text{JDF: } \min(0.0000, 0.0000) = 0 \\
\text{R5} \; (S \cap S \Rightarrow \text{Sedang}):\quad & \text{ES: } \min(0.0000, 0.3333) = 0 \;\big|\; \text{SC: } \min(0.0000, 0.0000) = 0 \;\big|\; \text{JDF: } \min(0.0000, 0.3333) = 0 \\
\text{R6} \; (S \cap T \Rightarrow \text{Tinggi}):\quad & \text{ES: } \min(0.0000, 0.0000) = 0 \;\big|\; \text{SC: } \min(0.0000, 1.0000) = 0 \;\big|\; \text{JDF: } \min(0.0000, 0.5000) = 0 \\
\text{R7} \; (T \cap R \Rightarrow \text{Sedang}):\quad & \text{ES: } \min(1.0000, 0.5000) = \mathbf{0.5000} \;\big|\; \text{SC: } \min(1.0000, 0.0000) = 0 \;\big|\; \text{JDF: } \min(1.0000, 0.0000) = 0 \\
\text{R8} \; (T \cap S \Rightarrow \text{Tinggi}):\quad & \text{ES: } \min(1.0000, 0.3333) = \mathbf{0.3333} \;\big|\; \text{SC: } \min(1.0000, 0.0000) = 0 \;\big|\; \text{JDF: } \min(1.0000, 0.3333) = \mathbf{0.3333} \\
\text{R9} \; (T \cap T \Rightarrow \text{Tinggi}):\quad & \text{ES: } \min(1.0000, 0.0000) = 0 \;\big|\; \text{SC: } \min(1.0000, 1.0000) = \mathbf{1.0000} \;\big|\; \text{JDF: } \min(1.0000, 0.5000) = \mathbf{0.5000} \\
\end{aligned}
$$

Lima evaluasi aturan aktif ($\alpha_k > 0$) menghasilkan fungsi output terpotong berikut:

- **SC-02 (`R9`):** $\mu_{R9}(z) = \min\big(1.0000,\; \mu_{\text{Tinggi}}(z)\big) = \mu_{\text{Tinggi}}(z)$ pada $z \in [60, 100]$.
- **JDF-03 (`R8` & `R9`):** $\mu_{R8}(z) = \min\big(\tfrac{1}{3},\; \mu_{\text{Tinggi}}(z)\big)$ dan $\mu_{R9}(z) = \min\big(\tfrac{1}{2},\; \mu_{\text{Tinggi}}(z)\big)$.
- **ES-01 (`R7` & `R8`):** $\mu_{R7}(z) = \min\big(\tfrac{1}{2},\; \mu_{\text{Sedang}}(z)\big)$ dan $\mu_{R8}(z) = \min\big(\tfrac{1}{3},\; \mu_{\text{Tinggi}}(z)\big)$.

![Gambar 3. Langkah 5: Matriks 9 Aturan & Grafik Rule Viewer Implikasi MIN](./simulasi-artboards/03_Langkah_5_Inferensi_Implikasi_MIN_RuleViewer.png)

---

## Tahap 6 — Komposisi Agregasi (`MAX`) dan Penurunan Titik Potong Kurva

Penggabungan seluruh aturan aktif menggunakan operator **MAX** per himpunan output:

$$ \alpha_{\text{Rendah}} = \max(\alpha_{R1}, \alpha_{R2}, \alpha_{R4}), \qquad \alpha_{\text{Sedang}} = \max(\alpha_{R3}, \alpha_{R5}, \alpha_{R7}), \qquad \alpha_{\text{Tinggi}} = \max(\alpha_{R6}, \alpha_{R8}, \alpha_{R9}) $$
$$ \mu_{\text{agg}}(z) = \max\Big(\min(\alpha_R,\mu_R(z)),\; \min(\alpha_S,\mu_S(z)),\; \min(\alpha_T,\mu_T(z))\Big) $$

### 6.1 Jalur SC-02 (Sistem Cerdas)
- $\alpha_R = 0,\; \alpha_S = 0,\; \alpha_T = \max(0, 0, 1.0000) = 1.0000$.
$$ \mu_{\text{agg, SC-02}}(z) = \begin{cases} 0, & 0 \le z < 60 \\ \dfrac{z - 60}{20}, & 60 \le z < 80 \\ 1, & 80 \le z \le 100 \end{cases} $$

### 6.2 Jalur JDF-03 (Jaringan & Digital Forensik)
- $\alpha_R = 0,\; \alpha_S = 0,\; \alpha_T = \max(0, 0.3333, 0.5000) = 0.5000$.
- Titik potong bahu plateau `R9`: $\dfrac{z - 60}{20} = \dfrac{1}{2} \Rightarrow z - 60 = 10 \Rightarrow z = \mathbf{70}$ (sedangkan `R8` berhenti di $z = 66.6667$ pada $\mu = \frac{1}{3}$, tertutup oleh `R9`).
$$ \mu_{\text{agg, JDF-03}}(z) = \begin{cases} 0, & 0 \le z < 60 \\ \dfrac{z - 60}{20}, & 60 \le z < 70 \\ \dfrac{1}{2} = 0.5000, & 70 \le z \le 100 \end{cases} $$

### 6.3 Jalur ES-01 (Embedded System) — Penurunan Titik Potong `R7` dan `R8`
- $\alpha_R = 0,\; \alpha_S = \max(0, 0, 0.5000) = \tfrac{1}{2},\; \alpha_T = \max(0, 0.3333, 0) = \tfrac{1}{3}$.
- Titik bahu `R7` pada $\mu_{\text{Sedang}}(z) = \frac{1}{2}$:
  $$ \frac{z - 20}{30} = \frac{1}{2} \Rightarrow z = \mathbf{35}, \qquad \frac{80 - z}{30} = \frac{1}{2} \Rightarrow 80 - z = 15 \Rightarrow z = \mathbf{65} $$
- Titik potong lereng turun `R7` dengan plateau `R8` ($\alpha_T = \frac{1}{3}$):
  $$ \frac{80 - z}{30} = \frac{1}{3} \Rightarrow 80 - z = 10 \Rightarrow z = \mathbf{70} $$
  *(Catatan: bahu `R8` pada $\frac{z-60}{20} = \frac{1}{3} \Rightarrow z = 66.6667$ masih di bawah lereng `R7` karena $\mu_{R7}(66.6667) = \frac{80 - 66.6667}{30} = \frac{4}{9} = 0.4444 > \frac{1}{3}$.)*
$$ \mu_{\text{agg, ES-01}}(z) = \begin{cases} 0, & 0 \le z < 20 \\ \dfrac{z - 20}{30}, & 20 \le z < 35 \\ \dfrac{1}{2} = 0.5000, & 35 \le z < 65 \\ \dfrac{80 - z}{30}, & 65 \le z < 70 \\ \dfrac{1}{3} \approx 0.3333, & 70 \le z \le 100 \end{cases} $$

![Gambar 4. Langkah 6: Grafik Komposisi Agregasi MAX & Titik Sudut Kritis](./simulasi-artboards/04_Langkah_6_Komposisi_Agregasi_MAX.png)

---

## Tahap 7 — Defuzzifikasi Centroid ($z^*$): Penurunan Integral Analitik vs Numerik Trapesium

Rumus dasar pusat massa (*Center of Area*):

$$ z^* = \frac{M}{A} = \frac{\int_0^{100} z \cdot \mu_{\text{agg}}(z)\,dz}{\int_0^{100} \mu_{\text{agg}}(z)\,dz} = \frac{\sum_{k} M_k}{\sum_{k} A_k} $$

### 7.1 Jalur SC-02 — Partisi $[60, 80]$ dan $[80, 100]$

$$
\begin{aligned}
A_1 &= \int_{60}^{80} \frac{z - 60}{20}\,dz = \left[\frac{(z - 60)^2}{40}\right]_{60}^{80} = \frac{20^2 - 0}{40} = \mathbf{10.0000} \\
M_1 &= \int_{60}^{80} z \cdot \frac{z - 60}{20}\,dz = \frac{1}{20}\int_{60}^{80} (z^2 - 60z)\,dz = \frac{1}{20}\left[\frac{z^3}{3} - 30z^2\right]_{60}^{80} \\
    &= \frac{1}{20}\left(\left(\frac{512000}{3} - 192000\right) - \left(\frac{216000}{3} - 108000\right)\right) = \frac{1}{20}\left(-\frac{64000}{3} + 36000\right) = \frac{2200}{3} = \mathbf{733.3333} \\
A_2 &= \int_{80}^{100} 1\,dz = \big[z\big]_{80}^{100} = 100 - 80 = \mathbf{20.0000} \\
M_2 &= \int_{80}^{100} z\,dz = \left[\frac{z^2}{2}\right]_{80}^{100} = \frac{10000 - 6400}{2} = \mathbf{1800.0000} \\
z^*_{\text{analitik, SC-02}} &= \frac{733.3333 + 1800.0000}{10.0000 + 20.0000} = \frac{7600/3}{30} = \frac{760}{9} = 84.44444\dots \approx \mathbf{84.44\%}
\end{aligned}
$$

### 7.2 Jalur JDF-03 — Partisi $[60, 70]$ dan $[70, 100]$

$$
\begin{aligned}
A_1 &= \int_{60}^{70} \frac{z - 60}{20}\,dz = \left[\frac{(z - 60)^2}{40}\right]_{60}^{70} = \frac{10^2}{40} = \frac{5}{2} = \mathbf{2.5000} \\
M_1 &= \int_{60}^{70} z \cdot \frac{z - 60}{20}\,dz = \frac{1}{20}\left[\frac{z^3}{3} - 30z^2\right]_{60}^{70} = \frac{1}{20}\left(\left(\frac{343000}{3} - 147000\right) - (-36000)\right) = \frac{500}{3} = \mathbf{166.6667} \\
A_2 &= \int_{70}^{100} \frac{1}{2}\,dz = \frac{1}{2}(100 - 70) = \mathbf{15.0000} \\
M_2 &= \int_{70}^{100} \frac{z}{2}\,dz = \left[\frac{z^2}{4}\right]_{70}^{100} = \frac{10000 - 4900}{4} = \mathbf{1275.0000} \\
z^*_{\text{analitik, JDF-03}} &= \frac{166.6667 + 1275.0000}{2.5000 + 15.0000} = \frac{4325/3}{35/2} = \frac{8650}{105} = \frac{1730}{21} = 82.38095\dots \approx \mathbf{82.38\%}
\end{aligned}
$$

### 7.3 Jalur ES-01 — Partisi $[20, 35]$, $[35, 65]$, $[65, 70]$, dan $[70, 100]$

$$
\begin{aligned}
A_1 &= \int_{20}^{35} \frac{z - 20}{30}\,dz = \left[\frac{(z - 20)^2}{60}\right]_{20}^{35} = \frac{15^2}{60} = \frac{15}{4} = \mathbf{3.7500} \\
M_1 &= \int_{20}^{35} z \cdot \frac{z - 20}{30}\,dz = \frac{1}{30}\left[\frac{z^3}{3} - 10z^2\right]_{20}^{35} = \frac{1}{30}\left(\left(\frac{42875}{3} - 12250\right) - \left(\frac{8000}{3} - 4000\right)\right) = \frac{225}{2} = \mathbf{112.5000} \\
A_2 &= \int_{35}^{65} \frac{1}{2}\,dz = \frac{1}{2}(65 - 35) = \mathbf{15.0000} \\
M_2 &= \int_{35}^{65} \frac{z}{2}\,dz = \left[\frac{z^2}{4}\right]_{35}^{65} = \frac{4225 - 1225}{4} = \mathbf{750.0000} \\
A_3 &= \int_{65}^{70} \frac{80 - z}{30}\,dz = \left[-\frac{(80 - z)^2}{60}\right]_{65}^{70} = \frac{15^2 - 10^2}{60} = \frac{125}{60} = \frac{25}{12} = \mathbf{2.0833} \\
M_3 &= \int_{65}^{70} z \cdot \frac{80 - z}{30}\,dz = \frac{1}{30}\left[40z^2 - \frac{z^3}{3}\right]_{65}^{70} = \frac{1}{30}\left(\left(196000 - \frac{343000}{3}\right) - \left(169000 - \frac{274625}{3}\right)\right) = \frac{2525}{18} = \mathbf{140.2778} \\
A_4 &= \int_{70}^{100} \frac{1}{3}\,dz = \frac{1}{3}(100 - 70) = \mathbf{10.0000} \\
M_4 &= \int_{70}^{100} \frac{z}{3}\,dz = \left[\frac{z^2}{6}\right]_{70}^{100} = \frac{10000 - 4900}{6} = \mathbf{850.0000} \\
z^*_{\text{analitik, ES-01}} &= \frac{112.5000 + 750.0000 + 140.2778 + 850.0000}{3.7500 + 15.0000 + 2.0833 + 10.0000} = \frac{16675/9}{185/6} = \frac{6670}{111} = 60.09009\dots \approx \mathbf{60.09\%}
\end{aligned}
$$

### 7.4 Verifikasi Integrasi Numerik Mesin SI-PINAT (`fuzzy.py`, Aturan Trapesium $\Delta z = 0.1$)

Implementasi di [fuzzy.py](../backend/app/domain/fuzzy.py#L204-L231) mendiskretkan $z_j = 0.0, 0.1, 0.2, \dots, 100.0$ ($1.001$ titik, $\Delta z = 0.1$) dan menerapkan aturan trapesium:

$$ A_{\text{trap}} = \sum_{j=0}^{999} \Delta z \cdot \frac{\mu(z_j) + \mu(z_{j+1})}{2}, \qquad M_{\text{trap}} = \sum_{j=0}^{999} \Delta z \cdot \frac{z_j \mu(z_j) + z_{j+1} \mu(z_{j+1})}{2}, \qquad z^*_{\text{trap}} = \frac{M_{\text{trap}}}{A_{\text{trap}}} $$

$$
\begin{aligned}
\text{SC-02}:\quad z^*_{\text{trap}} &= \frac{2533.3350}{30.0000} = 84.44450 \approx \mathbf{84.44\%} \quad (|\Delta M| = 0.0017) \\
\text{JDF-03}:\quad z^*_{\text{trap}} &= \frac{1441.6675}{17.5000} = 82.38100 \approx \mathbf{82.38\%} \quad (|\Delta M| = 0.0008) \\
\text{ES-01}:\quad z^*_{\text{trap}} &= \frac{1852.7783}{30.8333} = 60.09011 \approx \mathbf{60.09\%} \quad (|\Delta M| = 0.0006) \\
\end{aligned}
$$

![Gambar 5. Langkah 7: Grafik Partisi Geometri Luas & Kurva Momen Centroid](./simulasi-artboards/05_Langkah_7_Defuzzifikasi_Centroid_dan_Momen.png)

---

## Tahap 8 — Perangkingan Deterministik, `gapToTop`, dan Pembuktian *Tie-Breaker*

### 8.1 Tuple Urut Peringkat Akhir

Fungsi `compute_full_recommendations` di [fuzzy.py](../backend/app/domain/fuzzy.py#L395-L440) mengurutkan ketiga jalur berdasarkan tuple kunci:

$$ \text{key}(p) = \big(-z^*_{5\text{dp}}(p),\; -Y_{4\text{dp}}(p),\; -X_{4\text{dp}}(p),\; \text{kode}(p)\big) $$

$$
\begin{aligned}
\text{Peringkat \#1: SC-02} \;&\to\; \text{key} = (-84.44450,\; -90.00,\; -89.9241,\; \text{SC-02}) \;\Rightarrow\; \mathbf{84.44\%} \\
\text{Peringkat \#2: JDF-03} \;&\to\; \text{key} = (-82.38100,\; -70.00,\; -86.8551,\; \text{JDF-03}) \;\Rightarrow\; \mathbf{82.38\%} \\
\text{Peringkat \#3: ES-01} \;&\to\; \text{key} = (-60.09011,\; -30.00,\; -85.6486,\; \text{ES-01}) \;\Rightarrow\; \mathbf{60.09\%} \\
\end{aligned}
$$

### 8.2 Evaluasi Selisih Preferensi Minat Awal (`gapToTop`)

$$ \text{gapToTop}(p) = \text{ROUND}\big(z^*_{\text{5dp}}(\#1) - z^*_{\text{5dp}}(p),\; 2\big) $$

$$
\begin{aligned}
\text{Minat = SC-02}:\quad \text{gap} &= 84.44450 - 84.44450 = \mathbf{0.00} \;\Rightarrow\; \texttt{SANGAT_SESUAI} \\
\text{Minat = JDF-03}:\quad \text{gap} &= 84.44450 - 82.38100 = \mathbf{2.06} \;\Rightarrow\; \texttt{EVALUASI_MINAT} \\
\text{Minat = ES-01}:\quad \text{gap} &= 84.44450 - 60.09011 = \mathbf{24.35} \;\Rightarrow\; \texttt{EVALUASI_MINAT} \\
\end{aligned}
$$

### 8.3 Pembuktian *Tie-Breaker* pada Skenario Tes Setara ($Y = 70 / 70 / 70$)

Apabila ketiga jalur mendapat skor tes setara $Y_p = 70.00$ ($7/10$ benar), karena $X_p \ge 80$ untuk semua jalur ($\mu_T(X_p) = 1.0000$), maka ketiganya mengaktifkan $R8 \; (0.3333)$ dan $R9 \; (0.5000)$ sehingga:

$$ z^*_{\text{SC-02}} = z^*_{\text{JDF-03}} = z^*_{\text{ES-01}} = \frac{1441.6675}{17.5000} = 82.38100 \approx 82.38\% $$

Karena elemen ke-1 ($z^*_{5\text{dp}}$) dan elemen ke-2 ($Y_{4\text{dp}} = 70.0000$) identik, sistem memutus seri secara deterministik lewat **elemen ke-3 ($X_{4\text{dp}}$)**:

$$ 89.9241 \; (\text{SC-02}) \;>\; 86.8551 \; (\text{JDF-03}) \;>\; 85.6486 \; (\text{ES-01}) \;\Rightarrow\; \text{\#1 SC-02, \#2 JDF-03, \#3 ES-01} \; (\texttt{hasTie = false}) $$

![Gambar 6. Langkah 8: Grafik Perbandingan Akhir, Evaluasi Minat, & Skenario Tie-Breaker](./simulasi-artboards/06_Langkah_8_Peringkat_Akhir_dan_TieBreaker.png)
