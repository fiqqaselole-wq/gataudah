-- ============================================================
--  KeyGen Console - schema Supabase
--  Jalankan seluruh file ini di: Supabase > SQL Editor > New query
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- TABEL KEY ----------
-- label & role = "tag" yang bisa kamu atur langsung dari Table Editor Supabase
create table if not exists license_keys (
  id            uuid primary key default gen_random_uuid(),
  key           text not null unique,
  label         text,
  role          text not null default 'user' check (role in ('user', 'admin')),
  max_devices   integer not null default 1 check (max_devices >= 1),
  banned        boolean not null default false,
  ban_reason    text,
  expires_at    timestamptz,
  created_at    timestamptz not null default now(),
  last_used_at  timestamptz
);

-- ---------- TABEL PERANGKAT (HWID) ----------
create table if not exists activations (
  id          uuid primary key default gen_random_uuid(),
  key_id      uuid not null references license_keys(id) on delete cascade,
  hwid        text not null,
  user_agent  text,
  ip          text,
  first_seen  timestamptz not null default now(),
  last_seen   timestamptz not null default now(),
  unique (key_id, hwid)
);

create index if not exists activations_key_idx on activations(key_id);
create index if not exists activations_hwid_idx on activations(hwid);

-- ---------- KEAMANAN ----------
-- Tidak ada policy = anon/public tidak bisa baca/tulis.
-- Hanya SERVICE ROLE (dipakai server API di Vercel) yang bisa akses.
alter table license_keys enable row level security;
alter table activations  enable row level security;

-- ---------- SEED ADMIN PERTAMA ----------
-- GANTI key di bawah dengan key admin kamu sendiri sebelum dipakai!
insert into license_keys (key, label, role, max_devices)
values ('ADMIN-GANTI-INI-1234', 'Owner', 'admin', 5)
on conflict (key) do nothing;
