---
name: import-soal-moodle
description: "Comprehensive expert skill for converting exam questions from DOC, DOCX, PDF, or Web Links into production-grade Moodle XML format with category mapping, Base64 image embedding, HTML tables, ECMA-376 option reset, and separate essay packages."
author: "Antigravity CBT Specialist"
version: "1.0.0"
---

# Skill: Import & Konversi Soal ke Moodle XML (DOC, DOCX, PDF, Web Links)

Skill ini dirancang khusus untuk **Antigravity AI** di komputer mana pun guna mengonversi dokumen soal ujian dari berbagai format (**DOC, DOCX, PDF, maupun Web Link / Teks**) menjadi paket **Moodle XML** yang siap di-import langsung ke Moodle CBT (kompatibel dengan Moodle 3.9 LTS hingga Moodle 4.x/5.x).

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
Standar Sub-Kategori:
1. `$course$/[Mapel]/[Kelas]/Pilihan Ganda` (Soal 1–20)
2. `$course$/[Mapel]/[Kelas]/Pilihan Ganda Kompleks` (Soal 21–25)
3. `$course$/[Mapel]/[Kelas]/Benar Salah` (Soal 26–30)
4. `$course$/[Mapel]/[Kelas]/Uraian Essay` (Soal 31–35)

---

### B. Pemisahan Paket File
Wajib memisahkan hasil ekspor menjadi 2 paket file:
1. **`[Nama]_Objektif.xml`**: Berisi seluruh soal objektif otomatis (Pilihan Ganda, PGK, Benar–Salah).
2. **`[Nama]_Essay.xml`**: Berisi khusus soal uraian/essay yang dinilai secara manual oleh guru.
*(Opsional: `[Nama]_Lengkap.xml` untuk cadangan bank soal utuh).*

---

### C. Spesifikasi Penilaian & Bobot Soal (Edit Quiz Moodle)

1. **Pilihan Ganda Biasa (Single Choice, No. 1–20)**:
   - `<single>true</single>`
   - `<defaultgrade>1.0000000</defaultgrade>` (Poin 1)
   - Kunci Jawaban: `<answer fraction="100">`, opsi salah: `<answer fraction="0">`
   - Opsi penomoran: `<answernumbering>abc</answernumbering>`

2. **Pilihan Ganda Kompleks / Multiple Response (No. 21–25)**:
   - `<single>false</single>`
   - `<defaultgrade>2.0000000</defaultgrade>` (**Wajib Poin 2** di Edit Quiz)
   - Jawaban Benar (2 opsi): Masing-masing bernilai `fraction="50.00000"` (+1 poin tiap jawaban benar).
   - Jawaban Salah: Diberi penalti `fraction="-50.00000"` agar pemilihan jawaban salah tidak memperoleh poin cuma-cuma.

3. **Benar–Salah (True/False, No. 26–30)**:
   - `<question type="truefalse">`
   - `<defaultgrade>1.0000000</defaultgrade>` (Poin 1)
   - Jawaban Benar: `fraction="100"`, Jawaban Salah: `fraction="0"`

4. **Uraian / Essay (No. 31–35)**:
   - `<question type="essay">`
   - `<responseformat>editor</responseformat>`
   - `<responserequired>1</responserequired>`
   - `<generalfeedback>`: Memuat kunci jawaban yang diharapkan guru dan rubrik penskoran.

---

### D. Penanganan Gambar & Media (Base64 Inline)
Gambar **tidak boleh berupa link lokal** yang rusak saat di-upload. Gambar diekstrak dari dokumen asli dan disematkan langsung di dalam XML:
```xml
<questiontext format="html">
  <text><![CDATA[<p>Perhatikan gambar berikut:</p><p><img src="@@PLUGINFILE@@/gambar1.png" alt="gambar1.png" style="max-width:100%;height:auto;" /></p>]]></text>
  <file name="gambar1.png" path="/" encoding="base64">iVBORw0KGgoAAAANSUhEUgAA...</file>
</questiontext>
```

---

## 2. Empat Invarian Krusial (Critical Invariants)

Dalam memproses dokumen soal Word (.docx / .doc), terdapat 4 jebakan umum yang **wajib dicegah**:

### Invarian 1: ECMA-376 Multilevel Numbering Reset
- **Masalah:** Di Word, opsi jawaban bertingkat (`w:ilvl="1"`) jika tidak di-reset akan terus bertambah: Soal 1 (A–D), Soal 2 (E–H), Soal 3 (**I–L**), Soal 4 (**M–P**). Hal ini menyebabkan opsi tertelan ke dalam teks soal dan radio button Moodle menjadi kosong (`A. -`, `B. -`).
- **Solusi:** Setiap kali menemukan nomor soal baru (`ilvl="0"`), hapus seluruh counter level di bawahnya (`ilvl > 0`) agar opsi anak selalu kembali ke `A`.

### Invarian 2: Strict Option Boundary Closing (Mencegah Bacaan Menempel ke Soal Atasnya)
- **Masalah:** Paragraf wacana/cerita/tabel yang terletak setelah Soal $N$ sering kali tertelan masuk ke dalam Opsi D Soal $N$.
- **Solusi:** Begitu opsi `D` terisi, kunci status opsi (`options_closed = True`, `current_q = None`). Seluruh paragraf, gambar, atau tabel berikutnya **wajib dialihkan ke buffer Preamble untuk Soal $N+1$**.

### Invarian 3: Strict Question Number Progression
- **Masalah:** Angka di dalam stimulus (misal: *"1. Pembukaan, 2. Batang Tubuh, 3. Penjelasan"*) sering disalahartikan sebagai nomor soal 1, 2, 3 baru.
- **Solusi:** Nomor soal harus selalu bernilai lebih besar dari nomor soal yang sudah dicatat (`val > max_q`). Jika tidak lebih besar, anggap sebagai teks biasa di dalam stimulus.

### Invarian 4: Unpacking Layout Tables
- **Masalah:** Guru sering menaruh gambar di kolom kiri dan teks pertanyaan di kolom kanan dalam satu baris tabel Word 1x2.
- **Solusi:** Ekstrak gambar dari kolom 0, letakkan di atas teks pertanyaan kolom 1, lalu pecah opsi A, B, C, D menjadi pilihan ganda.

---

## 3. Script Engine Python Siap Pakai (`convert_to_moodle.py`)

Simpan dan jalankan script Python mandiri ini di komputer mana pun tanpa dependensi eksternal yang rumit (cukup Python bawaan 3.10+):

```python
#!/usr/bin/env python3
"""
Moodle XML Converter Engine (DOCX / Table / Media to Moodle XML)
Author: Antigravity CBT Assistant
"""
import os, sys, re, zipfile, base64, html, pathlib
import xml.etree.ElementTree as ET

def int_to_letter(n, lower=False):
    res = chr(64 + n) if 1 <= n <= 26 else str(n)
    return res.lower() if lower else res

class WordNumberingResolver:
    def __init__(self, doc_tree, num_tree):
        self.doc_tree = doc_tree
        self.num_tree = num_tree
        self.counters = {}
        self.abstract_map = {}
        self.num_to_abstract = {}
        self._load_numbering()

    def _load_numbering(self):
        if self.num_tree is None:
            return
        for ab in self.num_tree.findall('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}abstractNum'):
            ab_id = ab.attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}abstractNumId')
            lvl_map = {}
            for lvl in ab.findall('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}lvl'):
                ilvl = int(lvl.attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}ilvl', 0))
                fmt_elem = lvl.find('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}numFmt')
                num_fmt = fmt_elem.attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}val', 'decimal') if fmt_elem is not None else 'decimal'
                lvl_map[ilvl] = num_fmt
            self.abstract_map[ab_id] = lvl_map

        for num in self.num_tree.findall('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}num'):
            nid = num.attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}numId')
            ab_ref = num.find('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}abstractNumId')
            if ab_ref is not None:
                self.num_to_abstract[nid] = ab_ref.attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}val')

    def get_prefix(self, p):
        num_pr = p.find('.//{http://schemas.openxmlformats.org/wordprocessingml/2006/main}numPr')
        if num_pr is None:
            return ""
        ilvl_el = num_pr.find('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}ilvl')
        nid_el = num_pr.find('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}numId')
        if ilvl_el is None or nid_el is None:
            return ""
        ilvl = int(ilvl_el.attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}val', 0))
        nid = nid_el.attrib.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}val')

        # ECMA-376 List Reset: Reset child levels when parent level occurs
        for key in list(self.counters.keys()):
            if key[0] == nid and key[1] > ilvl:
                del self.counters[key]

        val = self.counters.get((nid, ilvl), 0) + 1
        self.counters[(nid, ilvl)] = val

        ab_id = self.num_to_abstract.get(nid)
        fmt = self.abstract_map.get(ab_id, {}).get(ilvl, 'decimal') if ab_id else 'decimal'

        if fmt in ('upperLetter', 'lowerLetter'):
            return f"{int_to_letter(val, lower=(fmt=='lowerLetter'))}. "
        elif fmt == 'decimal':
            return f"{val}. "
        return f"{val}. "

def extract_docx_items(docx_path):
    items = []
    with zipfile.ZipFile(docx_path) as z:
        doc_xml = ET.fromstring(z.read('word/document.xml'))
        num_xml = ET.fromstring(z.read('word/numbering.xml')) if 'word/numbering.xml' in z.namelist() else None
        resolver = WordNumberingResolver(doc_xml, num_xml)

        rels = {}
        if 'word/_rels/document.xml.rels' in z.namelist():
            rel_tree = ET.fromstring(z.read('word/_rels/document.xml.rels'))
            for r in rel_tree:
                rid = r.attrib.get('Id')
                target = r.attrib.get('Target')
                if rid and target:
                    rels[rid] = f"word/{target}" if not target.startswith('word/') else target

        body = doc_xml.find('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}body')
        for child in body:
            tag = child.tag.split('}')[-1]
            if tag == 'p':
                prefix = resolver.get_prefix(child)
                texts = [node.text for node in child.iter('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}t') if node.text]
                p_text = prefix + "".join(texts)
                if p_text.strip():
                    items.append({'type': 'text', 'text': p_text.strip()})
                
                # Extract inline blip images
                for blip in child.iter('{http://schemas.openxmlformats.org/drawingml/2006/main}blip'):
                    embed_id = blip.attrib.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed')
                    if embed_id and embed_id in rels and rels[embed_id] in z.namelist():
                        img_bytes = z.read(rels[embed_id])
                        items.append({
                            'type': 'image',
                            'filename': os.path.basename(rels[embed_id]),
                            'base64': base64.b64encode(img_bytes).decode('ascii')
                        })
            elif tag == 'tbl':
                rows = []
                for tr in child.iter('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}tr'):
                    row_cells = []
                    for tc in tr.iter('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}tc'):
                        c_text = " ".join([t.text for t in tc.iter('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}t') if t.text])
                        row_cells.append(c_text.strip())
                    if any(row_cells):
                        rows.append(row_cells)
                if rows:
                    items.append({'type': 'table', 'rows': rows})
    return items

def build_moodle_xml(category_path, questions, keys, out_file):
    lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<quiz>']
    
    # Header Kategori Moodle
    lines.append('  <question type="category">')
    lines.append('    <category>')
    lines.append(f'      <text>$course$/{category_path}</text>')
    lines.append('    </category>')
    lines.append('  </question>')

    for qn, qdata in sorted(questions.items()):
        stem_html = ""
        files = []
        for it in qdata['stem']:
            if it['type'] == 'text':
                stem_html += f"<p>{html.escape(it['text'])}</p>"
            elif it['type'] == 'image':
                stem_html += f'<p><img src="@@PLUGINFILE@@/{it["filename"]}" alt="image" style="max-width:100%;height:auto;" /></p>'
                files.append(it)
            elif it['type'] == 'table':
                stem_html += "<table border='1' style='border-collapse:collapse;width:100%;'>"
                for r in it['rows']:
                    stem_html += "<tr>" + "".join([f"<td>{html.escape(c)}</td>" for c in r]) + "</tr>"
                stem_html += "</table>"

        # Tipe Soal
        if 1 <= qn <= 20: # Pilihan Ganda (Single Choice)
            lines.append('  <question type="multichoice">')
            lines.append(f'    <name><text>No {qn:02d}</text></name>')
            lines.append('    <questiontext format="html">')
            lines.append(f'      <text><![CDATA[{stem_html}]]></text>')
            for f in files:
                lines.append(f'      <file name="{f["filename"]}" path="/" encoding="base64">{f["base64"]}</file>')
            lines.append('    </questiontext>')
            lines.append('    <defaultgrade>1.0000000</defaultgrade>')
            lines.append('    <single>true</single>')
            lines.append('    <shuffleanswers>true</shuffleanswers>')
            lines.append('    <answernumbering>abc</answernumbering>')
            key = keys.get(qn, 'A')
            for let in ['A', 'B', 'C', 'D']:
                opt_txt = qdata['options'].get(let, '')
                frac = "100" if let == key else "0"
                lines.append(f'    <answer fraction="{frac}" format="html">')
                lines.append(f'      <text><![CDATA[<p>{html.escape(opt_txt)}</p>]]></text>')
                lines.append('    </answer>')
            lines.append('  </question>')

        elif 21 <= qn <= 25: # Pilihan Ganda Kompleks (Point 2)
            lines.append('  <question type="multichoice">')
            lines.append(f'    <name><text>No {qn:02d} (PGK)</text></name>')
            lines.append('    <questiontext format="html">')
            lines.append(f'      <text><![CDATA[{stem_html}]]></text>')
            for f in files:
                lines.append(f'      <file name="{f["filename"]}" path="/" encoding="base64">{f["base64"]}</file>')
            lines.append('    </questiontext>')
            lines.append('    <defaultgrade>2.0000000</defaultgrade>') # POINT 2 DI EDIT QUIZ
            lines.append('    <single>false</single>')
            lines.append('    <shuffleanswers>true</shuffleanswers>')
            lines.append('    <answernumbering>abc</answernumbering>')
            correct_keys = [k.strip() for k in keys.get(qn, 'A, B').split(',')]
            for let in ['A', 'B', 'C', 'D']:
                opt_txt = qdata['options'].get(let, '')
                frac = "50.00000" if let in correct_keys else "-50.00000"
                lines.append(f'    <answer fraction="{frac}" format="html">')
                lines.append(f'      <text><![CDATA[<p>{html.escape(opt_txt)}</p>]]></text>')
                lines.append('    </answer>')
            lines.append('  </question>')

        elif 26 <= qn <= 30: # Benar-Salah
            lines.append('  <question type="truefalse">')
            lines.append(f'    <name><text>No {qn:02d} (B/S)</text></name>')
            lines.append('    <questiontext format="html">')
            lines.append(f'      <text><![CDATA[{stem_html}]]></text>')
            lines.append('    </questiontext>')
            lines.append('    <defaultgrade>1.0000000</defaultgrade>')
            is_true = str(keys.get(qn, 'True')).strip().lower() in ('true', 'benar')
            lines.append(f'    <answer fraction="{"100" if is_true else "0"}" format="moodle_auto_format"><text>true</text></answer>')
            lines.append(f'    <answer fraction="{"0" if is_true else "100"}" format="moodle_auto_format"><text>false</text></answer>')
            lines.append('  </question>')

        elif 31 <= qn <= 35: # Uraian / Essay
            lines.append('  <question type="essay">')
            lines.append(f'    <name><text>No {qn:02d} (Uraian)</text></name>')
            lines.append('    <questiontext format="html">')
            lines.append(f'      <text><![CDATA[{stem_html}]]></text>')
            for f in files:
                lines.append(f'      <file name="{f["filename"]}" path="/" encoding="base64">{f["base64"]}</file>')
            lines.append('    </questiontext>')
            lines.append('    <defaultgrade>5.0000000</defaultgrade>')
            lines.append('    <responseformat>editor</responseformat>')
            lines.append('    <responserequired>1</responserequired>')
            lines.append('    <responsefieldlines>15</responsefieldlines>')
            lines.append('    <generalfeedback format="html">')
            lines.append(f'      <text><![CDATA[<p><strong>Kunci Jawaban:</strong> {html.escape(str(keys.get(qn, "")))}</p>]]></text>')
            lines.append('    </generalfeedback>')
            lines.append('  </question>')

    lines.append('</quiz>')
    pathlib.Path(out_file).write_text("\n".join(lines), encoding="utf-8")
    print(f"[SUCCESS] Exported: {out_file}")
```

---

## 4. Cara Menggunakan Skill Ini di Komputer Lain

Saat Anda membuka sesi percakapan baru di Antigravity di laptop/komputer lain:

### Cara 1: Menggunakan Perintah Prompt Langsung
Cukup katakan kepada Antigravity:
> *"Tolong konversi file soal [nama_file.docx] dan kunci jawabannya ke format Moodle XML. Gunakan pedoman skill import-soal-moodle: pisahkan file Essay dan Objektif, beri bobot point 2 untuk soal PGK / Multiple Response di edit quiz, pastikan bacaan tidak tertelan ke Opsi D, dan buatkan kategori path otomatisnya."*

### Cara 2: Menyimpan sebagai Custom Skill Antigravity
1. Buat folder baru di komputer target:
   `C:\Users\<username>\.gemini\config\plugins\custom-skills\import-soal-moodle\`
2. Salin isi dokumen ini dan simpan sebagai file bernama:
   `SKILL.md`
3. Antigravity akan otomatis mendeteksi skill ini secara native dan menjalankannya setiap kali Anda meminta konversi soal ujian ke Moodle.
