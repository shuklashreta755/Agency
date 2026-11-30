const crypto = require('crypto');

const SCRYPT_KEYLEN = 64;
const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!password || !stored || !stored.includes(':')) return false;
  const [salt, hash] = stored.split(':');
  let prev;
  try {
    prev = Buffer.from(hash, 'hex');
  } catch {
    return false;
  }
  const next = crypto.scryptSync(password, salt, SCRYPT_KEYLEN);
  if (next.length !== prev.length) return false;
  return crypto.timingSafeEqual(prev, next);
}

function passwordError(password) {
  if (!password || String(password).length < 8) return 'Password must be at least 8 characters.';
  return null;
}

function newInviteToken() {
  return crypto.randomBytes(32).toString('hex');
}

function hashInviteToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function inviteExpiresAt() {
  return new Date(Date.now() + INVITE_TTL_MS);
}

function invitePageUrl(token) {
  const base = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
  return token ? `${base}/invite/${encodeURIComponent(token)}` : `${base}/invite`;
}

function normalizeEmail(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (!s || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return null;
  return s;
}

module.exports = {
  hashPassword,
  verifyPassword,
  passwordError,
  newInviteToken,
  hashInviteToken,
  inviteExpiresAt,
  invitePageUrl,
  normalizeEmail,
};
