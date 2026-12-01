// POST /connect  (rewrite Vercel: /connect -> /api/connect)
// Body JSON: { "key": "XXXX-XXXX-XXXX-XXXX", "hwid": "ID-PERANGKAT-UNIK" }
// Aplikasi kamu memanggil endpoint ini untuk memvalidasi key + mengunci HWID.
import { db, send, clientIp, safe } from '../lib/core.js';

export default safe(handler);

async function handler(req, res) {
  if (req.method !== 'POST') {
    return send(res, 405, { ok: false, code: 405, error: 'Gunakan metode POST' });
  }

  const key = String(req.body?.key || '').trim().toUpperCase();
  const hwid = String(req.body?.hwid || '').trim();

  if (!key || !hwid) {
    return send(res, 400, { ok: false, code: 400, error: 'Field "key" dan "hwid" wajib diisi' });
  }
  if (hwid.length > 255) {
    return send(res, 400, { ok: false, code: 400, error: 'HWID terlalu panjang' });
  }

  const { data, error } = await db().rpc('activate_device', {
    p_key: key,
    p_hwid: hwid,
    p_ip: clientIp(req),
    p_ua: String(req.headers['user-agent'] || '').slice(0, 255),
  });

  if (error) {
    return send(res, 500, { ok: false, code: 500, error: 'Database error', detail: error.message });
  }

  const { code, ...rest } = data;
  return send(res, code, rest);
}
