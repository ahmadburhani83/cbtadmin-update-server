/**
 * Shared Catalog & Mapel Normalization Helper for Vercel Serverless Functions.
 */

const REPO_OWNER = process.env.REPO_OWNER || 'ahmadburhani83';
const REPO_NAME = process.env.REPO_NAME || 'cbtadmin-update-server';
const REPO_BRANCH = process.env.REPO_BRANCH || 'main';

function getGitHubToken() {
  if (process.env.GITHUB_TOKEN && process.env.GITHUB_TOKEN.trim().length > 10) {
    return process.env.GITHUB_TOKEN.trim();
  }
  throw new Error('GITHUB_TOKEN belum dikonfigurasi pada Environment Variables Vercel.');
}

/**
 * Normalizes a subject name/filename into a clean lowercase folder slug.
 */
function normalizeMapelSlug(mapel, filename = '') {
  const combined = `${mapel || ''} ${filename || ''}`.toLowerCase();

  const rules = [
    { slug: 'paibp', patterns: [/\bpaibp\b/, /\bpai\b/, /pendidikan agama islam/] },
    { slug: 'bin', patterns: [/\bbin\b/, /bahasa indonesia/, /\bb\.?\s*indo/] },
    { slug: 'big', patterns: [/\bbig\b/, /bahasa inggris/, /\bb\.?\s*ing/] },
    { slug: 'mtk', patterns: [/\bmtk\b/, /matematika/, /\bplsv\b/] },
    { slug: 'ipa', patterns: [/\bipa\b/, /ilmu pengetahuan alam/] },
    { slug: 'ips', patterns: [/\bips\b/, /ilmu pengetahuan sosial/] },
    { slug: 'pp', patterns: [/\bppkn\b/, /\bpkn\b/, /\bpp\b/, /pendidikan pancasila/] },
    { slug: 'pjok', patterns: [/\bpjok\b/, /penjas/, /olahraga/] },
    { slug: 'sbk', patterns: [/\bsbk\b/, /seni budaya/, /\bseni\b/] },
    { slug: 'inf', patterns: [/\binformatika\b/, /\btik\b/] },
    { slug: 'prakarya', patterns: [/\bprakarya\b/] },
    { slug: 'bjawa', patterns: [/bahasa jawa/, /\bb\.?\s*jawa\b/, /\bbjawa\b/] },
    { slug: 'barab', patterns: [/bahasa arab/, /\bb\.?\s*arab\b/] }
  ];

  for (const rule of rules) {
    if (rule.patterns.some(rx => rx.test(combined))) {
      return rule.slug;
    }
  }

  // Generic fallback: strip common exam/semester keywords and slugify
  let cleaned = String(mapel || filename || 'umum')
    .toLowerCase()
    .replace(/\.(xml|mbz)$/i, '')
    .replace(/\b(kelas|kls|semester|smt|ganjil|genap|pas|pat|pts|sts|sas|asas|psas|objektif|essay|uraian|pg|moodle|soal|20\d{2})\b/g, ' ')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (!cleaned) cleaned = 'umum';
  return cleaned.slice(0, 24);
}

/**
 * Returns a clean human-readable label for a mapel slug.
 */
function getDisplayMapel(slug, rawMapel = '') {
  const labels = {
    paibp: 'PAI & BP',
    bin: 'Bahasa Indonesia',
    big: 'Bahasa Inggris',
    mtk: 'Matematika',
    ipa: 'IPA',
    ips: 'IPS',
    pp: 'Pendidikan Pancasila',
    pjok: 'PJOK',
    sbk: 'Seni Budaya (SBK)',
    inf: 'Informatika',
    prakarya: 'Prakarya',
    bjawa: 'Bahasa Jawa',
    barab: 'Bahasa Arab'
  };
  if (labels[slug]) return labels[slug];
  return rawMapel ? String(rawMapel).trim() : slug.toUpperCase();
}

function githubHeaders(token, accept = 'application/vnd.github.v3+json') {
  return {
    'Authorization': `token ${token}`,
    'Accept': accept,
    'Content-Type': 'application/json',
    'User-Agent': 'CBTAdmin-Update-Serverless'
  };
}

/**
 * Reads a JSON file from GitHub using Contents API (returns { data, sha } or { data: null, sha: null }).
 */
async function getGitHubJsonFile(repoPath, token) {
  const res = await fetch(
    `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${repoPath}?ref=${REPO_BRANCH}&t=${Date.now()}`,
    { headers: githubHeaders(token) }
  );

  if (res.status === 404) {
    return { data: null, sha: null };
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Gagal membaca ${repoPath} (HTTP ${res.status})`);
  }

  const meta = await res.json();
  const decoded = Buffer.from((meta.content || '').replace(/\s/g, ''), 'base64').toString('utf8');
  return {
    data: JSON.parse(decoded),
    sha: meta.sha
  };
}

/**
 * Writes a JSON or text file to GitHub with SHA-conflict retry.
 */
async function putGitHubJsonFile(repoPath, buildNextContentFn, message, token) {
  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const existing = await getGitHubJsonFile(repoPath, token);
    const nextObj = buildNextContentFn(existing.data);
    const contentBase64 = Buffer.from(JSON.stringify(nextObj, null, 2) + '\n', 'utf8').toString('base64');

    const payload = {
      message,
      content: contentBase64,
      branch: REPO_BRANCH
    };
    if (existing.sha) payload.sha = existing.sha;

    const saveRes = await fetch(
      `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/contents/${repoPath}`,
      {
        method: 'PUT',
        headers: githubHeaders(token),
        body: JSON.stringify(payload)
      }
    );

    if (saveRes.ok) {
      return nextObj;
    }
    const errJson = await saveRes.json().catch(() => ({}));
    lastErr = errJson.message || saveRes.statusText;
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error(`Gagal menyimpan ${repoPath} ke GitHub: ${lastErr}`);
}

module.exports = {
  REPO_OWNER,
  REPO_NAME,
  REPO_BRANCH,
  getGitHubToken,
  normalizeMapelSlug,
  getDisplayMapel,
  githubHeaders,
  getGitHubJsonFile,
  putGitHubJsonFile
};
