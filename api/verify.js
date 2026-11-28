/**
 * Vercel Serverless Function: GET /api/verify
 * Validates if the current session token or cookie is valid.
 */

const { extractAndVerifyRequest } = require('./_auth');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const session = extractAndVerifyRequest(req);

  if (!session) {
    return res.status(401).json({
      authenticated: false,
      error: 'Sesi tidak valid atau telah kedaluwarsa. Silakan login kembali.'
    });
  }

  return res.status(200).json({
    authenticated: true,
    user: session.user,
    expiresAt: session.exp
  });
};
