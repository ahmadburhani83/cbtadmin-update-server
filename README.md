# CBT Admin Update Server & Bank Soal Cloud

Repositori resmi distribusi pembaruan (OTA Updates) dan Bank Soal Cloud untuk platform **CBT Admin Nusantara** dan tema resmi **Blue Boost (`blue_boost`)**.

> 📜 **Catatan Pembaruan Tiap Versi:** Lihat riwayat lengkap perubahan dari versi ke versi di **[CHANGELOG.md](./CHANGELOG.md)** *(setiap update baru selalu ditambahkan di bagian atas tanpa menghapus catatan versi lama)*.

---

## 📁 Struktur Repositori

```text
cbtadmin-update-server/
│
├── README.md                          # Dokumentasi utama fitur & panduan server
├── CHANGELOG.md                       # Riwayat lengkap update tiap versi (kumulatif)
├── install_cbt.sh                     # Skrip instalasi awal server CBT + Tema Blue Boost
├── update_cbt.sh                      # Skrip Master Pembaruan & Pemeliharaan Server
├── index.html                         # Vercel Cloud Dashboard (Upload/Kelola Bank Soal)
│
├── api/                               # Vercel Serverless Functions (GitHub API Proxy)
│   ├── _auth.js                       # Autentikasi sesi HMAC-SHA256
│   ├── _catalog.js                    # Normalisasi folder mapel & helper JSON GitHub
│   ├── upload.js                      # Unggah paket soal ke folder mapel + update index.json
│   ├── delete.js                      # Hapus paket soal & file fisik dari shard + index.json
│   └── status.js                      # Health-check API & status token
│
├── updates/                           # Jalur Pembaruan Sistem (OTA)
│   ├── version.json                   # Manifest versi & changelog rilis terbaru
│   ├── cbtadmin.zip                   # Paket rilis plugin local/cbtadmin (v2.31.0)
│   └── blue_boost.zip                 # Paket rilis tema theme/blue_boost
│
└── bank_soal/                         # Jalur Bank Soal Cloud Terstruktur
    ├── index.json                     # Indeks master daftar shard per jenjang/kelas/mapel
    ├── catalog.json                   # Katalog gabungan (kompatibilitas mundur < 900 KB)
    └── smp_kelas7/                    # Folder jenjang & tingkat kelas
        ├── big/                       # Folder per mata pelajaran (mis. big, bin, ipa, mtk, pjok, sbk)
        │   ├── catalog.json           # Katalog khusus mapel & kelas ini
        │   └── *.xml / *.mbz          # Berkas paket soal
        └── ...
```

---

## 🚀 Fitur Lengkap CBT Admin Nusantara

1. **Bank Soal Cloud Terstruktur per Mapel (`cloud_bank.php`)**:
   - Menyaring paket soal berdasarkan **Jenjang** (`SD`/`SMP`/`SMA`/`SMK`), **Tingkat Kelas** (`1–12`), **Format Berkas** (`.xml` / `.mbz`), **Mata Pelajaran**, dan kata kunci.
   - Mendukung **Sharded Catalog** (`bank_soal/index.json` + `catalog.json` per mapel) yang diproses secara paralel (`curl_multi`) sehingga aman menampung ribuan soal tanpa terkena batas 1 MB GitHub API.
   - Dilengkapi **Pagination** (`25 / 50 / 100` baris per halaman) agar tetap ringan di browser.
   - **Pemasangan 1-Klik** ke Course baru atau Course & Kuis yang sudah ada (dengan filter kategori course).
2. **Pratinjau & Edit Soal XML Langsung (`v2.29.0 – v2.30.0`)**:
   - **Pratinjau Interaktif** khusus paket `.xml` lengkap dengan render gambar stimulus base64 (`@@PLUGINFILE@@`), bobot nilai, dan tombol sembunyikan/tampilkan kunci jawaban.
   - **Edit Soal Langsung di Modal Pratinjau**: Ubah judul soal, bobot skor, teks pertanyaan HTML, pilihan jawaban, tambah/hapus opsi (E, F, dst.), pindah kunci jawaban benar, hapus butir soal, hingga unduh XML hasil editan ke komputer.
3. **Impor Berkas XML Lokal**:
   - Unggah berkas Moodle XML langsung dari komputer admin ke Bank Soal atau langsung membentuk aktivitas Kuis Moodle.
4. **Pengawasan & Kontrol Ujian (`quiz_config.php`, `admin_ujian.php`)**:
   - Manajemen token ujian aktif dan broadcast token ke dashboard/navbar siswa.
   - Sakelar ON/OFF notifikasi pelanggaran siswa ke layar pengawas/admin.
   - Tambah massal (*Bulk Add*) mata pelajaran & kuis ujian dengan format otomatis `KELAS_MAPEL`.
5. **Tema Resmi ANBK (`theme_blue_boost`)**:
   - Tampilan bersih bergaya ANBK Kemendikbud berbasis core Boost Moodle, responsif di laptop dan smartphone, bebas *ghost click*, serta menyembunyikan drawer navigasi untuk akun siswa saat ujian.
6. **Pembaruan Sistem Otomatis 1-Klik (`update_system.php`) & CLI (`update_cbt.sh`)**:
   - Unduh dan terapkan pembaruan `cbtadmin` dan `blue_boost` langsung dari dashboard web dengan *silent database upgrade* (tanpa mengunci situs dengan *upgraderunning*).
   - Tersedia perintah CLI 1-baris untuk server Debian/Ubuntu:
     ```bash
     curl -sSL https://raw.githubusercontent.com/ahmadburhani83/cbtadmin-update-server/main/update_cbt.sh -o /root/update_cbt.sh && chmod +x /root/update_cbt.sh && /root/update_cbt.sh --online
     ```
7. **Vercel Cloud Dashboard (`index.html`)**:
   - Panel web modern untuk mengunggah soal satuan atau massal (*Bulk Upload*), mengelola katalog per mapel, dan menghapus paket soal langsung ke GitHub tanpa edit JSON manual.

---

## 📌 Riwayat Pembaruan Terbaru (Ringkasan)

> Untuk melihat seluruh daftar versi dari awal hingga terbaru, buka **[CHANGELOG.md](./CHANGELOG.md)**.

### `v2.31.0` *(2026-12-03 — Build `2026120301`)*
- **Arsitektur Sharded Catalog per Mapel:** Pengelompokan file soal ke folder masing-masing mapel (`bank_soal/{jenjang}_kelas{kelas}/{mapel}/`) dengan indeks `bank_soal/index.json` untuk skalabilitas ribuan soal.
- **Pagination Tabel Bank Soal:** Navigasi halaman `25 / 50 / 100` item per halaman di `cloud_bank.php`.
- **Prioritas Vercel Mirror:** Mengambil katalog dari Vercel terlebih dahulu sebelum GitHub API/Raw agar hemat kuota rate-limit dan bebas delay CDN.

### `v2.30.1` *(2026-12-02 — Build `2026120201`)*
- Prioritas fallback Vercel Mirror pada `get_catalog()` dan sinkronisasi seluruh paket soal menjadi target `ALL`.

### `v2.30.0` *(2026-12-01 — Build `2026120102`)*
- **Edit Soal Langsung di Modal Pratinjau XML:** Edit judul, bobot, pertanyaan, opsi jawaban, kunci jawaban, tambah/hapus opsi, hapus butir soal, generator XML otomatis, dan tombol unduh XML hasil edit.

### `v2.29.0` *(2026-12-01 — Build `2026120101`)*
- **Pratinjau Soal Cloud XML:** Modal pratinjau soal XML (PG, Benar/Salah, Esai, Menjodohkan, Numerik, Isian Singkat) lengkap dengan gambar base64 dan toggle kunci jawaban.

### `v2.28.0 – v2.28.9` *(2026-11-29 s.d. 2026-11-30)*
- Sinkronisasi katalog real-time via GitHub Contents API (`v2.28.9`), perbaikan verifikasi build (`v2.28.8`), filter kategori course (`v2.28.6`), auto-installer tema `blue_boost` (`v2.28.5`), sakelar notifikasi pelanggaran (`v2.28.3`), preservasi kategori XML (`v2.28.1`), dan silent DB upgrade (`v2.28.0`).

---

## 🔐 Konfigurasi Hak Akses Web Server (`www-data`) untuk Pembaruan 1-Klik Browser

Agar fitur tombol **"⚡ Terapkan Pembaruan Sekarang"** di browser dapat mengunduh dan menimpa berkas secara mandiri tanpa terhalang *Permission Denied*, jalankan perintah ini **1 kali saja** di terminal server Linux:

```bash
sudo chown -R www-data:www-data /home/ujian/www/moodle/local/cbtadmin /home/ujian/www/moodle/theme/blue_boost && sudo chmod -R 775 /home/ujian/www/moodle/local/cbtadmin /home/ujian/www/moodle/theme/blue_boost && echo "www-data ALL=(ALL) NOPASSWD: ALL" | sudo tee /etc/sudoers.d/cbtadmin && sudo chmod 0440 /etc/sudoers.d/cbtadmin
```

> **Catatan Penting:**
> - Perintah di atas menyerahkan izin kepemilikan folder plugin kepada user web server (`www-data`).
> - Cukup dijalankan **satu kali saja**. Pembaruan versi selanjutnya langsung cukup mengklik tombol di browser tanpa perlu membuka terminal lagi.

---
*(c) 2026 Asesmen Nusantara - CBT Admin Platform*
