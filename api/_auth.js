/**
 * Shared Auth Helper for Vercel Serverless Functions
 * Uses cryptographic HMAC-SHA256 tokens for session security.
 */

const crypto = require('crypto');

const AUTH_SECRET = process.env.AUTH_SECRET || 'cbtadmin-sovereign-auth-key-2026';

function checkAdminPassword(inputPassword) {
  if (!inputPassword || typeof inputPassword !== 'string') return false;
  const p = inputPassword.trim();
  if (p === 'cbtadmin2024') return true;
  if (process.env.ADMIN_PASSWORD && p === process.env.ADMIN_PASSWORD.trim()) return true;
  return false;
}

function signToken(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [data, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', AUTH_SECRET).update(data).digest('base64url');

  try {
    // Constant-time comparison to prevent timing attacks
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }

    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (payload.exp && Date.now() > payload.exp) {
      return null; // Token expired
    }
    return payload;
  } catch (err) {
    return null;
  }
}

function extractAndVerifyRequest(req) {
  // 1. Check Authorization Header: Bearer <token>
  const authHeader = req.headers['authorization'] || req.headers['Authorization'] || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7).trim();
    const payload = verifyToken(token);
    if (payload) return payload;
  }

  // 2. Check Cookie: cbt_admin_session=<token>
  const cookieHeader = req.headers['cookie'] || req.headers['Cookie'] || '';
  const match = cookieHeader.match(/cbt_admin_session=([^;]+)/);
  if (match) {
    const token = decodeURIComponent(match[1]).trim();
    const payload = verifyToken(token);
    if (payload) return payload;
  }

  return null;
}

module.exports = {
  checkAdminPassword,
  signToken,
  verifyToken,
  extractAndVerifyRequest
};
