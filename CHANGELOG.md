# 📜 Riwayat Pembaruan CBT Admin Nusantara (Changelog)

> **Aturan Rilis:** Setiap pembaruan versi baru **selalu ditambahkan di bagian paling atas**. Catatan versi sebelumnya tidak pernah dihapus agar seluruh riwayat fitur dan perbaikan tetap terdokumentasi dengan lengkap.

---

## v2.31.0 — 2026-12-03 *(Build: 2026120301)*
**Katalog Terstruktur per Mapel & Pagination**
- **Arsitektur Sharded Catalog per Mapel:** Memecah katalog soal ke masing-masing folder mapel (`bank_soal/{jenjang}_kelas{kelas}/{mapel}/catalog.json`) dengan indeks utama `bank_soal/index.json` sehingga aman menampung ribuan soal tanpa terkena batas 1 MB GitHub API.
- **Parallel cURL Fetch:** Pengambilan banyak shard katalog sekaligus secara paralel via `curl_multi` di PHP.
- **Pagination Tabel Bank Soal (`cloud_bank.php`):** Navigasi halaman (`25 / 50 / 100` paket per halaman) agar daftar soal tetap ringan dan cepat dibuka.
- **Prioritas Vercel Mirror:** Membaca `index.json` dan shard dari Vercel terlebih dahulu sebelum GitHub API/Raw untuk menghemat kuota rate-limit GitHub dan menghindari cache CDN lama.
- **Perbaikan API Upload & Delete (`api/upload.js`, `api/delete.js`, `api/_catalog.js`):** Normalisasi nama folder mapel otomatis serta pembersihan sisa token lama dari kode.

## v2.30.1 — 2026-12-02 *(Build: 2026120201)*
**Sinkronisasi Katalog Vercel & GitHub Real-Time**
- Memprioritaskan Vercel Mirror pada jalur fallback `get_catalog()` agar tidak tertahan cache CDN `raw.githubusercontent.com` saat GitHub API terkena batas kuota.
- Sinkronisasi seluruh 52 paket soal di `catalog.json` menjadi target `ALL`.

## v2.30.0 — 2026-12-01 *(Build: 2026120102)*
**Fitur Edit Soal Langsung di Dalam Pratinjau XML**
- **Edit Soal Interaktif:** Mengubah judul soal, bobot skor, teks pertanyaan (HTML + gambar base64 tetap terjaga), pilihan jawaban, dan pedoman penskoran esai langsung di modal pratinjau.
- **Pengubah Kunci Jawaban:** Tombol radio untuk memindahkan kunci jawaban benar (100%).
- **Tambah/Hapus Opsi & Hapus Butir Soal:** Fleksibilitas menambah opsi baru (E, F, dst.) atau menghapus soal dengan penomoran ulang otomatis.
- **Generator XML & Unduh Lokal:** Hasil editan otomatis dikonversi kembali ke format standar Moodle XML saat dipasang ke Moodle atau diunduh ke komputer.

## v2.29.0 — 2026-12-01 *(Build: 2026120101)*
**Pratinjau Soal Cloud XML**
- Menambahkan tombol **👁️ Pratinjau** khusus untuk paket soal bertipe `.xml` di `cloud_bank.php`.
- Mendukung parsing Pilihan Ganda (`multichoice`), Benar/Salah (`truefalse`), Esai (`essay`), Menjodohkan (`matching`), Numerik (`numerical`), dan Isian Singkat (`shortanswer`).
- Render otomatis gambar `@@PLUGINFILE@@` berformat base64 menjadi Data URI agar gambar stimulus langsung tampil di modal pratinjau.
- Tombol **Toggle Sembunyikan/Tampilkan Kunci Jawaban** dan tombol pasang cepat langsung dari modal.

## v2.28.9 — 2026-11-30 *(Build: 2026113005)*
**Real-Time Cloud Bank Sync**
- Membaca katalog via GitHub Contents API resmi (`application/vnd.github.v3.raw`) dan query anti-cache agar unggahan baru di Vercel langsung terbaca seketika di CBT Klien.

## v2.28.8 — 2026-11-30 *(Build: 2026113004)*
**Perbaikan Verifikasi Build Updater**
- Memperbaiki parser verifikasi build pada web updater agar tidak memunculkan peringatan *Permission Denied* palsu.

## v2.28.7 — 2026-11-30 *(Build: 2026113003)*
**Panduan & Uji Pembaruan 1-Klik (`www-data`)**
- Menambahkan panduan izin folder `www-data` di repositori dan halaman pembaruan sistem.

## v2.28.6 — 2026-11-30 *(Build: 2026113002)*
**Filter Kategori Course**
- Menambahkan dropdown filter kategori course pada modal pasang bank soal cloud dan upload XML lokal.

## v2.28.5 — 2026-11-29
**All-in-One Auto-Installer (`blue_boost` + `install_cbt.sh`)**
- Bundel otomatis tema resmi ANBK `blue_boost` di dalam paket `cbtadmin`, konfigurasi auto-sudoers, dan inisialisasi lingkungan server.

## v2.28.4 — 2026-11-29 *(Build: 2026112913)*
**Perbaikan Toggle Notifikasi & Versi Dinamis Sidebar**
- Perbaikan parameter `toggle_violation_notify` (`PARAM_ALPHANUMEXT`) dan tampilan versi plugin dinamis di footer sidebar.

## v2.28.3 — 2026-11-29
**Sakelar Notifikasi Pelanggaran Siswa**
- Menambahkan sakelar ON/OFF notifikasi pelanggaran ujian siswa ke layar admin di `quiz_config.php`.

## v2.28.2 — 2026-11-29
**Navigasi Tetap di Bank Soal Cloud**
- Mempertahankan posisi pengguna tetap di `cloud_bank.php` setelah sukses memasang paket soal tanpa redirect keluar.

## v2.28.1 — 2026-11-29
**Preservasi Hierarki Kategori XML Moodle**
- Mengaktifkan `catfromfile` dan `contextfromfile` pada `qformat_xml` agar struktur kategori soal dari XML tetap terjaga.

## v2.28.0 — 2026-11-29
**Silent In-Process Database Upgrade**
- Menjalankan migrasi database plugin secara silent in-process saat pembaruan OTA tanpa memicu penguncian situs Moodle (*upgraderunning*).

## v2.27.1 – v2.27.3 — 2026-11-28
**Stabilitas Impor XML & Pemilih Kuis**
- Perbaikan kompatibilitas `qformat_xml::setContext()`, pelacakan ID soal terimpor, penekanan output HTML berlebih, dan perbaikan fatal syntax error di `cloud_bank.php`.

## v2.25.0 – v2.25.1 — 2026-11-27
**Tampilan Tabel Ringkas Bank Soal Cloud & Serverless Security**
- Redesain katalog `cloud_bank.php` menjadi tabel ringkas untuk format `.xml` & `.mbz`, integrasi Vercel Serverless API berautentikasi HMAC-SHA256, dan verifikasi OTA 1-klik.

## v2.18.0 – v2.19.2 — 2026-11-24
**Tema `blue_boost` ANBK & Anti-Ghost-Click**
- Tema turunan core Boost bergaya ANBK Kemendikbud (biru `#0B4A8F` & aksen emas `#FDB913`).
- Penonaktifan drawer navigasi untuk siswa selama ujian, proteksi multi-lapisan anti-ghost-click, badge/toast token ujian siswa, serta penyelarasan navbar desktop dan mobile.

## v2.17.0 — 2026-11-24
**Skema Warna Resmi & Pembersihan Cache Terpadu**
- Pembaruan skema warna tema mengikuti standar Moodle dan pembersihan cache aset CSS/JS menyeluruh saat upgrade.
