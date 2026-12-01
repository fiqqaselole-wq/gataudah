import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

// Supabase client (service role, hanya dipakai di server)
export function db() {
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
}

// Semua respons JSON dibuat pretty print
export function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body, null, 2));
}

// Pembungkus untuk semua endpoint: env dicek dulu, dan error apa pun dikembalikan sebagai JSON
const REQUIRED_ENV = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SESSION_SECRET'];
export function safe(fn) {
  return async (req, res) => {
    try {
      const missing = REQUIRED_ENV.filter((k) => !process.env[k]);
      if (missing.length) {
        return send(res, 500, { ok: false, error: 'Environment variable belum diisi', missing });
      }
      return await fn(req, res);
    } catch (err) {
      return send(res, 500, { ok: false, error: 'Server crash', detail: err.message });
    }
  };
}

export function bearer(req) {
  const h = req.headers.authorization || '';
  return h.startsWith('Bearer ') ? h.slice(7) : null;
}

export function clientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '');
  return fwd.split(',')[0].trim() || req.socket?.remoteAddress || '';
}

// ---------- TOKEN SESI (HMAC-SHA256) ----------
const SESSION_DAYS = 7;

export function signToken(payload) {
  const data = Buffer.from(JSON.stringify({
    ...payload,
    exp: Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000,
  })).toString('base64url');
  const sig = crypto.createHmac('sha256', process.env.SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', process.env.SESSION_SECRET).update(data).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString());
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

// ---------- GENERATOR KEY ----------
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // tanpa 0/O/1/I biar tidak ambigu

export function randomKey(groups = 4, size = 4) {
  const parts = [];
  for (let g = 0; g < groups; g++) {
    let part = '';
    for (let i = 0; i < size; i++) part += ALPHABET[crypto.randomInt(ALPHABET.length)];
    parts.push(part);
  }
  return parts.join('-');
}

// Ambil lisensi dari token & pastikan masih valid di database (cek ban / role setiap request)
export async function currentLicense(supa, kid) {
  const { data } = await supa
    .from('license_keys')
    .select('id, key, label, role, banned, ban_reason, expires_at, max_devices')
    .eq('id', kid)
    .maybeSingle();
  if (!data || data.banned) return null;
  if (data.expires_at && new Date(data.expires_at) < new Date()) return null;
  return data;
}
