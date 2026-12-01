// POST /api/admin  Header: Authorization: Bearer <token>
// Body: { "action": "...", ...parameter }
import { db, send, bearer, verifyToken, currentLicense, randomKey, safe } from '../lib/core.js';

export default safe(handler);

async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'Gunakan metode POST' });

  const payload = verifyToken(bearer(req));
  if (!payload) return send(res, 401, { ok: false, error: 'Sesi tidak valid, silakan login ulang' });

  const supa = db();
  const me = await currentLicense(supa, payload.kid);
  if (!me || me.role !== 'admin') return send(res, 403, { ok: false, error: 'Akses ditolak' });

  const body = req.body || {};

  try {
    switch (body.action) {
      case 'list_keys': {
        const { data, error } = await supa
          .from('license_keys')
          .select('*, activations(count)')
          .order('created_at', { ascending: false });
        if (error) throw error;
        const keys = data.map(({ activations, ...k }) => ({
          ...k,
          devices_used: activations?.[0]?.count ?? 0,
        }));
        return send(res, 200, { ok: true, keys });
      }

      case 'list_users': {
        const { data, error } = await supa
          .from('activations')
          .select('id, hwid, ip, user_agent, first_seen, last_seen, license_keys(id, key, label, role)')
          .order('last_seen', { ascending: false });
        if (error) throw error;
        return send(res, 200, { ok: true, users: data });
      }

      case 'create_key': {
        const key = body.mode === 'random'
          ? randomKey()
          : String(body.key || '').trim().toUpperCase();

        if (!/^[A-Z0-9-]{8,64}$/.test(key)) {
          return send(res, 400, { ok: false, error: 'Key harus 8-64 karakter (huruf, angka, dan -)' });
        }

        const maxDevices = Math.min(999, Math.max(1, parseInt(body.max_devices, 10) || 1));
        const role = body.role === 'admin' ? 'admin' : 'user';

        const { data, error } = await supa
          .from('license_keys')
          .insert({
            key,
            label: body.label ? String(body.label).slice(0, 100) : null,
            role,
            max_devices: maxDevices,
            expires_at: body.expires_at || null,
          })
          .select()
          .single();

        if (error?.code === '23505') return send(res, 409, { ok: false, error: 'Key sudah ada' });
        if (error) throw error;
        return send(res, 200, { ok: true, key: data });
      }

      case 'ban': {
        if (body.id === me.id) return send(res, 400, { ok: false, error: 'Tidak bisa mem-ban key sendiri' });
        const { error } = await supa
          .from('license_keys')
          .update({
            banned: !!body.banned,
            ban_reason: body.banned ? (body.reason || null) : null,
          })
          .eq('id', body.id);
        if (error) throw error;
        return send(res, 200, { ok: true });
      }

      case 'reset_hwid': {
        const { error } = await supa.from('activations').delete().eq('key_id', body.id);
        if (error) throw error;
        return send(res, 200, { ok: true });
      }

      case 'delete_device': {
        const { error } = await supa.from('activations').delete().eq('id', body.activation_id);
        if (error) throw error;
        return send(res, 200, { ok: true });
      }

      case 'delete_key': {
        if (body.id === me.id) return send(res, 400, { ok: false, error: 'Tidak bisa menghapus key sendiri' });
        const { error } = await supa.from('license_keys').delete().eq('id', body.id);
        if (error) throw error;
        return send(res, 200, { ok: true });
      }

      case 'delete_all': {
        const { error } = await supa.from('license_keys').delete().neq('id', me.id);
        if (error) throw error;
        return send(res, 200, { ok: true });
      }

      default:
        return send(res, 400, { ok: false, error: 'Action tidak dikenal' });
    }
  } catch (err) {
    return send(res, 500, { ok: false, error: 'Server error', detail: err.message });
  }
}
