# Software Requirements Specification (SRS)

## Spesifikasi Kebutuhan Perangkat Lunak — Dashboard Pengukuran Capaian Pembelajaran Lulusan (`dash-capstone`)

| Atribut | Nilai |
|---------|-------|
| Versi dokumen | 1.0 |
| Tanggal | 5 Desember 2026 |
| Mata kuliah | IS Capstone |
| Tim | Kelompok 18 — Alfian Fadillah Putra (10231009), Dyno Fadillah Ramadhani (10231033), Muhammad Khoiruddin Marzuq (10231065) |
| Metode | Rapid Application Development (RAD) |
| Acuan kualitas | ISO/IEC 25010:2023 |
| Dokumen pendamping | [`PRD.md`](PRD.md) |

---

## Daftar isi

1. [Pendahuluan](#1-pendahuluan)
2. [Deskripsi umum](#2-deskripsi-umum)
3. [Kebutuhan fungsional](#3-kebutuhan-fungsional)
4. [Kebutuhan non-fungsional](#4-kebutuhan-non-fungsional)
5. [Model data dan desain](#5-model-data-dan-desain)
6. [Antarmuka eksternal](#6-antarmuka-eksternal)
7. [Matriks keterlacakan](#7-matriks-keterlacakan)
8. [Catatan implementasi](#8-catatan-implementasi)

---

## 1. Pendahuluan

### 1.1 Tujuan dokumen

Dokumen ini menetapkan kebutuhan perangkat lunak `dash-capstone` secara terperinci dan dapat diuji. Dokumen menjadi acuan bersama tim, dosen pembimbing, dan mitra program studi untuk tahap *User Design*, *Construction*, dan pengujian *Cutover* dalam metode RAD.

Kebutuhan dibagi menjadi dua jenis:

- **Kebutuhan fungsional** (bagian 3) menentukan **apa yang harus dilakukan sistem**: fitur dan proses bisnis, misalnya impor nilai Excel, perhitungan capaian CPL, dan pengelolaan akun.
- **Kebutuhan non-fungsional** (bagian 4) menentukan **bagaimana kualitas dan batasan sistem saat berjalan**: performa, keamanan, keandalan, dan karakteristik kualitas lain menurut ISO/IEC 25010:2023.

### 1.2 Ruang lingkup produk

`dash-capstone` adalah aplikasi web yang:

1. Menerima unggahan berkas Excel nilai mahasiswa hasil ekspor SIM Kurikulum.
2. Menyimpan nilai per komponen penilaian dan menautkannya ke struktur sub-CPMK, CPMK, dan CPL yang ditetapkan program studi.
3. Menghitung capaian bertingkat **komponen → sub-CPMK → CPMK → CPL** per mahasiswa, lalu per kelompok (mata kuliah, angkatan, program studi).
4. Menyajikan capaian dalam tabel dan grafik, membandingkannya dengan ambang batas, serta mendukung pencatatan tindak lanjut perbaikan.
5. Mengekspor bukti pengukuran CPL untuk kebutuhan evaluasi mutu dan akreditasi LAM INFOKOM.

Batasan ruang lingkup mengikuti PRD bagian 4.

### 1.3 Definisi dan singkatan

| Istilah | Arti |
|---------|------|
| **OBE** | Outcome-Based Education, pendekatan pendidikan berbasis capaian |
| **CPL** | Capaian Pembelajaran Lulusan (tingkat program studi) |
| **CPMK** | Capaian Pembelajaran Mata Kuliah |
| **Sub-CPMK** | Rincian CPMK yang diukur langsung oleh komponen penilaian |
| **Komponen penilaian** | Butir penilaian dalam satu mata kuliah (tugas, kuis, UTS, UAS, proyek) yang punya bobot dan nilai |
| **SIM Kurikulum** | Sistem informasi manajemen kurikulum Prodi SI ITK, sumber berkas Excel nilai |
| **Batch impor** | Satu kali unggah berkas untuk kombinasi mata kuliah, semester, dan kelas |
| **Ambang batas** | Pasangan `skor_min` (0–100) dan `proporsi_min` (0–1) untuk menilai ketercapaian CPL |
| **Tindak lanjut** | Catatan rencana perbaikan pembelajaran untuk CPL yang capaiannya rendah |
| **PPEPP** | Penetapan, Pelaksanaan, Evaluasi, Pengendalian, Peningkatan (siklus SPMI) |
| **LAM INFOKOM** | Lembaga Akreditasi Mandiri Informatika dan Komputer |
| **LED / LKPS** | Laporan Evaluasi Diri / Laporan Kinerja Program Studi |
| **SUS** | System Usability Scale |
| **JWT** | JSON Web Token, token autentikasi |

### 1.4 Referensi

1. Laporan Tugas Besar IS Capstone Kelompok 18 (Bab 1–4, Tabel 3.1 User Story, tabel pengujian Black-Box).
2. ISO/IEC 25010:2023 *Systems and software engineering — SQuaRE — Product quality model*.
3. Brooke, J. (1996). *SUS: A quick and dirty usability scale*.
4. Instrumen Akreditasi LAM INFOKOM 2.0 (2025).
5. Kontrak formula agregasi `cpl-aggregate-v2` (`.docs/prd/references/cpl-aggregation-formula-v2.md` di repositori).

### 1.5 Posisi SRS dalam metode RAD

| Tahap RAD | Bagian SRS yang dihasilkan / dipakai |
|-----------|--------------------------------------|
| Requirement Planning (Business Modelling) | Bagian 1–2, daftar kebutuhan fungsional dari user story |
| User Design (Data Modelling, Process Modelling) | Bagian 3 (proses), bagian 5 (ERD dan Class Diagram), bagian 6 (API) |
| Construction (Application Generation) | Seluruh kebutuhan menjadi acuan implementasi per iterasi |
| Cutover (Testing and Turnover) | Bagian 3 dan 4 diuji melalui Black-Box Testing dan SUS; bagian 7 memetakan uji ke kebutuhan |

---

## 2. Deskripsi umum

### 2.1 Perspektif produk

Sistem berdiri sendiri dan **terpisah** dari SIM Kurikulum. Pertukaran data dilakukan lewat berkas Excel yang diunggah manual, bukan sinkronisasi langsung.

```
SIM Kurikulum ──(ekspor .xlsx)──▶ Admin ──(unggah)──▶ dash-capstone
                                                        │
             Next.js (antarmuka) ◀──REST /api/v1──▶ FastAPI (routes → services → controllers → models)
                                                        │
                                                   PostgreSQL 16
```

### 2.2 Fungsi utama

| Modul | Fungsi |
|-------|--------|
| M1 Autentikasi dan akses | Login, logout, pengenalan peran, pembatasan akses |
| M2 Manajemen pengguna | Tambah, cari, ubah, nonaktifkan akun |
| M3 Impor nilai | Unggah, pratinjau validasi, simpan batch, riwayat, hapus batch |
| M4 Pemetaan kurikulum | Struktur CPL–CPMK–sub-CPMK, tautan komponen, status pemetaan, peta pemenuhan CPL |
| M5 Dasbor capaian | Ringkasan CPL, rincian CPMK/sub-CPMK, filter, portofolio mahasiswa, grafik |
| M6 Evaluasi mutu | Capaian program studi, tren, ambang batas, tindak lanjut, ekspor |

### 2.3 Karakteristik pengguna

| Aktor | Peran sistem | Hak akses |
|-------|--------------|-----------|
| Admin | `admin` | Seluruh fitur baca dan tulis: pengguna, impor, pemetaan, ambang batas, tindak lanjut |
| Dosen | `dosen` | Baca saja: dasbor, capaian, mahasiswa, tindak lanjut, ekspor |

### 2.4 Batasan

- Sumber nilai hanya berkas Excel ekspor SIM Kurikulum dengan sheet `Nilai Mahasiswa`.
- Sistem tidak menyusun atau mengubah kurikulum resmi.
- Satu program studi (Sistem Informasi ITK).
- Teknologi: Next.js (App Router) dan shadcn/ui di antarmuka; FastAPI, SQLAlchemy, dan Alembic di backend; PostgreSQL 16; dikemas dengan Docker Compose.
- Konfigurasi rahasia (`SECRET_KEY`, `DATABASE_URL`, `CORS_ORIGINS`) diberikan melalui variabel lingkungan.

### 2.5 Asumsi dan ketergantungan

- Program studi menyediakan pemetaan CPL–CPMK–sub-CPMK beserta kode sub-CPMK yang sama dengan kode komponen di SIM Kurikulum.
- Pengguna memakai peramban modern pada komputer desktop/laptop.
- Server internal program studi mampu menjalankan container Docker.

---

## 3. Kebutuhan fungsional

Format: setiap kebutuhan (**FR**) diturunkan dari user story (**US**) pada Tabel 3.1 laporan. Prioritas memakai MoSCoW.

### 3.1 M1 — Autentikasi dan hak akses

| ID | Kebutuhan | Sumber | Prioritas |
|----|-----------|--------|-----------|
| FR-01 | Sistem menyediakan halaman masuk dengan email dan kata sandi. Kredensial valid menghasilkan sesi dan mengarahkan pengguna ke halaman awal. | US-01 | Must |
| FR-02 | Sistem menolak kredensial tidak valid dengan pesan umum tanpa menyebutkan apakah email atau kata sandi yang salah. | US-01 | Must |
| FR-03 | Pengguna yang belum masuk diarahkan ke halaman masuk saat membuka halaman internal melalui URL langsung. | US-01 | Must |
| FR-04 | Saat keluar, token sesi dihapus dari peramban dan sesi berakhir. | US-01 | Must |
| FR-05 | Sistem mengenali peran pengguna setelah masuk dan menampilkan menu sesuai peran. Menu khusus Admin (Impor, Pengguna) tidak tampil untuk Dosen. | US-02 | Must |
| FR-06 | Setiap tindakan yang mengubah data (impor, hapus impor, ambang batas, pemetaan, tindak lanjut, pengguna) diperiksa di server dan ditolak (HTTP 403) bila pengguna bukan Admin. | US-02 | Must |

### 3.2 M2 — Manajemen pengguna

| ID | Kebutuhan | Sumber | Prioritas |
|----|-----------|--------|-----------|
| FR-07 | Admin dapat membuat akun dengan nama lengkap, email (identitas login), kata sandi awal, dan peran (`admin` atau `dosen`). | US-03 | Must |
| FR-08 | Sistem memvalidasi kolom wajib, format email, panjang kata sandi minimal 8 karakter, dan menolak email yang sudah dipakai akun lain (tidak membedakan huruf besar/kecil). | US-03 | Must |
| FR-09 | Sistem menampilkan pesan berhasil atau alasan kegagalan setelah penyimpanan akun. | US-03 | Must |
| FR-10 | Admin dapat melihat daftar akun beserta peran, status, dan tanggal dibuat, serta mencari berdasarkan nama atau email dan memfilter berdasarkan peran dan status. | US-04 | Should |
| FR-11 | Admin dapat memperbarui nama, email, peran, dan kata sandi akun. Perubahan peran berlaku pada pemuatan halaman berikutnya. | US-04 | Should |
| FR-12 | Admin dapat menonaktifkan dan mengaktifkan kembali akun setelah konfirmasi. Akun tidak pernah dihapus permanen sehingga riwayat datanya tetap utuh. | US-05 | Should |
| FR-13 | Akun nonaktif tidak dapat masuk, dan sesi yang masih berjalan langsung ditolak. | US-05 | Should |
| FR-14 | Admin tidak dapat menonaktifkan atau menurunkan peran akunnya sendiri, dan sistem selalu mempertahankan minimal satu Admin aktif. | US-04, US-05 | Should |

### 3.3 M3 — Impor nilai SIM Kurikulum

| ID | Kebutuhan | Sumber | Prioritas |
|----|-----------|--------|-----------|
| FR-15 | Admin dapat mengunggah berkas `.xlsx` beserta semester, angkatan, dan (opsional) kode mata kuliah, kelas, dan bobot komponen. | US-06 | Should |
| FR-16 | Halaman impor menampilkan petunjuk struktur berkas: sheet `Nilai Mahasiswa`, baris 1–3 sebagai header (RPS, label, kode mesin), data mulai baris 4. | US-07 | Must |
| FR-17 | Sebelum menyimpan, sistem menyediakan **pratinjau** yang memeriksa sheet, kolom wajib (NIM, nama, komponen), tipe nilai, kode komponen, bobot, dan angkatan (2015–2035). | US-08 | Must |
| FR-18 | Kesalahan ditampilkan beserta baris, kolom, dan pesannya. Berkas dengan kesalahan yang menghalangi pemrosesan tidak disimpan ke data utama. | US-08 | Must |
| FR-19 | Bobot komponen bersifat relatif. Total bobot selain 100 menjadi **peringatan**, bukan kesalahan. Komponen tanpa bobot menjadi kesalahan impor. | US-08 | Must |
| FR-20 | Setelah impor, sistem menampilkan ringkasan: status, jumlah mahasiswa, jumlah komponen, dan status tautan komponen ke sub-CPMK. | US-09 | Must |
| FR-21 | Impor ulang untuk kombinasi **mata kuliah + semester + kelas** yang sama **menggantikan** batch sebelumnya (nilai lama dihapus, nilai baru disimpan) sehingga capaian tidak terhitung ganda. Basis data hanya mengizinkan satu batch sukses per kombinasi tersebut. | US-10 | Must |
| FR-22 | Sistem menampilkan riwayat impor (waktu, nama berkas, mata kuliah, semester, kelas, status, jumlah data) dan rincian kesalahan per batch. Admin dapat menghapus batch. | US-24 | Should |

### 3.4 M4 — Pemetaan kurikulum

| ID | Kebutuhan | Sumber | Prioritas |
|----|-----------|--------|-----------|
| FR-23 | Sistem menyimpan struktur CPL, CPMK, sub-CPMK, relasi CPMK–CPL (dengan bobot opsional), dan relasi mata kuliah–CPMK yang dimuat dari data pemetaan program studi. | US-11 | Should |
| FR-24 | Komponen penilaian ditautkan ke sub-CPMK melalui kode SIM Kurikulum. Komponen yang belum tertaut ditampilkan sebagai peringatan. | US-11 | Should |
| FR-25 | Setiap mata kuliah memiliki status pemetaan `ESTIMASI` atau `RESMI`. Hanya Admin yang dapat mengubahnya, dan status `RESMI` ditolak bila pemetaan belum lengkap. | US-11 | Should |
| FR-26 | Sistem menampilkan dan mengekspor **Peta Pemenuhan CPL** (CPL × CPMK × semester 1–8 berisi kode mata kuliah) sebagai bahan isian Tabel 2.B.3 LKPS 2.0. | US-11, US-21 | Should |

### 3.5 M5 — Dasbor capaian

| ID | Kebutuhan | Sumber | Prioritas |
|----|-----------|--------|-----------|
| FR-27 | Sistem menghitung capaian per mahasiswa secara bertingkat: rata-rata berbobot komponen → sub-CPMK → CPMK → CPL, lalu dirata-ratakan untuk kelompok. Nilai kosong dikecualikan; bobot CPMK→CPL yang kosong dianggap sama besar. Perhitungan dilakukan saat data dibaca (tanpa cache). | US-12, US-13 | Must |
| FR-28 | Dasbor mata kuliah menampilkan ringkasan capaian CPL beserta label, satuan (%), dan keterangan definisi perhitungan. | US-12 | Must |
| FR-29 | Pengguna dapat menelusuri CPL ke CPMK, sub-CPMK, dan komponen penyumbang. Angka rinci konsisten dengan hasil agregasi. | US-13 | Must |
| FR-30 | Filter tersedia untuk mata kuliah, semester, kelas, dan angkatan. Tabel dan grafik diperbarui mengikuti filter, dan filter dapat diatur ulang. | US-14 | Must |
| FR-31 | Pengguna dapat mencari mahasiswa berdasarkan NIM atau nama, lalu membuka portofolio berisi capaian CPL per mata kuliah dan semester. | US-15 | Should |
| FR-32 | Capaian disajikan dalam tabel dan grafik (batang, tren, distribusi) dengan judul, label sumbu, legenda, dan penanda selain warna. | US-16 | Must |
| FR-33 | Dasbor menampilkan periode semester dan waktu impor data yang sedang ditampilkan, serta keterangan bila belum ada data. | US-17 | Should |

### 3.6 M6 — Evaluasi mutu program studi

| ID | Kebutuhan | Sumber | Prioritas |
|----|-----------|--------|-----------|
| FR-34 | Dasbor program studi menampilkan capaian setiap CPL gabungan seluruh mata kuliah, dapat difilter semester dan angkatan. | US-18 | Must |
| FR-35 | Sistem menampilkan tren capaian CPL antar semester dan antar angkatan hanya untuk periode yang memiliki data. | US-19 | Should |
| FR-36 | Sistem menilai ketercapaian CPL terhadap ambang batas: proporsi mahasiswa dengan skor ≥ `skor_min` dibandingkan dengan `proporsi_min`. Ambang dapat global atau per CPL. Ambang yang belum ditetapkan prodi ditandai *bukan resmi*. | US-20 | Should |
| FR-37 | Admin dapat mengubah ambang batas (skor 0–100, proporsi 0–1). | US-20 | Should |
| FR-38 | Sistem menampilkan mata kuliah/CPMK penyumbang dan analisis sensitivitas ambang untuk CPL yang capaiannya rendah. | US-20 | Should |
| FR-39 | Admin dapat mencatat, mengubah, dan menghapus **tindak lanjut** untuk CPL (mata kuliah, semester, tindakan, PIC, target semester, status `OPEN`/`SELESAI`/`DIBATALKAN`). Semua pengguna dapat melihatnya beserta evaluasi capaian sebelum dan sesudah target semester. | US-21 | Must |
| FR-40 | Dasbor menyatakan dirinya sebagai alat bantu evaluasi, bukan penetapan akreditasi otomatis, dan menampilkan cakupan data yang mendasari angka. | US-21 | Must |
| FR-41 | Pengguna dapat mengekspor capaian CPL sesuai filter ke **CSV** atau **XLSX**, berisi judul, waktu pembuatan, dan keterangan filter. | US-22 | Could |

### 3.7 M7 — Pengalaman pengguna

| ID | Kebutuhan | Sumber | Prioritas |
|----|-----------|--------|-----------|
| FR-42 | Sistem membedakan kondisi *belum ada data*, *filter tanpa hasil*, dan *kegagalan teknis*, dengan pesan Bahasa Indonesia tanpa detail teknis sensitif serta tombol tindakan (coba lagi / atur ulang filter). | US-23 | Must |
| FR-43 | Istilah CPL, CPMK, dan sub-CPMK konsisten di seluruh halaman, dan navigasi utama dikelompokkan dengan label yang jelas. | US-25 | Must |

---

## 4. Kebutuhan non-fungsional

Kebutuhan non-fungsional disusun mengikuti **sembilan karakteristik kualitas produk ISO/IEC 25010:2023**. Revisi 2023 mengganti *Usability* menjadi *Interaction capability*, *Portability* menjadi *Flexibility*, dan menambahkan *Safety*.

Kolom **Verifikasi** menunjukkan cara membuktikan kebutuhan pada tahap *Cutover*. Target kinerja adalah sasaran rancangan yang wajib diukur, bukan hasil yang sudah tercapai.

### 4.1 Kesesuaian fungsional (Functional suitability)

| ID | Kebutuhan | Verifikasi |
|----|-----------|------------|
| NFR-01 | Seluruh kebutuhan fungsional berprioritas **Must** lulus pengujian Black-Box. | Tabel uji Black-Box |
| NFR-02 | Agregasi bersifat **deterministik**: data dan pemetaan yang sama selalu menghasilkan angka yang sama (formula `cpl-aggregate-v2`). | `test_cpl_aggregate.py` dengan data emas |
| NFR-03 | Hasil agregasi sama dengan hitungan manual pada sampel yang disepakati dosen (toleransi pembulatan 0,01). | Spot-check manual |

### 4.2 Efisiensi kinerja (Performance efficiency)

| ID | Kebutuhan | Verifikasi |
|----|-----------|------------|
| NFR-04 | Halaman dasbor menampilkan data dalam **≤ 3 detik** untuk satu mata kuliah dengan ≤ 200 mahasiswa pada server internal prodi. | Pengukuran waktu respons API dan halaman |
| NFR-05 | Pratinjau dan impor satu berkas kelas (≤ 200 baris) selesai dalam **≤ 10 detik**. | Pengukuran pada berkas contoh SIM Kurikulum |
| NFR-06 | Ukuran unggahan berkas dibatasi agar server tidak kehabisan memori. | Uji unggah berkas besar (lihat bagian 8) |

### 4.3 Kompatibilitas (Compatibility)

| ID | Kebutuhan | Verifikasi |
|----|-----------|------------|
| NFR-07 | Antarmuka berjalan di Google Chrome, Microsoft Edge, dan Mozilla Firefox versi terbaru pada layar ≥ 1280 px. | Uji lintas peramban |
| NFR-08 | Berkas ekspor CSV/XLSX dapat dibuka di Microsoft Excel dan Google Sheets tanpa kerusakan format. | Uji buka berkas ekspor |
| NFR-09 | Sistem menerima berkas Excel dari beberapa templat SIM Kurikulum karena kolom dibaca dari berkas, bukan dari templat tetap. | `test_simkur_multi_template.py` |

### 4.4 Kapabilitas interaksi (Interaction capability)

| ID | Kebutuhan | Verifikasi |
|----|-----------|------------|
| NFR-10 | Skor SUS rata-rata dari dosen **≥ 68**. | Kuesioner SUS |
| NFR-11 | Seluruh teks antarmuka berbahasa Indonesia dengan istilah OBE yang konsisten. | Tinjauan antarmuka |
| NFR-12 | Grafik dan status tidak hanya dibedakan dengan warna; setiap kontrol memiliki label dan dapat dioperasikan dengan papan ketik. | Tinjauan aksesibilitas dasar |
| NFR-13 | Kesalahan masukan formulir ditampilkan di dekat kolom yang salah beserta cara memperbaikinya. | Uji formulir impor dan pengguna |

### 4.5 Keandalan (Reliability)

| ID | Kebutuhan | Verifikasi |
|----|-----------|------------|
| NFR-14 | Impor dijalankan dalam **satu transaksi basis data**: bila gagal, data yang sudah valid tidak berubah. | Uji impor berkas rusak |
| NFR-15 | Kegagalan satu komponen dasbor tidak membuat komponen lain menampilkan data keliru; komponen yang gagal menampilkan pesan dan tombol coba lagi. | Uji simulasi API gagal |
| NFR-16 | Data disimpan di PostgreSQL dengan volume persisten sehingga tidak hilang saat container dimulai ulang. | Uji restart `docker compose` |

### 4.6 Keamanan (Security)

| ID | Kebutuhan | Verifikasi |
|----|-----------|------------|
| NFR-17 | Kata sandi disimpan sebagai hash **bcrypt**, tidak pernah dalam bentuk teks biasa, dan tidak pernah dikirim balik oleh API. | Uji respons API dan isi basis data |
| NFR-18 | Autentikasi memakai **JWT Bearer (HS256)** dengan masa berlaku 30 menit (dapat diatur). Token disimpan di `sessionStorage`, bukan `localStorage`. | Uji token kedaluwarsa |
| NFR-19 | Otorisasi diperiksa di server untuk setiap endpoint yang mengubah data (bukan hanya disembunyikan di antarmuka). | `test_user_management.py`, uji 403 |
| NFR-20 | Pesan kesalahan login tidak membocorkan keberadaan akun. | Uji login salah |
| NFR-21 | Rahasia (`SECRET_KEY`, `DATABASE_URL`) dibaca dari variabel lingkungan dan tidak tertulis di kode. | Tinjauan kode |
| NFR-22 | Masukan API divalidasi dengan skema Pydantic; masukan tidak valid ditolak dengan HTTP 422. | Uji masukan tidak valid |

### 4.7 Kemudahan pemeliharaan (Maintainability)

| ID | Kebutuhan | Verifikasi |
|----|-----------|------------|
| NFR-23 | Backend mengikuti lapisan MVC ketat: `routes` (HTTP) → `services` (logika bisnis) → `controllers` (kueri) → `models` (ORM). | Tinjauan struktur kode |
| NFR-24 | Logika berisiko tinggi (impor, agregasi, pengguna) memiliki uji otomatis `pytest` yang lulus sebelum rilis. | `pytest` |
| NFR-25 | Kode antarmuka lolos `typecheck` dan `lint`; perubahan skema basis data dikelola dengan migrasi Alembic. | `npm run typecheck`, `npm run lint`, `alembic upgrade head` |
| NFR-26 | Formula agregasi terdokumentasi dan diberi versi (`FORMULA_VERSION`); perubahan formula wajib memperbarui dokumennya. | Tinjauan dokumen |

### 4.8 Fleksibilitas (Flexibility)

| ID | Kebutuhan | Verifikasi |
|----|-----------|------------|
| NFR-27 | Sistem dikemas dalam container dan dapat dijalankan di server internal prodi dengan `docker compose up -d`. | Uji deployment (lihat bagian 8) |
| NFR-28 | Alamat API, basis data, dan origin CORS dapat diubah melalui konfigurasi tanpa mengubah kode. | Uji konfigurasi lingkungan |
| NFR-29 | Templat SIM Kurikulum baru dapat didukung dengan menambahkan berkas contoh dan entri manifest uji, tanpa mengubah parser. | `backend/tests/fixtures/simkur/manifest.json` |

### 4.9 Keselamatan (Safety)

Dalam konteks dashboard akademik, keselamatan berarti mencegah keputusan mutu yang keliru akibat data yang menyesatkan.

| ID | Kebutuhan | Verifikasi |
|----|-----------|------------|
| NFR-30 | Data yang tidak lengkap atau pemetaan berstatus `ESTIMASI` diberi penanda, sehingga tidak disajikan seolah-olah hasil final. | Tinjauan antarmuka |
| NFR-31 | Sistem tidak menyatakan CPL *memenuhi/tidak memenuhi* target kecuali ambang batas telah ditetapkan; ambang bawaan ditandai *bukan resmi*. | Uji tampilan ambang |
| NFR-32 | Sistem tidak mengklaim mengisi LKPS/LED secara otomatis; ekspor diposisikan sebagai bahan bukti. | Tinjauan teks antarmuka dan ekspor |
| NFR-33 | Tindakan berdampak besar (hapus batch impor, nonaktifkan akun, hapus tindak lanjut) memerlukan konfirmasi. | Uji Black-Box |

---

## 5. Model data dan desain

### 5.1 Entity Relationship Diagram (ERD)

ERD memakai **notasi Chen**: persegi panjang untuk entitas, belah ketupat untuk relasi, oval untuk atribut (atribut kunci bergaris bawah), angka 1/N/M untuk kardinalitas, dan garis ganda untuk partisipasi total.

![ERD dash-capstone](images/erd.png)

*Sumber: [`diagrams/erd.drawio`](diagrams/erd.drawio)*

**Ringkasan entitas dan relasi**

| Entitas | Tabel fisik | Keterangan |
|---------|-------------|------------|
| Pengguna | `users` | Akun Admin/Dosen beserta status aktif |
| CPL | `cpls` | Capaian pembelajaran lulusan |
| CPMK | `cpmks` | Capaian pembelajaran mata kuliah |
| Sub-CPMK | `sub_cpmks` | Rincian CPMK; wajib milik satu CPMK |
| Mata Kuliah | `courses` | Kode, nama, semester ke-, SKS, status pemetaan |
| Komponen Penilaian | `assessment_components` | Komponen per mata kuliah, ditautkan ke sub-CPMK |
| Mahasiswa | `students` | NIM, nama, angkatan |
| Batch Impor | `import_batches` | Satu unggahan berkas per mata kuliah–semester–kelas |
| Ambang Batas | `thresholds` | Ambang global atau per CPL |
| Tindak Lanjut | `followups` | Rencana perbaikan untuk CPL |

| Relasi | Kardinalitas | Implementasi |
|--------|--------------|--------------|
| CPMK *mendukung* CPL (atribut `bobot`) | M:N | Tabel penghubung `cpmk_cpl_links` |
| Mata Kuliah *memiliki* CPMK | M:N | Tabel penghubung `course_cpmk_links` |
| CPMK *terdiri dari* Sub-CPMK | 1:N | `sub_cpmks.cpmk_id` |
| Mata Kuliah *memiliki* Komponen Penilaian | 1:N | `assessment_components.course_id` |
| Sub-CPMK *diukur oleh* Komponen Penilaian | 1:N (opsional) | `assessment_components.sub_cpmk_id` |
| Mata Kuliah *berisi data* Batch Impor | 1:N | `import_batches.course_id` |
| Mahasiswa – Komponen – Batch *dinilai* (atribut `nilai`) | Ternary | Tabel `assessment_scores` |
| Pengguna *mengimpor* Batch / *mengatur* Ambang / *membuat* Tindak Lanjut | 1:N | `created_by`, `updated_by` |
| CPL *memiliki* Ambang Batas / *ditindaklanjuti* Tindak Lanjut | 1:N | `thresholds.cpl_id`, `followups.cpl_id` |

### 5.2 Class Diagram

Class Diagram UML menggambarkan kelas aktor (User, Admin, Dosen) dan kelas data beserta atribut (`-` private), operasi (`+` public), dan multiplisitas asosiasi.

![Class Diagram dash-capstone](images/class-diagram.png)

*Sumber: [`diagrams/class-diagram.drawio`](diagrams/class-diagram.drawio)*

| Kelas | Tanggung jawab utama |
|-------|----------------------|
| User | Identitas login, peran, status aktif; verifikasi login |
| Admin | Mengelola pengguna, impor, ambang batas, tindak lanjut, status pemetaan |
| Dosen | Melihat dasbor, capaian CPL, mahasiswa, tindak lanjut; ekspor |
| BatchImpor | Pratinjau, impor, riwayat, dan hapus batch |
| CPL, CPMK, SubCPMK | Struktur capaian pembelajaran dan perhitungan capaian |
| MataKuliah, KomponenPenilaian | Data mata kuliah, pemetaan, dan bobot komponen |
| NilaiMahasiswa, Mahasiswa | Nilai per komponen dan portofolio capaian mahasiswa |
| AmbangBatas, TindakLanjut | Evaluasi ketercapaian dan tindak lanjut perbaikan (PPEPP) |

### 5.3 Arsitektur aplikasi

| Lapisan | Teknologi | Lokasi kode |
|---------|-----------|-------------|
| Antarmuka | Next.js App Router, shadcn/ui, Recharts | `app/`, `components/`, `hooks/`, `lib/` |
| API | FastAPI, Pydantic, `/api/v1` | `backend/app/routes/` |
| Logika bisnis | Layanan Python | `backend/app/services/` |
| Akses data | Controller SQLAlchemy | `backend/app/controllers/` |
| Model data | SQLAlchemy ORM, migrasi Alembic | `backend/app/models/`, `backend/migrations/` |
| Basis data | PostgreSQL 16 (Docker) | `docker-compose.yml` |

---

## 6. Antarmuka eksternal

### 6.1 Antarmuka pengguna

| Halaman | Rute | Peran |
|---------|------|-------|
| Masuk | `/login` | Semua |
| Dasbor (program studi, mata kuliah, peta CPL) | `/` | Semua |
| Detail CPL | `/cpl/[code]` | Semua |
| Kelas | `/kelas` | Semua |
| Daftar dan portofolio mahasiswa | `/students`, `/students/[nim]` | Semua |
| Impor nilai | `/import` | Admin |
| Ekspor | `/export` | Semua |
| Pengguna | `/users` | Admin |

### 6.2 Antarmuka perangkat lunak (REST API `/api/v1`)

Semua endpoint selain login memerlukan header `Authorization: Bearer <token>`. Tanda **A** berarti khusus Admin.

| Metode | Endpoint | Fungsi | FR |
|--------|----------|--------|----|
| POST | `/auth/login` | Masuk, mengembalikan JWT | FR-01, FR-02 |
| GET | `/users/me` | Profil dan peran pengguna aktif | FR-05 |
| GET / POST | `/users` **A** | Daftar (cari, filter) / buat akun | FR-07–FR-10 |
| GET / PATCH | `/users/{id}` **A** | Detail / ubah atau nonaktifkan akun | FR-11–FR-14 |
| POST | `/imports/simkur/preview` **A** | Pratinjau validasi berkas | FR-17–FR-19 |
| POST | `/imports/simkur` **A** | Simpan impor | FR-15, FR-20, FR-21 |
| GET | `/imports`, `/imports/{id}`, `/imports/{id}/errors`, `/imports/{id}/mapping-status` | Riwayat, rincian, kesalahan, status tautan | FR-20, FR-22, FR-24 |
| DELETE | `/imports/{id}` **A** | Hapus batch | FR-22 |
| GET | `/curriculum/cpl-map`, `/curriculum/cpl-map/export` | Peta pemenuhan CPL | FR-26 |
| PATCH | `/curriculum/courses/{code}` **A** | Ubah metadata dan status pemetaan mata kuliah | FR-25 |
| GET | `/filters` | Opsi filter (mata kuliah, semester, angkatan) | FR-30 |
| GET / PUT | `/thresholds` (PUT **A**) | Lihat / ubah ambang batas | FR-36, FR-37 |
| GET | `/aggregates/cpl`, `/aggregates/metrics`, `/aggregates/metrics/trend` | Ringkasan dan tren CPL per mata kuliah | FR-27, FR-28, FR-35 |
| GET | `/aggregates/cpl/{code}/contributors`, `/distribution`, `/sensitivity` | Penyumbang, distribusi, sensitivitas | FR-29, FR-38 |
| GET | `/aggregates/program`, `/aggregates/program/trend` | Capaian dan tren program studi | FR-34, FR-35 |
| GET | `/students`, `/aggregates/students/{nim}`, `/aggregates/students/{nim}/portfolio` | Pencarian dan portofolio mahasiswa | FR-31 |
| GET | `/aggregates/class-sheet` | Lembar kelas | FR-32 |
| GET / POST / PATCH / DELETE | `/followups` (tulis **A**), `/followups/{id}/evaluation` | Tindak lanjut dan evaluasinya | FR-39 |
| POST | `/exports` | Ekspor CSV/XLSX | FR-41 |

### 6.3 Antarmuka data (berkas Excel SIM Kurikulum)

| Bagian | Isi |
|--------|-----|
| Sheet | `Nilai Mahasiswa` |
| Baris 1 | Header RPS (kode sub-CPMK, persentase) |
| Baris 2 | Label komponen beserta bobot (pemisah titik atau koma) |
| Baris 3 | Kunci mesin (kode komponen numerik) |
| Baris 4 dst. | Data mahasiswa: NIM, nama, nilai per komponen |

---

## 7. Matriks keterlacakan

| User Story | Kebutuhan fungsional | Kebutuhan non-fungsional terkait | Pengujian |
|------------|----------------------|----------------------------------|-----------|
| US-01 | FR-01–FR-04 | NFR-17, NFR-18, NFR-20 | UC-01, UC-02; `test_auth.py` |
| US-02 | FR-05, FR-06 | NFR-19 | UC-03, UC-04; `test_user_management.py` |
| US-03 | FR-07–FR-09 | NFR-13, NFR-22 | UC-05; `test_user_management.py` |
| US-04 | FR-10, FR-11, FR-14 | NFR-33 | UC-06; `test_user_management.py` |
| US-05 | FR-12–FR-14 | NFR-33 | UC-08; `test_user_management.py` |
| US-06, US-07 | FR-15, FR-16 | NFR-05, NFR-06, NFR-09 | UC-09, UC-10; `test_simkur_import.py` |
| US-08 | FR-17–FR-19 | NFR-13, NFR-14 | UC-11; `test_simkur_import.py` |
| US-09, US-24 | FR-20, FR-22 | NFR-14 | UC-13–UC-15 |
| US-10 | FR-21 | NFR-14 | UC-12 |
| US-11 | FR-23–FR-26 | NFR-30 | UC-16, UC-18; `test_curriculum_mapping.py` |
| US-12, US-13 | FR-27–FR-29 | NFR-02, NFR-03, NFR-04 | UC-19, UC-20; `test_cpl_aggregate.py` |
| US-14 | FR-30 | NFR-04 | UC-21 |
| US-15 | FR-31 | NFR-04 | UC-22, UC-23 |
| US-16, US-25 | FR-32, FR-43 | NFR-10–NFR-12 | UC-24; SUS |
| US-17 | FR-33 | NFR-30 | UC-25 |
| US-18 | FR-34 | NFR-04 | UC-26 |
| US-19 | FR-35 | NFR-02 | UC-27 |
| US-20 | FR-36–FR-38 | NFR-31 | UC-28 |
| US-21 | FR-26, FR-39, FR-40 | NFR-30–NFR-32 | UC-29 |
| US-22 | FR-41 | NFR-08 | UC-30 |
| US-23 | FR-42 | NFR-15 | UC-03, UC-04 |

---

## 8. Catatan implementasi

Status per 5 Desember 2026, berdasarkan pemeriksaan kode. Butir berikut perlu diselaraskan sebelum laporan akhir.

| No. | Butir | Status | Tindak lanjut |
|-----|-------|--------|---------------|
| 1 | US-12 kriteria 5: Dosen hanya melihat data mata kuliah yang diampunya | **Belum** — semua akun non-Admin melihat seluruh data | Butuh relasi dosen–mata kuliah; dapat dinyatakan sebagai batasan |
| 2 | US-02, US-03: daftar peran | Aplikasi memakai peran `admin` dan `dosen` | Sesuaikan daftar aktor dan peran pada Tabel 3.1 laporan |
| 3 | US-10: kebijakan impor ganda | Kode **menggantikan** batch lama untuk kombinasi yang sama | Tabel uji laporan (UC-12) menyebut "ditolak"; perlu diselaraskan dengan FR-21 |
| 4 | NFR-06: batas ukuran berkas unggah | **Belum** ada batas eksplisit di endpoint impor | Tambahkan batas ukuran atau nyatakan sebagai batasan |
| 5 | US-22: ekspor PDF | **Belum** — tersedia CSV dan XLSX | Prioritas Could; dapat ditunda |
| 6 | US-03 (UC-05 laporan): halaman manajemen akun | **Sudah ada** halaman `/users` | Perbarui catatan "di-scope keluar" pada tabel uji laporan |
| 7 | NFR-04, NFR-05, NFR-10 | Target belum diukur | Ukur pada tahap Cutover dan isi hasilnya di Bab 4 laporan |
| 8 | NFR-27: kontainerisasi | `docker-compose.yml` baru memuat **basis data dan backend**; frontend Next.js belum dikemas | Tambahkan layanan frontend ke Compose untuk deployment server prodi |
| 9 | NFR-21: rahasia | `docker-compose.yml` memakai `SECRET_KEY: change-me-in-production` untuk pengembangan | Ganti dengan rahasia acak lewat berkas `.env` saat dipasang di server prodi |
