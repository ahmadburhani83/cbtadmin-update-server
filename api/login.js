/**
 * Vercel Serverless Function: POST /api/login
 * Verifies admin password securely on the server (immune to Inspect Element).
 */

const { ADMIN_PASSWORD, signToken } = require('./_auth');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed. Use POST.' });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (e) { body = {}; }
    }
    const password = body && body.password ? String(body.password).trim() : '';

    if (!password) {
      return res.status(400).json({ error: 'Password tidak boleh kosong.' });
    }

    if (password.trim() !== ADMIN_PASSWORD) {
      // Artificial delay to prevent brute force
      await new Promise(r => setTimeout(r, 400));
      return res.status(401).json({ error: 'Password akses salah. Silakan periksa kembali.' });
    }

    // 7 days expiration
    const exp = Date.now() + 7 * 24 * 3600 * 1000;
    const token = signToken({
      user: 'admin',
      role: 'superadmin',
      exp: exp
    });

    // Set secure cookie
    res.setHeader('Set-Cookie', `cbt_admin_session=${encodeURIComponent(token)}; Path=/; Max-Age=${7 * 24 * 3600}; SameSite=Lax; HttpOnly`);

    return res.status(200).json({
      success: true,
      token: token,
      expiresAt: exp,
      message: 'Login berhasil! Selamat datang di CBT Admin Cloud Portal.'
    });

  } catch (err) {
    console.error('Error in /api/login:', err);
    return res.status(500).json({ error: 'Terjadi kesalahan internal pada server autentikasi.' });
  }
};
