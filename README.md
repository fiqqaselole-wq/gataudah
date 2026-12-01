KeyGen Console

Generator & manajemen license key. Frontend statis + API serverless di Vercel, database di Supabase.

Struktur
keygen-site/
├── index.html · style.css · app.js     # frontend (konsol admin, tema biru)
├── api/
│   ├── connect.js                       # POST /connect  -> validasi key + kunci HWID
│   ├── login.js                         # POST /api/login -> login pakai license key
│   ├── me.js                            # GET  /api/me    -> auto-login
│   └── admin.js                         # POST /api/admin -> keys, users, ban, reset, delete
├── lib/core.js                          # helper: supabase, token HMAC, random key
├── supabase/schema.sql                  # tabel + RLS + seed admin
├── supabase/functions.sql               # fungsi activate_device (HWID lock + device limit)
├── vercel.json                          # rewrite /connect -> /api/connect
└── .env.example
Setup
Supabase: buat project baru. Buka SQL Editor, jalankan supabase/schema.sql, lalu supabase/functions.sql.
Ganti key admin di schema.sql (baris ADMIN-GANTI-INI-1234) sebelum dijalankan, atau ubah langsung di Table Editor.
Env: di Vercel > Settings > Environment Variables isi:
SUPABASE_URL
SUPABASE_SERVICE_ROLE_KEY
SESSION_SECRET (min. 32 karakter, contoh: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")
Deploy: vercel --prod atau hubungkan repo ke Vercel.
Tag / role di Supabase

Tabel license_keys punya kolom label (tag bebas) dan role (user / admin), max_devices, banned, expires_at. Semuanya bisa diedit langsung di Supabase Table Editor.

Pemakaian dari aplikasi kamu
bash
curl -X POST https://NAMA-PROJECT.vercel.app/connect \
  -H "Content-Type: application/json" \
  -d '{"key":"XXXX-XXXX-XXXX-XXXX","hwid":"ID-PERANGKAT-UNIK"}'

Respons berhasil (pretty print):

json
{
  "ok": true,
  "message": "Key valid, perangkat terkunci",
  "label": "Pelanggan A",
  "role": "user",
  "max_devices": 2,
  "devices_used": 1,
  "expires_at": null
}

Respons jika batas device tercapai (HTTP 403):

json
{
  "ok": false,
  "error": "Batas device tercapai",
  "max_devices": 2,
  "devices_used": 2
}
Catatan keamanan
SUPABASE_SERVICE_ROLE_KEY hanya ada di server. RLS aktif di semua tabel tanpa policy, jadi akses publik ditolak.
HWID dan device limit dicek di database (activate_device) dengan for update, jadi tidak bisa dilewati lewat request paralel.
Login website hanya untuk key dengan role = admin.
Token sesi ditandatangani HMAC dan diverifikasi ulang (termasuk status ban) di setiap request admin.