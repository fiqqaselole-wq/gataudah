// GET /api/me  Header: Authorization: Bearer <token>
// Dipakai untuk auto-login: cek apakah token masih valid.
import { db, send, bearer, verifyToken, currentLicense } from '../lib/core.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return send(res, 405, { ok: false, error: 'Gunakan metode GET' });

  const payload = verifyToken(bearer(req));
  if (!payload) return send(res, 401, { ok: false, error: 'Sesi tidak valid' });

  const lic = await currentLicense(db(), payload.kid);
  if (!lic || lic.role !== 'admin') return send(res, 401, { ok: false, error: 'Sesi sudah dicabut' });

  return send(res, 200, {
    ok: true,
    user: { id: lic.id, label: lic.label, role: lic.role, expires_at: lic.expires_at, max_devices: lic.max_devices },
  });
}