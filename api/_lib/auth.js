import crypto from 'node:crypto';

const COOKIE_NAME = 'admin_token';
const TOKEN_TTL_SECONDS = 4 * 90 * 90; // 4 hours

function getJwtKey() {
  const secret = process.env.ADMIN_JWT_SECRET || process.env.ADMIN_SECRET_PASSWORD;
  if (!secret) {
    throw new Error('Missing ADMIN_JWT_SECRET or ADMIN_SECRET_PASSWORD in server environment.');
  }
  return crypto.createHmac('sha256', 'masterclass-admin-jwt-v1').update(secret).digest();
}

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

function timingSafeEqualString(a, b) {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function verifyAdminPassword(candidatePassword) {
  const expected = process.env.ADMIN_SECRET_PASSWORD;
  if (!expected || expected.length === 0 || typeof candidatePassword !== 'string' || candidatePassword.length === 0) {
    return false;
  }
  return timingSafeEqualString(candidatePassword, expected);
}

export function verifyAdminCredentials(candidateId, candidatePassword) {
  if (!verifyAdminPassword(candidatePassword)) return false;

  const expectedId = process.env.ADMIN_ID?.trim().toLowerCase();
  if (!expectedId) return true;
  if (typeof candidateId !== 'string' || !candidateId.trim()) return false;

  return timingSafeEqualString(candidateId.trim().toLowerCase(), expectedId);
}

export function signAdminJwt(payload = { role: 'admin' }) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64UrlEncode(
    JSON.stringify({
      ...payload,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS
    })
  );
  const signingInput = `${header}.${body}`;
  const signature = crypto
    .createHmac('sha256', getJwtKey())
    .update(signingInput)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  return `${signingInput}.${signature}`;
}

export function verifyAdminJwt(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [header, body, sig] = parts;
  const signingInput = `${header}.${body}`;
  const expectedSig = crypto
    .createHmac('sha256', getJwtKey())
    .update(signingInput)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(base64UrlDecode(body));
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function parseCookies(req) {
  const header = req.headers?.cookie || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

function isLocalHttp(req) {
  const host = req.headers?.host || '';
  const proto = req.headers?.['x-forwarded-proto'] || '';
  return (host.startsWith('localhost') || host.startsWith('127.0.0.1')) && proto !== 'https';
}

export function setAdminCookie(req, res, token) {
  const flags = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/api/admin',
    `Max-Age=${TOKEN_TTL_SECONDS}`
  ];
  if (!isLocalHttp(req)) {
    flags.push('Secure');
  }
  res.setHeader('Set-Cookie', flags.join('; '));
}

export function clearAdminCookie(req, res) {
  const flags = [
    `${COOKIE_NAME}=`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/api/admin',
    'Max-Age=0'
  ];
  if (!isLocalHttp(req)) {
    flags.push('Secure');
  }
  res.setHeader('Set-Cookie', flags.join('; '));
}

export function requireAdmin(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  const cookies = parseCookies(req);
  const token = cookies[COOKIE_NAME];
  const claims = verifyAdminJwt(token);
  if (!claims || claims.role !== 'admin') {
    res.status(401).json({ error: 'Unauthorized. Please sign in as host admin.' });
    return null;
  }
  return claims;
}

export function getClientIp(req) {
  const vercelIp = req.headers?.['x-vercel-forwarded-for'] || req.headers?.['x-real-ip'];
  if (typeof vercelIp === 'string' && vercelIp.length > 0) {
    return vercelIp.split(',')[0].trim();
  }
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}
