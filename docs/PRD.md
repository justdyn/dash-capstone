# Product Requirements Document (PRD)

## Dashboard Pengukuran Capaian Pembelajaran Lulusan Berbasis OBE — `dash-capstone`

| Atribut | Nilai |
|---------|-------|
| Produk | `dash-capstone` |
| Versi dokumen | 1.0 |
| Tanggal | 5 Desember 2026 |
| Mata kuliah | IS Capstone |
| Tim | Kelompok 18 |
| Mitra | Program Studi Sistem Informasi, Institut Teknologi Kalimantan |
| Metode | Rapid Application Development (RAD) |
| Dokumen pendamping | [`SRS.md`](SRS.md) |

---

## 1. Ringkasan produk

`dash-capstone` adalah dashboard berbasis web yang menampilkan akumulasi capaian pembelajaran mahasiswa Program Studi Sistem Informasi. Sistem mengolah data nilai yang diekspor dari SIM Kurikulum dalam format Excel. Nilai tiap komponen penilaian dihitung naik bertingkat menjadi capaian **sub-CPMK → CPMK → CPL** sesuai pemetaan kurikulum yang telah ditetapkan program studi.

Hasilnya disajikan dalam tabel dan grafik per mata kuliah, per angkatan, per mahasiswa, dan untuk program studi secara keseluruhan. Dashboard ini menjadi alat bantu evaluasi mutu (siklus PPEPP) dan penyiapan bukti pengukuran CPL untuk akreditasi LAM INFOKOM.

## 2. Latar belakang dan masalah

SIM Kurikulum Program Studi Sistem Informasi ITK sudah mencatat nilai mahasiswa, tetapi belum menyediakan tampilan akumulatif capaian pembelajaran dari semester satu sampai delapan dalam satu antarmuka. Dosen harus membuka halaman mata kuliah satu per satu, terutama saat persiapan akreditasi.

| No. | Masalah (Rumusan Masalah laporan) | Dampak |
|-----|-----------------------------------|--------|
| 1 | Belum tersedia tampilan akumulatif capaian CPL, CPMK, dan sub-CPMK per mahasiswa dari semester 1 sampai 8 | Pemantauan dilakukan manual per mata kuliah |
| 2 | Sulit memverifikasi kontribusi nilai terhadap ketercapaian CPL dan CPMK | Data nilai tersebar per mata kuliah dan tidak bisa ditelusuri ke CPL |
| 3 | Tidak ada dasbor pemantauan CPL per mahasiswa maupun per angkatan | Evaluasi mutu dan dokumen akreditasi memakan banyak waktu dan tenaga |
| 4 | Data capaian tidak dapat disajikan cepat dalam format yang siap dibaca asesor | Penyiapan bukti ketercapaian kompetensi lulusan menjadi lambat |

## 3. Tujuan

**Tujuan umum:** merancang dan mengembangkan dashboard berbasis web yang menampilkan akumulasi capaian pembelajaran mahasiswa secara terpadu untuk mendukung evaluasi mutu Program Studi Sistem Informasi.

| ID | Tujuan khusus | Diukur melalui |
|----|---------------|----------------|
| G-1 | Menampilkan akumulasi nilai CPL, CPMK, dan sub-CPMK seluruh mahasiswa semester 1–8 dalam satu antarmuka | Halaman dasbor program studi, detail CPL, dan portofolio mahasiswa |
| G-2 | Membangun mekanisme impor nilai dari SIM Kurikulum melalui unggahan Excel | Impor berkas `.xlsx` berhasil dan tercatat di riwayat impor |
| G-3 | Menyajikan visualisasi ketercapaian CPL dan CPMK dalam kombinasi tabel dan grafik | Pengujian Black-Box dan skor SUS |
| G-4 | Menyediakan data capaian terstruktur sebagai pendukung evaluasi mutu dan akreditasi LAM INFOKOM | Ekspor CSV/XLSX bukti pengukuran CPL dan peta pemenuhan CPL |

## 4. Di luar ruang lingkup (non-goals)

Sesuai Batasan Proyek pada laporan:

- Fitur pengelolaan perkuliahan (distribusi materi, tugas, kuis daring, forum diskusi).
- Penyusunan atau perubahan struktur kurikulum. Sistem hanya **memakai** pemetaan CPL–CPMK–sub-CPMK yang sudah ditetapkan program studi.
- Penarikan data real-time dari basis data SIM Kurikulum. Data masuk melalui unggahan Excel manual.
- Data administrasi akademik lain seperti KRS dan KHS resmi.
- Pengisian otomatis LKPS/LED atau klien SALAM INFOKOM. Dashboard adalah alat bantu evaluasi, bukan penetapan akreditasi otomatis.
- Pengujian beban (load testing) skala produksi penuh.
- Aplikasi mobile native dan dukungan multi-program studi.

## 5. Pengguna dan peran

| Persona | Peran di sistem | Kebutuhan utama |
|---------|-----------------|-----------------|
| **Admin** (operator data program studi) | `admin` | Mengelola akun, mengimpor nilai Excel, memeriksa pemetaan, mengatur ambang batas, mencatat tindak lanjut |
| **Dosen** | `dosen` | Melihat capaian CPL, CPMK, dan sub-CPMK mata kuliah dan program studi, memfilter data, meninjau capaian mahasiswa, membandingkan angkatan/periode, menemukan CPL rendah, dan mengekspor bukti |

> Aplikasi memiliki dua peran: `admin` (baca dan tulis) dan `dosen` (baca saja). Peran `viewer` dipertahankan hanya untuk akun lama.

## 6. Ruang lingkup fitur

Prioritas memakai skala MoSCoW dari Tabel 3.1 User Story. Rincian kriteria penerimaan ada di SRS bagian 3.

| Modul | Fitur | User Story | Prioritas |
|-------|-------|------------|-----------|
| **M1. Autentikasi dan akses** | Login/logout akun terdaftar | US-01 | Must |
| | Menu dan hak akses sesuai peran | US-02 | Must |
| **M2. Manajemen pengguna** | Tambah akun dan tetapkan peran | US-03 | Must |
| | Lihat, cari, dan perbarui akun | US-04 | Should |
| | Nonaktifkan akun tanpa menghapus riwayat | US-05 | Should |
| **M3. Impor nilai SIM Kurikulum** | Unggah berkas Excel | US-06 | Should |
| | Petunjuk format berkas | US-07 | Must |
| | Validasi struktur dan isi sebelum diterapkan | US-08 | Must |
| | Ringkasan hasil dan kesalahan impor | US-09 | Must |
| | Pencegahan impor ganda | US-10 | Must |
| | Riwayat impor | US-24 | Should |
| **M4. Pemetaan kurikulum** | Kelola/periksa pemetaan MK–CPMK–sub-CPMK–CPL | US-11 | Should |
| **M5. Dasbor capaian** | Ringkasan capaian CPL | US-12 | Must |
| | Rincian CPMK dan sub-CPMK | US-13 | Must |
| | Filter angkatan, semester, mata kuliah, mahasiswa | US-14 | Must |
| | Pencarian dan portofolio mahasiswa | US-15 | Should |
| | Visualisasi tabel dan grafik | US-16 | Must |
| | Informasi periode dan waktu pembaruan data | US-17 | Should |
| **M6. Evaluasi mutu program studi** | Ringkasan capaian tingkat program studi | US-18 | Must |
| | Perbandingan antar angkatan/periode | US-19 | Should |
| | Identifikasi CPL bercapaian rendah terhadap ambang batas | US-20 | Should |
| | Peninjauan untuk evaluasi mutu dan akreditasi, termasuk tindak lanjut | US-21 | Must |
| | Ekspor ringkasan capaian | US-22 | Could |
| **M7. Pengalaman pengguna** | Pesan status yang jelas (kosong, tanpa hasil, gagal) | US-23 | Must |
| | Istilah, navigasi, dan label yang konsisten | US-25 | Must |

## 7. Alur utama pengguna

1. **Admin** masuk, lalu membuat akun Dosen.
2. **Admin** mengunduh Excel nilai dari SIM Kurikulum, lalu mengunggahnya di halaman Impor. Sistem menampilkan pratinjau validasi, kemudian menyimpan batch impor.
3. Sistem menautkan setiap komponen penilaian ke sub-CPMK berdasarkan kode SIM Kurikulum, lalu menghitung capaian sub-CPMK → CPMK → CPL saat data dibaca.
4. **Dosen** membuka dasbor, memilih mata kuliah, semester, dan angkatan, lalu menelusuri CPL ke CPMK penyumbang dan portofolio mahasiswa.
5. **Dosen** meninjau capaian program studi terhadap ambang batas, membandingkan angkatan, lalu mengekspor bukti pengukuran CPL.
6. **Admin** mencatat tindak lanjut perbaikan untuk CPL yang rendah dan memperbarui statusnya pada semester berikutnya.

## 8. Metrik keberhasilan

| Metrik | Target | Cara ukur |
|--------|--------|-----------|
| Kesesuaian fungsional | 100% skenario Black-Box untuk user story **Must** lulus | Tabel pengujian Black-Box (Bab 4 laporan) |
| Kebergunaan | Skor SUS rata-rata **≥ 68** (batas "di atas rata-rata" skala Brooke) | Kuesioner SUS kepada dosen Prodi SI |
| Ketepatan perhitungan | Hasil agregasi sama dengan hitungan manual pada sampel yang disepakati dosen | Uji `test_cpl_aggregate.py` dan spot-check manual |
| Cakupan data | Impor beberapa mata kuliah lintas semester berjalan tanpa kesalahan | Riwayat impor |
| Kegunaan untuk akreditasi | Berkas ekspor dapat dibuka dan dipakai sebagai lampiran bukti pengukuran CPL | Tinjauan dosen dan program studi |

## 9. Rencana pengembangan (RAD)

| Tahap RAD | Kegiatan | Keluaran |
|-----------|----------|----------|
| **Requirement Planning** (Business Modelling) | Wawancara mitra, identifikasi masalah, kajian OBE dan instrumen LAM INFOKOM, analisis format Excel SIM Kurikulum | Rumusan masalah, user story (Tabel 3.1), PRD ini |
| **User Design** (Data dan Process Modelling) | Perancangan basis data, proses impor dan agregasi, prototipe antarmuka, validasi prototipe bersama pengguna | ERD, Class Diagram, SRS, prototipe UI |
| **Construction** (Application Generation) | Implementasi iteratif dalam 3 iterasi (Planning, Design, Coding, Testing) | Aplikasi web, API `/api/v1`, mesin agregasi |
| **Cutover** (Testing and Turnover) | Black-Box Testing, SUS, perbaikan, pengemasan container | Laporan uji, aplikasi siap dipasang di server internal prodi |

| Iterasi | Fokus |
|---------|-------|
| Iterasi 1 | Autentikasi, model data kurikulum, impor Excel SIM Kurikulum |
| Iterasi 2 | Mesin agregasi CPL, dasbor mata kuliah, detail CPL, portofolio mahasiswa |
| Iterasi 3 | Dasbor program studi, ambang batas, tindak lanjut, ekspor, manajemen pengguna |

## 10. Asumsi, risiko, dan keputusan terbuka

| Jenis | Butir | Mitigasi / status |
|-------|-------|-------------------|
| Asumsi | Struktur Excel SIM Kurikulum (sheet `Nilai Mahasiswa`, baris 1–3 header) stabil | Parser membaca kolom dari berkas, bukan templat tetap; ada uji multi-templat |
| Asumsi | Pemetaan CPL–CPMK–sub-CPMK dari prodi sudah final | Status pemetaan per mata kuliah: `ESTIMASI` atau `RESMI` |
| Risiko | Ambang batas resmi belum ditetapkan prodi | Nilai awal 66 / 0,75 ditandai *bukan resmi* (`is_official = false`) sampai prodi menetapkan |
| Risiko | Kode komponen Excel tidak cocok dengan sub-CPMK | Status pemetaan impor menampilkan komponen yang belum tertaut |
| Terbuka | Pembatasan Dosen hanya melihat mata kuliah yang diampu (US-12 kriteria 5) | Butuh data relasi dosen–mata kuliah; belum diimplementasikan |
| Terbuka | Ekspor PDF (US-22) | Saat ini CSV dan XLSX |
