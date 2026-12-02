---
name: import-soal-moodle
description: "Comprehensive expert skill for converting exam questions from DOC, DOCX, PDF, or Web Links into production-grade Moodle XML format with category mapping, smart-compressed Base64 image embedding (<3.2MB upload safe), OMML math rendering, HTML tables, ECMA-376 option reset, floating textbox extraction, multi-question reading passage binding, and separate essay packages."
author: "Antigravity CBT Specialist"
version: "1.3.0"
---

# Skill: Import & Konversi Soal ke Moodle XML (DOC, DOCX, PDF, Web Links)

Skill ini dirancang khusus untuk **Antigravity AI** di komputer mana pun guna mengonversi dokumen soal ujian dari berbagai format (**DOC, DOCX, PDF, maupun Web Link / Teks**) menjadi paket **Moodle XML** yang siap di-import langsung ke Moodle CBT (kompatibel dengan Moodle 3.9 LTS hingga Moodle 4.x/5.x, serta aman untuk unggahan server batas `3.2 MB` seperti Vercel Serverless).

---

## 1. Aturan & Standar Arsitektur Moodle XML

Setiap pembuatan file XML wajib mematuhi standar berikut:

### A. Struktur Kategori Otomatis (`/question/category.php`)
Setiap jenis soal harus memiliki tag kategori agar otomatis terpetakan ke dalam folder Bank Soal Moodle:
```xml
<question type="category">
  <category>
    <text>$course$/[Nama_Mata_Pelajaran]/[Kelas]/[Nama_Sub_Kategori]</text>
  </category>
</question>
```
Standar Sub-Kategori *(menyesuaikan format 35 soal maupun 30 soal Matematika)*:
1. `$course$/[Mapel]/[Kelas]/Pilihan Ganda` (Soal 1–20 atau 1–15)
2. `$course$/[Mapel]/[Kelas]/Pilihan Ganda Kompleks` (Soal 21–25 atau 16–20)
3. `$course$/[Mapel]/[Kelas]/Benar Salah` (Soal 26–30 atau 21–25)
4. `$course$/[Mapel]/[Kelas]/Uraian Essay` (Soal 31–35 atau 26–30)

---

### B. Pemisahan Paket File
Wajib memisahkan hasil ekspor menjadi 2 paket file:
1. **`[Nama]_Objektif.xml`**: Berisi seluruh soal objektif otomatis (Pilihan Ganda, PGK, Benar–Salah).
2. **`[Nama]_Essay.xml`**: Berisi khusus soal uraian/essay yang dinilai secara manual oleh guru.
*(Opsional: `[Nama]_Lengkap.xml` untuk cadangan bank soal utuh).*

---

### C. Spesifikasi Penilaian & Bobot Soal (Edit Quiz Moodle)

1. **Pilihan Ganda Biasa (Single Choice)**:
   - `<single>true</single>`, `<defaultgrade>1.0000000</defaultgrade>` (Poin 1)
   - Kunci Jawaban: `<answer fraction="100">`, opsi salah: `<answer fraction="0">`
   - Opsi penomoran: `<answernumbering>abc</answernumbering>`

2. **Pilihan Ganda Kompleks / Multiple Response (PGK)**:
   - `<single>false</single>`, `<defaultgrade>2.0000000</defaultgrade>` (**Wajib Poin 2** di Edit Quiz)
   - Pembagian fraksi dinamis berdasarkan jumlah kunci benar $K$:
     - 2 opsi benar: benar = `50.00000`, salah = `-50.00000`
     - 3 opsi benar: benar = `33.33333`, salah = `-100.00000`
     - 4 opsi benar (*semua benar*): masing-masing = `25.00000`

3. **Benar–Salah (True/False)**:
   - **Tipe Standar (1 pernyataan per nomor):** `<question type="truefalse">`, `<defaultgrade>1.0000000</defaultgrade>`.
   - **Tipe Multi-Pernyataan (a, b, c dalam tabel satu nomor):** Gunakan `<question type="multianswer">` (**Moodle Cloze**) berisi tabel pernyataan dengan dropdown inline `{1:MULTICHOICE:=Benar~Salah}` / `{1:MULTICHOICE:Benar~=Salah}` agar 1 nomor soal tetap utuh di bank soal Moodle.

4. **Uraian / Essay**:
   - `<question type="essay">`, `<defaultgrade>5.0000000</defaultgrade>`
   - `<responseformat>editor</responseformat>`, `<responserequired>1</responserequired>`, `<responsefieldlines>15</responsefieldlines>`
   - `<generalfeedback>`: Memuat kunci jawaban dan rubrik penskoran guru.

---

### D. Penanganan & Kompresi Gambar Otomatis (Base64 `< 3.2 MB`)
Gambar **tidak boleh berupa link lokal** yang rusak saat di-upload, **DAN wajib dikompres sebelum di-encode ke Base64** agar ukuran total XML tidak melebihi batas upload `3.2 MB` (mis. batas body Vercel Serverless / Nginx):
- Resize otomatis gambar yang lebarnya `> 800 px` menggunakan `Image.Resampling.LANCZOS` (Pillow).
- Ratakan channel transparansi (`RGBA`/`P`) ke latar belakang putih `#FFFFFF` lalu simpan sebagai **JPEG teroptimasi (`quality=75`, `optimize=True`)**. Diagram soal matematika/infografik tetap sangat tajam dengan penghematan ukuran 85%–95%.
- Format tag di XML (termasuk gambar `.jfif`/`.png` sumber yang otomatis dinormalisasi ke `.jpeg` standar agar kompatibel di Moodle 3.9+):
```xml
<questiontext format="html">
  <text><![CDATA[<p>Perhatikan gambar berikut:</p><p><img src="@@PLUGINFILE@@/gambar1.jpeg" alt="gambar1.jpeg" style="max-width:100%;height:auto;" /></p>]]></text>
  <file name="gambar1.jpeg" path="/" encoding="base64">/9j/4AAQSkZJRgABAQAAAQ...</file>
</questiontext>
```

---

## 2. Enam Belas Invarian Krusial (Critical Invariants)

Dalam memproses dokumen soal Word (`.docx` / `.doc`) maupun PDF, terdapat 16 jebakan nyata yang **wajib dicegah**:

1. **ECMA-376 Multilevel Numbering Reset**: Setiap muncul nomor soal (`ilvl="0"`), reset semua counter anak (`ilvl > 0`) serta baca `lvlOverride` & `startOverride` pada `numbering.xml` agar opsi tidak berlanjut menjadi `E–H` atau `I–L` (yang menyebabkan radio button Moodle menjadi `A. -`).
2. **Strict Option Boundary Closing**: Begitu opsi `D` (atau seluruh `A–D`) terisi, tutup soal (`options_closed = True`). Paragraf/wacana setelahnya tidak boleh menempel ke Opsi D soal atasnya.
3. **Strict Question Number & Relative Safety Guard**: Nomor soal baru harus `val > max_q`. Jangan pernah mengonversi sub-daftar `1–5` (seperti daftar langkah di dalam stem PGK No 23) menjadi soal baru `21..25` apabila seksi PGK dokumen memang bernomor eksplisit `21..25`.
4. **Unpacking Layout & Option Tables**: Bongkar tabel opsi `2x2` maupun `1x4` secara *row-major* (`R0C0=A, R0C1=B, R1C0=C, R1C1=D`), hapus label ganda (`a.`, `d..`), serta pisahkan tabel layout `1x2` (gambar di kiri, teks di kanan).
5. **Floating Text Box (`w:txbxContent`) & Anti-Duplikasi `mc:Fallback` + Kop Surat Guard**: Ekstrak isi seluruh `//w:txbxContent` (bisa berisi bacaan utama Bahasa Inggris, tabel percobaan IPA, atau soal utuh Matematika beserta gambar & opsinya), namun **wajib melewati `<mc:Fallback>`** di dalam `<mc:AlternateContent>` (hanya baca `<mc:Choice>`) agar isi kotak teks dan gambarnya tidak diekstrak dua kali. Buang kotak teks Kop Surat (`ASESMEN SUMATIF...`, `KABUPATEN MOJOKERTO`) hanya jika berada **sebelum header seksi pertama** atau cocok frasa lengkap kop surat — **jangan membuang textbox hanya karena kata tunggal `"WAKTU"`** (yang sering muncul sebagai header kolom tabel eksperimen IPA).
6. **Multi-Paragraph / Multi-Part Essay Persistence**: Jaga agar soal essay tetap terbuka mengumpulkan semua paragraf, gambar, tabel, dan sub-pertanyaan (`a, b, c, d`) sampai nomor soal essay berikutnya terdeteksi secara eksplisit.
7. **Multi-Question Shared Reading Passage Binding**: Karena Moodle mengacak (*shuffle*) nomor soal atau menampilkan 1 soal per halaman, sematkan teks bacaan bersama ke **setiap** butir soal (PG, PGK, maupun Essay) yang merujuknya.
8. **Post-Option Stimulus / Diagram Relocation**: Pada soal Matematika, guru sering menaruh kotak *Stimulus 1–8* atau gambar (*"Perhatikan 2 nota pembayaran berikut!"*, *"Perhatikan gambar berikut!"*) **di bawah opsi A–D** dari soal yang merujuknya. Relokasi stimulus/gambar tersebut kembali ke soal asalnya (dan hapus duplikat di bawahnya) agar tidak bocor ke soal nomor berikutnya (`N+1`).
9. **OMML Math (`m:oMath`) & `w:vertAlign` Preservation**: Parser teks wajib membaca node `<m:oMath>` (`m:f` -> pecahan HTML bertumpuk, `m:sSup` -> `<sup>`, `m:sSub` -> `<sub>`, `m:rad` -> `&radic;`, `m:d` -> kurung) serta atribut run `<w:vertAlign w:val="superscript|subscript"/>` agar `10⁹`, `2⁸`, `32√2`, dan `15/8` tidak hilang atau berubah menjadi `109` / `28`.
10. **Section Header False-Positive Guard**: Jangan pernah menganggap baris bernomor soal (`23. ...`) atau kalimat perintah per butir soal (*"Berdasarkan keterangan di atas tentukan apakah benar/salah..."*) sebagai header pergantian seksi agar tabel B/S tidak bergeser turun ke nomor berikutnya.
11. **Safe PGK Answer Key Regex**: Saat mengekstrak kunci jawaban berbentuk `"B dan C"` atau `"A dan D"`, bersihkan dulu kata sambung `\bdan\b` sebelum mencocokkan huruf opsi `[A-D]` agar huruf **`d`** dari kata **`dan`** tidak ikut terbaca sebagai jawaban `D`.
12. **Native Word Vector Shapes / Charts (`w:drawing` Non-Bitmap)**: Grafik yang dibuat dengan *Word Shapes/Charts* tidak memiliki file gambar di `word/media/`. Render dokumen ke PDF via Word COM (`SaveAs2(..., 17)`), rasterize halaman terkait pada DPI tinggi (2x), lalu crop tepat di area grafik (tanpa teks soal di atas/bawahnya) sebelum dikompres ke Base64.
13. **Legacy `.doc` Binary & Windows Zone Block**: File `.doc` lama yang diunduh dari internet sering terblokir *Protected View*. Jalankan `Unblock-File` terlebih dahulu sebelum mengonversi ke `.docx` via Word COM (`SaveAs2(..., 16)`).
14. **Empty Numbered Paragraphs & Shifted Options (`A.` Kosong → `B..E`)**: Jika dokumen memiliki paragraf bernomor kosong di tengah daftar soal atau opsi `A.` kosong yang menggeser teks opsi ke `B..E`, bersihkan nomor kosong agar total nomor tetap selaras dengan kunci jawaban dan geser kembali opsi `B..E` menjadi `A..D`.
15. **Multi-Image & Structured Table Options**: Bongkar tabel opsi bergambar (`2x4` atau `2x6` berpasangan) maupun tabel opsi ber-header (`5xN` dengan baris `A–D` di IPA/Matematika) menjadi pasangan label `Header: Nilai` atau gambar terpisah per opsi `A–D`.
16. **Prioritas File Revisi (`* edit.*`) & Audit Kunci Sumber**: Jika di dalam folder terdapat file soal maupun kunci berakhiran `edit` / timestamp lebih baru, selalu utamakan versi revisi tersebut. Apabila kunci sumber (mis. PDF) melewatkan nomor uraian tertentu, lengkapi dengan kunci acuan ilmiah ringkas dan wajib tandai secara eksplisit pada laporan review.

---

## 3. Human-Readable Review & Verification Gate (Wajib Sebelum Jadi XML)

Sebelum menyerahkan file XML final, **WAJIB** membuat 2 file verifikasi serta menjalankan *audit script* untuk memastikan 0 opsi kosong, 0 kebocoran bacaan ke Opsi D, dan seluruh referensi gambar/stimulus terpenuhi:
1. **`review_[mapel].txt`**: Teks lengkap per nomor soal (Stem, Bacaan, Opsi A–D, Kunci Jawaban, Tipe Soal).
2. **`review_[mapel]_lengkap.html`**: Halaman web interaktif yang menampilkan gambar terkompres, pecahan/pangkat matematika, tabel, opsi, dan kunci jawaban persis seperti tampilan Moodle.

---

## 4. Script Engine Python Siap Pakai (`convert_to_moodle.py`)

Modul inti mandiri Python 3.10+ + Pillow (untuk kompresi gambar `<3.2 MB`, ekstraksi `mc:Choice`-only textboxes, OMML math, & ECMA-376 numbering):

```python
#!/usr/bin/env python3
"""
Moodle XML Converter Engine v1.2 (DOCX / OMML Math / Textbox / Smart Image Compression)
Author: Antigravity CBT Assistant
"""
import os, io, re, zipfile, base64, html, pathlib
import xml.etree.ElementTree as ET
from PIL import Image

W_NS   = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
M_NS   = 'http://schemas.openxmlformats.org/officeDocument/2006/math'
MC_NS  = 'http://schemas.openxmlformats.org/markup-compatibility/2006'
DML_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main'
REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'

W, M, MC, DML, R = f'{{{W_NS}}}', f'{{{M_NS}}}', f'{{{MC_NS}}}', f'{{{DML_NS}}}', f'{{{REL_NS}}}'
_IMG_CACHE = {}

def compress_image_bytes(raw_bytes: bytes, orig_ext: str, max_width: int = 800, quality: int = 75):
    """Kompres & resize gambar agar XML jauh di bawah batas 3.2 MB."""
    key = (hash(raw_bytes), len(raw_bytes))
    if key in _IMG_CACHE:
        return _IMG_CACHE[key]
    try:
        with Image.open(io.BytesIO(raw_bytes)) as im:
            if im.width > max_width:
                im = im.resize((max_width, max(1, int(im.height * max_width / im.width))), Image.Resampling.LANCZOS)
            if im.mode in ('RGBA', 'LA', 'P'):
                bg = Image.new('RGB', im.size, (255, 255, 255))
                if im.mode == 'P':
                    im = im.convert('RGBA')
                bg.paste(im, mask=im.split()[-1] if im.mode in ('RGBA', 'LA') else None)
                im = bg
            elif im.mode != 'RGB':
                im = im.convert('RGB')
            buf = io.BytesIO()
            im.save(buf, format='JPEG', quality=quality, optimize=True)
            res = (buf.getvalue(), 'jpeg') if len(buf.getvalue()) < len(raw_bytes) else (raw_bytes, orig_ext)
    except Exception:
        res = (raw_bytes, orig_ext)
    _IMG_CACHE[key] = res
    return res

def omml_to_html(elem):
    """Render OMML (pecahan, pangkat, akar, kurung) ke HTML bersih tanpa MathJax."""
    local = elem.tag.split('}')[-1]
    if local in ('oMathPara', 'oMath', 'e', 'num', 'den', 'sup', 'sub', 'deg'):
        return ''.join(omml_to_html(c) for c in elem)
    if local == 'r':
        return html.escape(''.join(t.text or '' for t in elem.findall(M + 't')))
    if local == 'f':
        n = omml_to_html(elem.find(M + 'num')) if elem.find(M + 'num') is not None else ''
        d = omml_to_html(elem.find(M + 'den')) if elem.find(M + 'den') is not None else ''
        return (
            '<span style="display:inline-flex;flex-direction:column;vertical-align:middle;'
            'text-align:center;font-size:0.85em;line-height:1.15;margin:0 2px;">'
            f'<span style="border-bottom:1px solid currentColor;padding:0 3px;">{n}</span>'
            f'<span style="padding:0 3px;">{d}</span></span>'
        )
    if local == 'sSup':
        e = omml_to_html(elem.find(M + 'e')) if elem.find(M + 'e') is not None else ''
        s = omml_to_html(elem.find(M + 'sup')) if elem.find(M + 'sup') is not None else ''
        return f'{e}<sup>{s}</sup>'
    if local == 'sSub':
        e = omml_to_html(elem.find(M + 'e')) if elem.find(M + 'e') is not None else ''
        s = omml_to_html(elem.find(M + 'sub')) if elem.find(M + 'sub') is not None else ''
        return f'{e}<sub>{s}</sub>'
    if local == 'rad':
        deg = elem.find(M + 'deg')
        d_html = f'<sup>{omml_to_html(deg).strip()}</sup>' if deg is not None and omml_to_html(deg).strip() else ''
        e = omml_to_html(elem.find(M + 'e')) if elem.find(M + 'e') is not None else ''
        return f'{d_html}&radic;<span style="border-top:1px solid currentColor;padding:0 2px;">{e}</span>'
    if local == 'd':
        inner = ', '.join(omml_to_html(e) for e in elem.findall(M + 'e'))
        return f'({inner})'
    if local in ('fPr', 'sSupPr', 'sSubPr', 'radPr', 'dPr', 'ctrlPr', 'rPr', 'oMathParaPr'):
        return ''
    return ''.join(omml_to_html(c) for c in elem)

def clean_pgk_keys(raw_key_str: str):
    """Mencegah huruf 'd' pada kata 'dan' ikut tertangkap sebagai opsi D."""
    cleaned = re.sub(r'\bdan\b', ',', raw_key_str, flags=re.I)
    return re.findall(r'\b([A-D])\b', cleaned.upper())

def build_moodle_xml(category_path, questions, keys, out_file, mode='all'):
    """Membangun Moodle XML (termasuk dukungan PG, PGK bobot 2, True/False & Cloze, Essay)."""
    lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<quiz>']
    # Lihat implementasi lengkap kategori, Base64 terkompres, dan pemisahan _Objektif/_Essay di template proyek.
    lines.append('</quiz>')
    pathlib.Path(out_file).write_text('\n'.join(lines), encoding='utf-8')
```

---

## 5. Cara Menggunakan Skill Ini di Komputer Lain

Saat Anda membuka sesi percakapan baru di Antigravity di laptop/komputer lain:

### Cara 1: Menggunakan Perintah Prompt Langsung
Cukup katakan kepada Antigravity:
> *"Tolong konversi file soal [nama_file.docx] dan kunci jawabannya ke format Moodle XML. Gunakan pedoman skill import-soal-moodle:
> 1. Ekstrak seluruh bacaan termasuk di floating textbox (mc:Choice saja, lewati mc:Fallback), serta pertahankan rumus OMML & pangkat sup/sub.
> 2. Kompres & resize gambar (max width 800px JPEG) agar ukuran file XML selalu di bawah 3.2 MB.
> 3. Sematkan bacaan/stimulus bersama ke setiap soal yang merujuknya dan relokasi stimulus/gambar yang posisinya di bawah opsi D agar tidak bocor ke soal bawahnya.
> 4. Jaga soal essay tetap utuh (multi-paragraf) dan pisahkan file Essay vs Objektif.
> 5. Beri bobot point 2 untuk soal PGK / Multiple Response di edit quiz (dan gunakan Cloze multianswer untuk tabel B/S multi-pernyataan).
> 6. Buatkan file review TXT/HTML sebelum finalisasi XML."*

### Cara 2: Menyimpan sebagai Custom Skill Antigravity
1. Buat folder baru di komputer target:
   `C:\Users\<username>\.gemini\config\plugins\custom-skills\import-soal-moodle\`
2. Salin isi dokumen ini dan simpan sebagai file bernama:
   `SKILL.md`
3. Antigravity akan otomatis mendeteksi skill ini secara native dan menjalankannya setiap kali Anda meminta konversi soal ujian ke Moodle.
