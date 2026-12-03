/**
 * Vercel Serverless Function: POST /api/delete
 * Deletes questions from per-mapel catalog.json shards, bank_soal/index.json,
 * physical files in GitHub, and root catalog.json (if under 900 KB).
 */

const { extractAndVerifyRequest } = require('./_auth');
const {
  REPO_OWNER,
  REPO_NAME,
  REPO_BRANCH,
  getGitHubToken,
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

    const idsToDelete = Array.isArray(body.ids) ? body.ids : (body.id ? [body.id] : []);
    if (idsToDelete.length === 0) {
      return res.status(400).json({ error: 'Tidak ada ID paket soal yang dikirim untuk dihapus.' });
    }

    const deleteSet = new Set(idsToDelete);
    const itemsToDelete = [];
    const deletedFiles = [];
    const affectedShardCounts = new Map();

    // 1. Read index.json to find all shards
    const indexRes = await getGitHubJsonFile('bank_soal/index.json', token);
    const shards = indexRes.data && Array.isArray(indexRes.data.shards) ? indexRes.data.shards : [];

    // 2. Update each shard that contains any target ID
    for (const shard of shards) {
      const shardFile = await getGitHubJsonFile(shard.path, token);
      const list = Array.isArray(shardFile.data) ? shardFile.data : [];
      const matched = list.filter(item => deleteSet.has(item.id));
      if (matched.length === 0) continue;

      itemsToDelete.push(...matched);
      const updatedList = await putGitHubJsonFile(
        shard.path,
        (existing) => (Array.isArray(existing) ? existing : []).filter(item => !deleteSet.has(item.id)),
        `Hapus ${matched.length} paket soal dari ${shard.path} via Vercel Serverless API`,
        token
      );
      affectedShardCounts.set(shard.path, updatedList.length);
    }

    // 3. Delete physical files from GitHub
    for (const item of itemsToDelete) {
      if (!item.file_path) continue;
      try {
        const fileRes = await fetch(
          `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${item.file_path}?ref=${REPO_BRANCH}`,
          { headers: githubHeaders(token) }
        );
        if (fileRes.ok) {
          const fileData = await fileRes.json();
          if (fileData.sha) {
            const delRes = await fetch(
              `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${item.file_path}`,
              {
                method: 'DELETE',
                headers: githubHeaders(token),
                body: JSON.stringify({
                  message: `Hapus berkas fisik soal: ${item.file_path} via Vercel Serverless API`,
                  sha: fileData.sha,
                  branch: REPO_BRANCH
                })
              }
            );
            if (delRes.ok) deletedFiles.push(item.file_path);
          }
        }
      } catch (errDel) {
        console.warn(`Gagal menghapus file fisik ${item.file_path}:`, errDel);
      }
    }

    // 4. Update bank_soal/index.json counts
    let remainingTotal = 0;
    if (affectedShardCounts.size > 0) {
      const nextIndex = await putGitHubJsonFile(
        'bank_soal/index.json',
        (existing) => {
          const idx = existing && Array.isArray(existing.shards) ? existing : { version: 2, shards: [] };
          const nextShards = idx.shards
            .map(s => affectedShardCounts.has(s.path) ? { ...s, count: affectedShardCounts.get(s.path) } : s)
            .filter(s => (Number(s.count) || 0) > 0);
          return {
            version: 2,
            updated_at: new Date().toISOString(),
            total_items: nextShards.reduce((sum, s) => sum + (Number(s.count) || 0), 0),
            shards: nextShards
          };
        },
        `Perbarui bank_soal/index.json setelah penghapusan via Vercel Serverless API`,
        token
      );
      remainingTotal = nextIndex.total_items;
    }

    // 5. Best-effort sync to root bank_soal/catalog.json if < 900 KB
    try {
      const rootCheck = await getGitHubJsonFile('bank_soal/catalog.json', token);
      const currentBytes = rootCheck.data ? Buffer.byteLength(JSON.stringify(rootCheck.data), 'utf8') : 0;
      if (rootCheck.data && currentBytes < 900 * 1024) {
        const nextRoot = await putGitHubJsonFile(
          'bank_soal/catalog.json',
          (existing) => (Array.isArray(existing) ? existing : []).filter(item => !deleteSet.has(item.id)),
          `Hapus ${itemsToDelete.length} paket soal dari catalog.json via Vercel Serverless API`,
          token
        );
        if (remainingTotal === 0) remainingTotal = nextRoot.length;
      }
    } catch (rootErr) {
      console.warn('Root catalog.json delete sync skipped:', rootErr.message);
    }

    return res.status(200).json({
      success: true,
      deletedCount: itemsToDelete.length,
      deletedFiles,
      remainingCount: remainingTotal,
      message: `Berhasil menghapus ${itemsToDelete.length} paket soal beserta berkas fisik di GitHub!`
    });
  } catch (error) {
    console.error('Error in /api/delete:', error);
    return res.status(500).json({
      error: error.message || 'Terjadi kesalahan pada server saat menghapus.'
    });
  }
};
