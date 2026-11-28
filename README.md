# CBT Admin Update Server & Bank Soal Cloud

Repositori resmi distribusi pembaruan (OTA Updates) dan Bank Soal Cloud untuk platform **CBT Admin & Tema Biru ANBK (Asesmen Nusantara)**.

## 📁 Struktur Repositori

```text
cbtadmin-update-server/
│
├── updates/                         # Jalur Pembaruan Sistem (OTA)
│   ├── version.json                 # Informasi versi & rilis terbaru
│   ├── cbtadmin.zip                 # Paket rilis plugin local/cbtadmin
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
2. **Bank Soal Cloud Terpusat**:
   - Memungkinkan sekolah/klien menyaring soal berdasarkan Jenjang (SD/SMP/SMA/SMK), Kelas (1-12), dan Mata Pelajaran.
   - Pemasangan 1-klik: Klien memilih kuis dan sistem otomatis merestore aktivitas kuis ke Course Moodle secara instan.
3. **Dukungan Sekolah Khusus**:
   - Paket soal dapat dibagikan untuk semua sekolah (`"sekolah": "ALL"`) atau dikhususkan untuk kode sekolah tertentu (`"sekolah": "SMPN1"`).

---
*(c) 2026 Asesmen Nusantara - CBT Admin Platform*
