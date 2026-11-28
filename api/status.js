/**
 * Vercel Serverless Function: GET /api/status
 * Health-check endpoint for CBT Admin Update Server API
 */

const { ADMIN_PASSWORD } = require('./_auth');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  return res.status(200).json({
    status: 'online',
    service: 'CBT Admin Cloud API Serverless',
    timestamp: new Date().toISOString(),
    envTokenConfigured: Boolean(process.env.GITHUB_TOKEN && process.env.GITHUB_TOKEN.trim().length > 10),
    isDefaultPassword: ADMIN_PASSWORD === 'cbtadmin2024',
    pwdLen: ADMIN_PASSWORD ? ADMIN_PASSWORD.length : 0
  });
};
