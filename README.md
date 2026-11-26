# SI-PINAT v2 — Sistem Rekomendasi Jalur Peminatan Teknik Komputer UNM

Aplikasi web pendukung keputusan jalur peminatan mahasiswa Program Studi **Teknik Komputer (TEKOM) FT-UNM** menggunakan metode **Fuzzy Logic Mamdani (Centroid)**.

## Arsitektur Layanan

- **Frontend** (`frontend/`): Next.js 16 (App Router) + React 19 + TypeScript pada port `3000`. Seluruh panggilan API browser diarahkan *same-origin* melalui route proxy `/api/[...path]` menuju backend.
- **Backend** (`backend/`): FastAPI + SQLAlchemy 2.0 + Alembic + Uvicorn pada port `8000`. Menangani autentikasi sesi (`Argon2`), parsing transkrip (`.xlsx`, `.csv`, `.pdf`), mesin inferensi Fuzzy Mamdani, tes kompetensi, dan pembuatan surat rekomendasi PDF (`ReportLab`).
- **Database**: MySQL 8.4 (`db_sipinat_v2`) pada port host `3307` (internal container `3306`).

## Struktur Folder Utama

```text
SI-PINAT-v2/
├── backend/            # Layanan API FastAPI, domain logic, migrasi Alembic, & pytest
├── frontend/           # Aplikasi web Next.js 16 & proxy API
├── samples/            # Berkas sampel uji (mis. transkrip-uji.xlsx)
├── docker-compose.yml  # Orkestrasi MySQL, Backend, & Frontend
├── .env.example        # Contoh konfigurasi environment untuk Docker Compose
└── .gitignore
```

## Menjalankan dengan Docker Compose

1. Salin berkas contoh environment di root proyek dan sesuaikan bila perlu:
   ```bash
   copy .env.example .env
   ```
2. Bangun dan jalankan seluruh layanan:
   ```bash
   docker compose up --build
   ```
3. Akses aplikasi melalui browser di `http://localhost:3000`.

## Menjalankan Lokal untuk Pengembangan

### 1. Backend (`backend/`)

1. Masuk ke folder `backend/`, buat virtual environment, lalu pasang dependensi:
   ```bash
   cd backend
   python -m venv .venv
   pip install -r requirements.txt -r requirements-dev.txt
   ```
2. Salin `.env.example` menjadi `.env` dan pastikan koneksi MySQL sesuai:
   ```bash
   copy .env.example .env
   ```
3. Jalankan migrasi database, isi data awal mahasiswa, lalu jalankan server:
   ```bash
   alembic upgrade head
   python -m app.cli.seed
   uvicorn app.main:app --reload --port 8000
   ```
4. Jalankan unit & workflow test backend:
   ```bash
   pytest
   ```

### 2. Frontend (`frontend/`)

1. Masuk ke folder `frontend/`, pasang dependensi, dan salin `.env.example` menjadi `.env`:
   ```bash
   cd frontend
   npm install
   copy .env.example .env
   ```
2. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
3. Verifikasi tipe dan build produksi:
   ```bash
   npm run typecheck
   npm run build
   ```

## Berkas Sampel Uji

Berkas sampel transkrip Excel untuk pengujian impor nilai tersedia di `samples/transkrip-uji.xlsx`.
