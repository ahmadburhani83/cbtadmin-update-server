# CBT Admin Update Server & Bank Soal Cloud

Repositori resmi distribusi pembaruan (OTA Updates) dan Bank Soal Cloud untuk platform **CBT Admin & Tema Biru ANBK (Asesmen Nusantara)**.

## 📁 Struktur Repositori

```text
cbtadmin-update-server/
│
├── update_cbt.sh                    # Skrip Master Pembaruan & Pemeliharaan Server
│
├── updates/                         # Jalur Pembaruan Sistem (OTA)
│   ├── version.json                 # Informasi versi & rilis terbaru
│   ├── cbtadmin.zip                 # Paket rilis plugin local/cbtadmin (v2.21.0)
│   └── blue_boost.zip               # Paket rilis tema theme/blue_boost
│
└── bank_soal/                       # Jalur Bank Soal Cloud Terpusat
    ├── catalog.json                 # Master katalog semua paket soal
    ├── smp_kelas7/                  # File paket kuis Moodle (.mbz)
    │   └── contoh_matematika_7.mbz
    └── ...
```

## 🚀 Fitur Utama

1. **Pembaruan Sistem Otomatis (1-Klik)**:
   - Klien cukup membuka menu **Utilitas $\rightarrow$ Pembaruan Sistem** di dashboard CBT Admin dan menekan tombol *Terapkan Pembaruan Sekarang*.
   - Otomatis mengunduh paket zip, memvalidasi sintaks PHP, membersihkan seluruh cache Moodle, dan me-refresh OPcache.
2. **Tambah Massal (Bulk Add) Mata Pelajaran & Ujian**:
   - Memungkinkan admin mengetik kelas dan daftar mata pelajaran sekaligus.
   - Format otomatis `KELAS_MATA PELAJARAN` dalam huruf kapital penuh dengan live preview interaktif.
3. **Bank Soal Cloud Terpusat**:
   - Memungkinkan sekolah/klien menyaring soal berdasarkan Jenjang (SD/SMP/SMA/SMK), Kelas (1-12), dan Mata Pelajaran.
   - Pemasangan 1-klik: Klien memilih kuis dan sistem otomatis merestore aktivitas kuis ke Course Moodle secara instan.
4. **Vercel Cloud Dashboard**:
   - Dashboard web modern untuk admin pusat mengelola bank soal, upload `.mbz`, dan rilis update versi tanpa perlu edit JSON manual.
5. **Skrip Master Pemeliharaan (`update_cbt.sh`)**:
   - Perintah 1-baris untuk install/update server Debian/Moodle secara mandiri:
     ```bash
     curl -sSL https://raw.githubusercontent.com/ahmadburhani83/cbtadmin-update-server/main/update_cbt.sh -o /root/update_cbt.sh && chmod +x /root/update_cbt.sh && /root/update_cbt.sh --online
     ```

## 🔐 Konfigurasi Hak Akses Web Server (`www-data`) untuk Pembaruan 1-Klik Browser

Agar fitur tombol **"⚡ Terapkan Pembaruan Sekarang"** di browser dapat mengunduh dan menimpa berkas secara mandiri tanpa terhalang *Permission Denied*, jalankan perintah ini **1 kali saja** di terminal server Linux:

```bash
sudo chown -R www-data:www-data /home/ujian/www/moodle/local/cbtadmin /home/ujian/www/moodle/theme/blue_boost && sudo chmod -R 775 /home/ujian/www/moodle/local/cbtadmin /home/ujian/www/moodle/theme/blue_boost && echo "www-data ALL=(ALL) NOPASSWD: ALL" | sudo tee /etc/sudoers.d/cbtadmin && sudo chmod 0440 /etc/sudoers.d/cbtadmin
```

> **Catatan Penting:** 
> - Perintah di atas menyerahkan izin kepemilikan folder plugin kepada user web server (`www-data`).
> - Cukup dijalankan **satu kali saja seumur hidup**. Pembaruan versi selanjutnya di masa depan langsung cukup mengklik tombol di browser tanpa perlu membuka terminal lagi.

---
*(c) 2026 Asesmen Nusantara - CBT Admin Platform*
