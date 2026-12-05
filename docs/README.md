# Dokumentasi Tugas Besar IS Capstone — Kelompok 18

**Judul proyek:** Perancangan dan Pengembangan Dashboard Pengukuran Capaian Pembelajaran Lulusan Berbasis Outcome-Based Education sebagai Pendukung Evaluasi Mutu Program Studi Mengacu Instrumen LAM INFOKOM

**Aplikasi:** `dash-capstone` (Next.js + FastAPI + PostgreSQL)
**Metode pengembangan:** Rapid Application Development (RAD)
**Mitra:** Program Studi Sistem Informasi, Institut Teknologi Kalimantan
**Dosen pembimbing:** Aidil Saputra Kirsan, S.ST., M.Tr.Kom.

| No. | Nama | NIM |
|-----|------|-----|
| 1 | Alfian Fadillah Putra | 10231009 |
| 2 | Dyno Fadillah Ramadhani | 10231033 |
| 3 | Muhammad Khoiruddin Marzuq | 10231065 |

## Isi folder

| Berkas | Isi |
|--------|-----|
| [`PRD.md`](PRD.md) | Product Requirements Document: masalah, tujuan, pengguna, ruang lingkup fitur, prioritas, metrik keberhasilan, rencana iterasi RAD |
| [`SRS.md`](SRS.md) | Software Requirements Specification: kebutuhan fungsional, kebutuhan non-fungsional (ISO/IEC 25010:2023), model data (ERD dan Class Diagram), antarmuka API, dan matriks keterlacakan |
| [`images/erd.png`](images/erd.png) | ERD notasi Chen (hasil render dari `diagrams/erd.drawio`) |
| [`images/class-diagram.png`](images/class-diagram.png) | Class Diagram UML (hasil render dari `diagrams/class-diagram.drawio`) |
| `diagrams/*.drawio` | Sumber diagram yang dapat diedit di [app.diagrams.net](https://app.diagrams.net) |

## Hubungan PRD dan SRS

- **PRD** menjawab *apa* yang dibangun dan *mengapa*: masalah program studi, siapa penggunanya, fitur apa yang masuk ruang lingkup, dan bagaimana keberhasilan diukur.
- **SRS** menjawab *apa yang harus dilakukan sistem* secara terperinci dan dapat diuji:
  - **Kebutuhan fungsional** menentukan fitur dan proses bisnis yang wajib dijalankan sistem, misalnya impor nilai Excel, perhitungan capaian CPL, dan pengelolaan akun.
  - **Kebutuhan non-fungsional** menentukan kualitas dan batasan sistem saat berjalan, misalnya waktu respons, keamanan akun, dan keandalan proses impor.

Kedua dokumen bersumber dari laporan tugas besar (Bab 1 sampai Bab 4, terutama Tabel 3.1 User Story) dan diselaraskan dengan kode aplikasi per **5 Desember 2026**.

## Memperbarui diagram

1. Buka berkas `.drawio` di draw.io, lalu edit.
2. Ekspor ulang: **File → Export as → PNG** (zoom 200%, latar putih), simpan menimpa berkas di `images/`.
3. Jika struktur tabel berubah, perbarui juga bagian 5 di `SRS.md`.
