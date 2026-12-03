/**
 * Vercel Serverless Function: POST /api/upload
 * Uploads questions into bank_soal/{jenjang}_kelas{kelas}/{mapel_slug}/
 * and updates per-mapel catalog.json + bank_soal/index.json.
 */

const { extractAndVerifyRequest } = require('./_auth');
const {
  REPO_OWNER,
  REPO_NAME,
  REPO_BRANCH,
  getGitHubToken,
  normalizeMapelSlug,
  getDisplayMapel,
  githubHeaders,
  getGitHubJsonFile,
  putGitHubJsonFile
} = require('./_catalog');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed. Use POST.' });
  }

  const session = extractAndVerifyRequest(req);
  if (!session) {
    return res.status(401).json({ error: 'Akses ditolak. Sesi login tidak valid atau telah kedaluwarsa.' });
  }

  try {
    const token = getGitHubToken();
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (e) { body = {}; }
    }
    body = body || {};
    const items = Array.isArray(body.items) ? body.items : (body.filename ? [body] : []);

    if (items.length === 0) {
      return res.status(400).json({ error: 'Tidak ada berkas yang dikirim untuk diunggah.' });
    }

    const globalSekolah = (body.globalSekolah || 'ALL').toUpperCase();
    const globalAuthor = body.globalAuthor || 'Tim Asesmen Nusantara';

    const uploadedItems = [];
    const newCatalogEntries = [];

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it.filename || !it.content) continue;

      const cleanJenjang = (it.jenjang || 'smp').toLowerCase().replace(/[^a-z0-9]/g, '');
      const cleanKelas = String(it.kelas || '7').replace(/[^0-9]/g, '');
      const safeName = it.filename.replace(/[^a-zA-Z0-9._-]/g, '_');
      const mapelSlug = normalizeMapelSlug(it.mapel, safeName);
      const shardDir = `bank_soal/${cleanJenjang}_kelas${cleanKelas}/${mapelSlug}`;
      const repoFilePath = `${shardDir}/${safeName}`;
      const rawUrl = `https://raw.githubusercontent.com/${REPO_OWNER}/${REPO_NAME}/${REPO_BRANCH}/${repoFilePath}`;

      let existingSha = null;
      try {
        const checkRes = await fetch(
          `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${repoFilePath}?ref=${REPO_BRANCH}`,
          { headers: githubHeaders(token) }
        );
        if (checkRes.ok) {
          const checkData = await checkRes.json();
          existingSha = checkData.sha;
        }
      } catch (err) {}

      const putPayload = {
        message: `Upload bank soal: ${it.judul || safeName} via Vercel Serverless API`,
        content: it.content,
        branch: REPO_BRANCH
      };
      if (existingSha) putPayload.sha = existingSha;

      const putRes = await fetch(
        `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${repoFilePath}`,
        {
          method: 'PUT',
          headers: githubHeaders(token),
          body: JSON.stringify(putPayload)
        }
      );

      if (!putRes.ok) {
        const errData = await putRes.json().catch(() => ({}));
        throw new Error(`Gagal mengunggah berkas ${safeName}: ${errData.message || putRes.statusText}`);
      }

      const isXml = safeName.toLowerCase().endsWith('.xml');
      const today = new Date().toISOString().split('T')[0];

      const cleanId = (it.id || `${cleanJenjang.toUpperCase()}${cleanKelas}-${safeName.replace(/\.(xml|mbz)$/i, '')}-${isXml ? 'XML' : 'MBZ'}`)
        .replace(/[^a-zA-Z0-9_-]/g, '-').toUpperCase();

      const entry = {
        id: cleanId,
        judul: it.judul || safeName.replace(/\.(xml|mbz)$/i, '').replace(/_/g, ' '),
        deskripsi: it.deskripsi || `Bank Soal Moodle ${isXml ? 'XML' : 'MBZ'} terverifikasi kurikulum merdeka.`,
        jenjang: cleanJenjang.toUpperCase(),
        kelas: cleanKelas,
        mapel: it.mapel || getDisplayMapel(mapelSlug),
        mapel_slug: mapelSlug,
        format: isXml ? 'xml' : 'mbz',
        sekolah: (it.sekolah || globalSekolah).toUpperCase(),
        jumlah_soal: parseInt(it.jumlah_soal) || 40,
        waktu_menit: parseInt(it.waktu_menit) || 90,
        tipe: it.tipe || (isXml ? 'Objektif' : 'Pilihan Ganda'),
        file_path: repoFilePath,
        file_url: rawUrl,
        ukuran_mb: parseFloat(it.ukuran_mb) || 0.05,
        tanggal_rilis: today,
        author: it.author || globalAuthor
      };

      uploadedItems.push(repoFilePath);
      newCatalogEntries.push({ entry, shardPath: `${shardDir}/catalog.json`, mapelSlug, cleanJenjang, cleanKelas });
    }

    if (newCatalogEntries.length > 0) {
      // 1. Group entries per mapel shard and update each shard catalog.json
      const grouped = new Map();
      for (const item of newCatalogEntries) {
        if (!grouped.has(item.shardPath)) {
          grouped.set(item.shardPath, {
            jenjang: item.cleanJenjang.toUpperCase(),
            kelas: item.cleanKelas,
            mapel_slug: item.mapelSlug,
            mapel: getDisplayMapel(item.mapelSlug, item.entry.mapel),
            path: item.shardPath,
            entries: []
          });
        }
        grouped.get(item.shardPath).entries.push(item.entry);
      }

      const shardUpdates = [];
      for (const group of grouped.values()) {
        const updatedList = await putGitHubJsonFile(
          group.path,
          (existing) => {
            const list = Array.isArray(existing) ? existing : [];
            const newIds = new Set(group.entries.map(e => e.id));
            const newPaths = new Set(group.entries.map(e => e.file_path));
            const kept = list.filter(it => !newIds.has(it.id) && !newPaths.has(it.file_path));
            return [...group.entries, ...kept];
          },
          `Perbarui shard katalog ${group.path} via Vercel Serverless API`,
          token
        );
        shardUpdates.push({
          jenjang: group.jenjang,
          kelas: group.kelas,
          mapel_slug: group.mapel_slug,
          mapel: group.mapel,
          count: updatedList.length,
          path: group.path
        });
      }

      // 2. Update bank_soal/index.json
      await putGitHubJsonFile(
        'bank_soal/index.json',
        (existing) => {
          const idx = existing && Array.isArray(existing.shards) ? existing : { version: 2, shards: [] };
          const shardMap = new Map(idx.shards.map(s => [s.path, s]));
          for (const su of shardUpdates) {
            shardMap.set(su.path, su);
          }
          const shards = Array.from(shardMap.values()).sort((a, b) => {
            if (a.jenjang !== b.jenjang) return a.jenjang.localeCompare(b.jenjang);
            if (Number(a.kelas) !== Number(b.kelas)) return Number(a.kelas) - Number(b.kelas);
            return a.mapel.localeCompare(b.mapel);
          });
          const totalItems = shards.reduce((sum, s) => sum + (Number(s.count) || 0), 0);
          return {
            version: 2,
            updated_at: new Date().toISOString(),
            total_items: totalItems,
            shards
          };
        },
        `Perbarui bank_soal/index.json (${newCatalogEntries.length} paket baru) via Vercel Serverless API`,
        token
      );

      // 3. Best-effort backward-compatible update to root bank_soal/catalog.json while < 900 KB
      try {
        const rootCheck = await getGitHubJsonFile('bank_soal/catalog.json', token);
        const currentBytes = rootCheck.data ? Buffer.byteLength(JSON.stringify(rootCheck.data), 'utf8') : 0;
        if (currentBytes < 900 * 1024) {
          const entriesOnly = newCatalogEntries.map(x => x.entry);
          await putGitHubJsonFile(
            'bank_soal/catalog.json',
            (existing) => {
              const list = Array.isArray(existing) ? existing : [];
              const newIds = new Set(entriesOnly.map(e => e.id));
              const newPaths = new Set(entriesOnly.map(e => e.file_path));
              const kept = list.filter(it => !newIds.has(it.id) && !newPaths.has(it.file_path));
              return [...entriesOnly, ...kept];
            },
            `Sinkronkan ${entriesOnly.length} paket ke catalog.json via Vercel Serverless API`,
            token
          );
        }
      } catch (rootErr) {
        console.warn('Root catalog.json sync skipped:', rootErr.message);
      }
    }

    return res.status(200).json({
      success: true,
      count: uploadedItems.length,
      files: uploadedItems,
      entries: newCatalogEntries.map(x => x.entry),
      message: `Berhasil mengunggah ${uploadedItems.length} paket soal ke folder mapel & memperbarui index.json!`
    });
  } catch (error) {
    console.error('Error in /api/upload:', error);
    return res.status(500).json({
      error: error.message || 'Terjadi kesalahan pada server saat mengunggah.'
    });
  }
};
