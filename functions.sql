-- ============================================================
--  KeyGen Console - fungsi aktivasi device (HWID lock + device limit)
--  Jalankan SETELAH schema.sql di Supabase > SQL Editor.
--  Pakai "select ... for update" supaya dua device yang login
--  bersamaan tidak bisa melewati batas device.
-- ============================================================

create or replace function activate_device(
  p_key  text,
  p_hwid text,
  p_ip   text default null,
  p_ua   text default null
)
returns json
language plpgsql
security definer
as $$
declare
  lic  license_keys%rowtype;
  act  activations%rowtype;
  cnt  integer;
begin
  -- kunci baris key supaya aktivasi berjalan satu per satu
  select * into lic from license_keys where key = p_key for update;

  if not found then
    return json_build_object('ok', false, 'code', 404, 'error', 'Key tidak ditemukan');
  end if;

  if lic.banned then
    return json_build_object('ok', false, 'code', 403,
      'error', 'Key di-ban', 'reason', coalesce(lic.ban_reason, '-'));
  end if;

  if lic.expires_at is not null and lic.expires_at < now() then
    return json_build_object('ok', false, 'code', 403, 'error', 'Key sudah kedaluwarsa',
      'expires_at', lic.expires_at);
  end if;

  select * into act from activations where key_id = lic.id and hwid = p_hwid;

  if found then
    update activations
       set last_seen = now(), ip = p_ip, user_agent = p_ua
     where id = act.id;
  else
    select count(*) into cnt from activations where key_id = lic.id;

    if cnt >= lic.max_devices then
      return json_build_object('ok', false, 'code', 403,
        'error', 'Batas device tercapai',
        'max_devices', lic.max_devices,
        'devices_used', cnt);
    end if;

    insert into activations (key_id, hwid, ip, user_agent)
    values (lic.id, p_hwid, p_ip, p_ua);
  end if;

  update license_keys set last_used_at = now() where id = lic.id;

  select count(*) into cnt from activations where key_id = lic.id;

  return json_build_object(
    'ok', true,
    'code', 200,
    'message', 'Key valid, perangkat terkunci',
    'label', lic.label,
    'role', lic.role,
    'max_devices', lic.max_devices,
    'devices_used', cnt,
    'expires_at', lic.expires_at
  );
end;
$$;