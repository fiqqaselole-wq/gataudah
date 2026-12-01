// ===== KeyGen Console - frontend =====
const app = document.getElementById('app');
const state = { token: null, user: null, tab: 'keys', keys: [] };

// ---------- ICONS ----------
const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  key:     svg('<circle cx="8" cy="15" r="4"/><path d="M10.85 12.15 19 4M18 5l2 2M15 8l2 2"/>'),
  keys:    svg('<rect x="3" y="11" width="18" height="10" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'),
  users:   svg('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>'),
  gen:     svg('<path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>'),
  profile: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a7 7 0 0 1 14 0v1"/>'),
  logout:  svg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>'),
  ban:     svg('<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>'),
  reset:   svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),
  trash:   svg('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>'),
  copy:    svg('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
  eye:     svg('<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>'),
  plus:    svg('<path d="M12 5v14M5 12h14"/>'),
  shield:  svg('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'),
  device:  svg('<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>'),
  refresh: svg('<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5M3 12A9 9 0 0 1 18.5 5.8L21 8"/><path d="M21 3v5h-5"/>'),
};

// ---------- HELPERS ----------
const $ = (s) => document.querySelector(s);
const $main = () => document.getElementById('main');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mask = (k) => (k.length > 8 ? `${k.slice(0, 4)}••••••••${k.slice(-4)}` : '••••••••');
const fmt = (d) => (d ? new Date(d).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' }) : '-');
const isExpired = (d) => d && new Date(d) < new Date();

function toast(msg, type = 'ok') {
  const el = document.createElement('div');
  el.className = `toast ${type === 'err' ? 'err' : ''}`;
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2800);
}

async function api(path, body) {
  const res = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    // Server tidak membalas JSON: biasanya API tidak jalan (dibuka sebagai file statis / live server)
    const hint = res.status === 404
      ? 'Endpoint API tidak ditemukan. Jalankan lewat "vercel dev" atau deploy ke Vercel, jangan buka index.html langsung.'
      : `Server membalas bukan JSON (HTTP ${res.status}). Cek Logs di Vercel dan pastikan env SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SESSION_SECRET sudah diisi.`;
    throw new Error(hint);
  }
  if (!res.ok || data.ok === false) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

const admin = (payload, okMsg) =>
  api('/api/admin', payload).then(() => okMsg && toast(okMsg));

function saveSession(token, remember) {
  clearSession();
  (remember ? localStorage : sessionStorage).setItem('kg_token', token);
  state.token = token;
}
function clearSession() {
  localStorage.removeItem('kg_token');
  sessionStorage.removeItem('kg_token');
  state.token = null;
  state.user = null;
}

// ---------- LOGIN ----------
function renderLogin(msg = '') {
  app.innerHTML = `
    <div class="login-wrap">
      <form class="login-card" id="loginForm" autocomplete="off">
        <div class="brand-big">${I.key}</div>
        <h1>KeyGen Console</h1>
        <p>Masuk menggunakan license key admin</p>
        <label>License Key
          <input class="input input-key" id="lk" placeholder="XXXX-XXXX-XXXX-XXXX" required>
        </label>
        <label class="check"><input type="checkbox" id="remember" checked> Simpan login otomatis</label>
        <button class="btn primary" type="submit">${I.shield} Masuk</button>
        <div class="err" id="loginErr">${esc(msg)}</div>
      </form>
    </div>`;

  $('#loginForm').onsubmit = async (e) => {
    e.preventDefault();
    const key = $('#lk').value.trim();
    const remember = $('#remember').checked;
    $('#loginErr').textContent = 'Memeriksa key…';
    try {
      const { token, user } = await api('/api/login', { key });
      saveSession(token, remember);
      state.user = user;
      state.tab = 'keys';
      renderShell();
      toast(`Selamat datang, ${user.label || 'Admin'} 👋`);
    } catch (err) {
      $('#loginErr').textContent = err.message;
    }
  };
}

// ---------- SHELL (sidebar + main) ----------
function renderShell() {
  const mid = [
    ['keys', 'Keys', I.keys],
    ['users', 'Users', I.users],
    ['gen', 'Generator', I.gen],
  ];
  app.innerHTML = `
    <div class="layout">
      <aside class="sidebar">
        <div class="brand">${I.key}<span>KeyGen</span></div>
        <nav class="nav mid">
          ${mid.map(([id, label, ic]) => `
            <button class="nav-item ${state.tab === id ? 'active' : ''}" data-tab="${id}">${ic}<span>${label}</span></button>`).join('')}
        </nav>
        <div class="nav bottom">
          <button class="nav-item ${state.tab === 'profile' ? 'active' : ''}" data-tab="profile">${I.profile}<span>Profil</span></button>
          <button class="nav-item danger" id="logoutBtn">${I.logout}<span>Logout</span></button>
        </div>
      </aside>
      <main class="main" id="main"></main>
    </div>`;
  renderTab();
}

async function renderTab() {
  $main().innerHTML = '<div class="loading">Memuat…</div>';
  try {
    if (state.tab === 'keys') return await renderKeys();
    if (state.tab === 'users') return await renderUsers();
    if (state.tab === 'gen') return renderGenerator();
    if (state.tab === 'profile') return await renderProfile();
  } catch (err) {
    $main().innerHTML = `<div class="card"><h3>Gagal memuat</h3><p class="muted">${esc(err.message)}</p></div>`;
  }
}

const header = (title, sub, actions = '') => `
  <div class="header">
    <div><h2>${title}</h2><p>${sub}</p></div>
    <div class="actions">${actions}</div>
  </div>`;

// ---------- TAB: KEYS ----------
function keyRow(k) {
  const status = k.banned
    ? '<span class="badge red">Banned</span>'
    : isExpired(k.expires_at)
      ? '<span class="badge amber">Expired</span>'
      : '<span class="badge green">Aktif</span>';
  const pct = Math.min(100, Math.round((k.devices_used / k.max_devices) * 100));
  return `
    <tr>
      <td><b>${esc(k.label || '-')}</b><div class="muted">${esc(k.role)} · dibuat ${fmt(k.created_at)}</div></td>
      <td>
        <code class="keyval" data-full="${esc(k.key)}">${mask(k.key)}</code>
        <button class="icon-btn" data-act="reveal" title="Tampilkan">${I.eye}</button>
        <button class="icon-btn" data-act="copy" data-key="${esc(k.key)}" title="Salin">${I.copy}</button>
      </td>
      <td><div class="bar"><span style="width:${pct}%"></span></div><small class="muted">${k.devices_used} / ${k.max_devices} device</small></td>
      <td>${status}</td>
      <td>${k.expires_at ? fmt(k.expires_at) : '<span class="muted">Tidak ada</span>'}</td>
      <td class="actions">
        <button class="btn sm" data-act="ban" data-id="${k.id}" data-banned="${k.banned}">${I.ban} ${k.banned ? 'Unban' : 'Ban'}</button>
        <button class="btn sm" data-act="reset" data-id="${k.id}">${I.reset} Reset HWID</button>
        <button class="btn sm danger" data-act="delete" data-id="${k.id}">${I.trash} Hapus</button>
      </td>
    </tr>`;
}

function keyRows(list) {
  if (!list.length) return `<tr><td colspan="6" class="muted" style="text-align:center;padding:30px">Belum ada key.</td></tr>`;
  return list.map(keyRow).join('');
}

async function renderKeys() {
  const { keys } = await api('/api/admin', { action: 'list_keys' });
  state.keys = keys;
  $main().innerHTML = header(
    'Keys',
    'Lihat, ban, reset HWID, dan hapus license key',
    `<button class="btn" data-tab="gen">${I.plus} Buat Key</button>
     <button class="btn danger" data-act="delete_all">${I.trash} Hapus Semua Key</button>`
  ) + `
    <div class="card">
      <div class="toolbar">
        <input class="input" id="search" placeholder="Cari label / key…">
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Label / Role</th><th>Key</th><th>Device</th><th>Status</th><th>Kedaluwarsa</th><th>Aksi</th></tr></thead>
          <tbody id="keyBody">${keyRows(keys)}</tbody>
        </table>
      </div>
    </div>`;

  $('#search').oninput = (e) => {
    const q = e.target.value.toLowerCase();
    $('#keyBody').innerHTML = keyRows(
      state.keys.filter((k) => (k.label || '').toLowerCase().includes(q) || k.key.toLowerCase().includes(q))
    );
  };
}

// ---------- TAB: USERS (perangkat yang memakai key) ----------
async function renderUsers() {
  const { users } = await api('/api/admin', { action: 'list_users' });
  const rows = users.length
    ? users.map((u) => `
      <tr>
        <td><b>${esc(u.license_keys?.label || '-')}</b><div class="muted">${esc(u.license_keys?.role || '')}</div></td>
        <td><code class="keyval">${mask(u.license_keys?.key || '')}</code></td>
        <td><code>${esc((u.hwid || '').slice(0, 18))}${u.hwid?.length > 18 ? '…' : ''}</code></td>
        <td>${esc(u.ip || '-')}</td>
        <td class="muted" style="max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(u.user_agent || '-')}</td>
        <td>${fmt(u.first_seen)}</td>
        <td>${fmt(u.last_seen)}</td>
        <td class="actions"><button class="btn sm danger" data-act="delete_device" data-id="${u.id}">${I.trash} Putuskan</button></td>
      </tr>`).join('')
    : `<tr><td colspan="8" class="muted" style="text-align:center;padding:30px">Belum ada perangkat yang terkunci.</td></tr>`;

  $main().innerHTML = header('Users', 'Perangkat (HWID) yang sedang memakai key') + `
    <div class="card">
      <h3>${I.device} Daftar Perangkat</h3>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Key Label</th><th>Key</th><th>HWID</th><th>IP</th><th>User Agent</th><th>Pertama</th><th>Terakhir</th><th>Aksi</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>`;
}

// ---------- TAB: GENERATOR ----------
function renderGenerator() {
  $main().innerHTML = header('Generator', 'Buat license key random atau custom') + `
    <div class="card">
      <h3>${I.gen} Buat Key Baru</h3>
      <form id="genForm" autocomplete="off">
        <div class="modes">
          <label class="mode active" data-mode="random"><input type="radio" name="mode" value="random" checked> Random Key</label>
          <label class="mode" data-mode="custom"><input type="radio" name="mode" value="custom"> Custom Key</label>
        </div>
        <div class="grid-2">
          <div class="field" id="customField" style="display:none">
            <label>Custom Key (8-64 karakter)<input class="input input-key" id="ck" placeholder="MYKEY-2026"></label>
          </div>
          <div class="field"><label>Label / Tag<input class="input" id="gl" placeholder="Pelanggan A"></label></div>
          <div class="field"><label>Role
            <select class="select" id="gr"><option value="user">user</option><option value="admin">admin</option></select></label></div>
          <div class="field"><label>Batas Device<input class="input" id="gd" type="number" min="1" max="999" value="1"></label></div>
          <div class="field"><label>Kedaluwarsa (opsional)<input class="input" id="ge" type="datetime-local"></label></div>
        </div>
        <div style="margin-top:18px"><button class="btn primary" type="submit">${I.plus} Generate</button></div>
      </form>
      <div id="genResult"></div>
    </div>`;

  document.querySelectorAll('.mode').forEach((m) => {
    m.onclick = () => {
      document.querySelectorAll('.mode').forEach((x) => x.classList.toggle('active', x === m));
      const custom = m.dataset.mode === 'custom';
      m.querySelector('input').checked = true;
      $('#customField').style.display = custom ? 'block' : 'none';
    };
  });

  $('#genForm').onsubmit = async (e) => {
    e.preventDefault();
    const mode = document.querySelector('input[name="mode"]:checked').value;
    const expires = $('#ge').value ? new Date($('#ge').value).toISOString() : null;
    try {
      const { key } = await api('/api/admin', {
        action: 'create_key',
        mode,
        key: $('#ck').value,
        label: $('#gl').value,
        role: $('#gr').value,
        max_devices: $('#gd').value,
        expires_at: expires,
      });
      $('#genResult').innerHTML = `
        <div class="result">
          <div><div class="muted">Key baru</div><code>${esc(key.key)}</code></div>
          <button class="btn" id="copyNew">${I.copy} Salin</button>
        </div>
        <div class="pretty">${esc(JSON.stringify({ ok: true, key }, null, 2))}</div>`;
      $('#copyNew').onclick = () => navigator.clipboard.writeText(key.key).then(() => toast('Key disalin'));
      toast('Key berhasil dibuat');
    } catch (err) {
      toast(err.message, 'err');
    }
  };
}

// ---------- TAB: PROFILE ----------
async function renderProfile() {
  const { keys } = await api('/api/admin', { action: 'list_keys' });
  const u = state.user || {};
  const total = keys.length;
  const banned = keys.filter((k) => k.banned).length;
  const devices = keys.reduce((s, k) => s + k.devices_used, 0);

  $main().innerHTML = header('Profil', 'Informasi akun admin kamu') + `
    <div class="stats">
      <div class="stat"><div class="label">Total Key</div><div class="value">${total}</div></div>
      <div class="stat"><div class="label">Key Banned</div><div class="value">${banned}</div></div>
      <div class="stat"><div class="label">Device Terkunci</div><div class="value">${devices}</div></div>
    </div>
    <div class="card">
      <div class="profile-head">
        <div class="avatar">${I.profile}</div>
        <div>
          <h3 style="margin:0">${esc(u.label || 'Admin')}</h3>
          <span class="badge blue">${esc(u.role || 'admin')}</span>
        </div>
      </div>
      <div style="margin-top:22px" class="kv">
        <div>Label</div><div>${esc(u.label || '-')}</div>
        <div>Role</div><div>${esc(u.role || '-')}</div>
        <div>Berlaku sampai</div><div>${u.expires_at ? fmt(u.expires_at) : 'Tidak ada batas'}</div>
        <div>Sesi</div><div>${localStorage.getItem('kg_token') ? 'Login otomatis aktif' : 'Hanya selama tab terbuka'}</div>
      </div>
    </div>`;
}

// ---------- LOGOUT ----------
function logout() {
  clearSession();
  state.tab = 'keys';
  renderLogin();
  toast('Kamu sudah logout');
}

// ---------- EVENTS ----------
document.addEventListener('click', async (e) => {
  const tabBtn = e.target.closest('[data-tab]');
  if (tabBtn) {
    state.tab = tabBtn.dataset.tab;
    if (state.user) renderShell();
    return;
  }
  if (e.target.closest('#logoutBtn')) return logout();

  const b = e.target.closest('[data-act]');
  if (!b) return;
  const { act, id } = b.dataset;

  try {
    switch (act) {
      case 'reveal': {
        const code = b.parentElement.querySelector('code');
        code.textContent = code.textContent.includes('•') ? code.dataset.full : mask(code.dataset.full);
        return;
      }
      case 'copy':
        await navigator.clipboard.writeText(b.dataset.key);
        return toast('Key disalin');
      case 'ban': {
        const banned = b.dataset.banned !== 'true';
        let reason = null;
        if (banned) {
          reason = prompt('Alasan ban (opsional):');
          if (reason === null) return;
        } else if (!confirm('Unban key ini?')) return;
        await admin({ action: 'ban', id, banned, reason }, banned ? 'Key di-ban' : 'Key di-unban');
        break;
      }
      case 'reset':
        if (!confirm('Reset semua HWID key ini? Semua perangkat akan dilepas.')) return;
        await admin({ action: 'reset_hwid', id }, 'HWID berhasil direset');
        break;
      case 'delete':
        if (!confirm('Hapus key ini beserta semua perangkatnya?')) return;
        await admin({ action: 'delete_key', id }, 'Key dihapus');
        break;
      case 'delete_all':
        if (!confirm('HAPUS SEMUA KEY (kecuali key admin kamu)? Tidak bisa dibatalkan.')) return;
        await admin({ action: 'delete_all' }, 'Semua key dihapus');
        break;
      case 'delete_device':
        if (!confirm('Putuskan perangkat ini dari key-nya?')) return;
        await admin({ action: 'delete_device', activation_id: id }, 'Perangkat diputuskan');
        break;
      default:
        return;
    }
    await renderTab();
  } catch (err) {
    if (/Sesi/.test(err.message)) {
      clearSession();
      return renderLogin('Sesi habis, silakan login ulang');
    }
    toast(err.message, 'err');
  }
});

// ---------- INIT (auto-login) ----------
async function init() {
  state.token = localStorage.getItem('kg_token') || sessionStorage.getItem('kg_token');
  if (!state.token) return renderLogin();
  try {
    const { user } = await api('/api/me');
    state.user = user;
    renderShell();
  } catch {
    clearSession();
    renderLogin('Sesi tidak valid, silakan login ulang');
  }
}

init();