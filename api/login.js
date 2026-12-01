// POST /api/login  Body: { "key": "XXXX-XXXX-XXXX-XXXX" }
// Login website HANYA memakai license key (tanpa user/password).
// Hanya key dengan role "admin" yang boleh masuk ke konsol.
import { db, send, signToken } from '../lib/core.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return send(res, 405, { ok: false, error: 'Gunakan metode POST' });
  }

  const key = String(req.body?.key || '').trim().toUpperCase();
  if (!key) return send(res, 400, { ok: false, error: 'License key wajib diisi' });

  const { data: lic, error } = await db()
    .from('license_keys')
    .select('id, label, role, banned, ban_reason, expires_at')
    .eq('key', key)
    .maybeSingle();

  if (error) return send(res, 500, { ok: false, error: 'Database error' });
  if (!lic) return send(res, 401, { ok: false, error: 'License key tidak valid' });
  if (lic.banned) {
    return send(res, 403, { ok: false, error: 'Key di-ban', reason: lic.ban_reason || '-' });
  }
  if (lic.expires_at && new Date(lic.expires_at) < new Date()) {
    return send(res, 403, { ok: false, error: 'Key sudah kedaluwarsa' });
  }
  if (lic.role !== 'admin') {
    return send(res, 403, { ok: false, error: 'Key ini tidak punya akses ke konsol admin' });
  }

  const token = signToken({ kid: lic.id, role: lic.role });
  return send(res, 200, {
    ok: true,
    token,
    user: { id: lic.id, label: lic.label, role: lic.role, expires_at: lic.expires_at },
  });
}