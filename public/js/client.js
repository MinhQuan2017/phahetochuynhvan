/* Nối giao diện với máy chủ Netlify (netlify/functions/api.mjs). */
(() => {
  const POLL_MS = 60000;
  let uid = localStorage.getItem('gp-uid');
  if (!uid) {
    uid = 'v-' + [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem('gp-uid', uid);
  }
  let role = 'guest', data = {}, last = {}, loaded = false;
  const subs = {};

  async function api(path, options = {}) {
    const res = await fetch('/api/' + path, { credentials: 'same-origin', ...options, headers: { 'x-uid': uid, ...options.headers } });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(body.error || 'Máy chủ chưa phản hồi.'), { status: res.status });
    return body;
  }
  const post = (path, body) => api(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

  const snapshot = col => ({ docs: Object.entries(data[col] || {}).map(([id, v]) => ({ id, data: () => structuredClone(v) })) });
  function publish() {
    for (const col in subs) {
      const now = JSON.stringify(data[col] || {});
      if (now !== last[col]) { last[col] = now; subs[col](snapshot(col)); }
    }
  }
  async function refresh() {
    const r = await api('data');
    data = r.data; role = r.role; loaded = true; publish();
  }

  /* hộp đăng nhập */
  function gate(forFamily) {
    document.getElementById('gate')?.remove();
    const d = document.createElement('dialog');
    d.id = 'gate';
    d.innerHTML = `<form><h2>${forFamily ? 'Gia phả nội bộ' : 'Đăng nhập admin'}</h2>
      <label>${forFamily ? 'Mật khẩu của dòng họ' : 'Mật khẩu admin'}<input type="password" id="gate-pw" autocomplete="current-password"></label>
      <p id="gate-err" role="alert"></p><button class="pri">Vào</button> ${forFamily ? '' : '<button type="button" id="gate-x">Hủy</button>'}</form>`;
    document.body.append(d);
    d.showModal();
    if (forFamily) d.addEventListener('cancel', e => e.preventDefault());
    d.querySelector('#gate-x')?.addEventListener('click', () => d.remove());
    d.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault();
      try { await post('login', { password: d.querySelector('#gate-pw').value }); location.reload(); }
      catch (err) { d.querySelector('#gate-err').textContent = err.message; }
    });
  }

  const ready = refresh().catch(err => {
    if (err.status === 401) { gate(true); return new Promise(() => {}); }
  });
  setInterval(() => { if (!document.hidden) refresh().catch(() => {}); }, POLL_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && loaded) refresh().catch(() => {}); });

  async function write(op, path, value) {
    await post('write', { op, path, data: value });
    await refresh();
  }
  const db = {
    doc: path => {
      const [col, id] = path.split('/');
      return {
        get: async () => { await refresh(); const v = data[col]?.[id]; return { exists: !!v, data: () => structuredClone(v) }; },
        set: v => write('set', path, v),
        update: v => write('update', path, v),
        delete: () => write('delete', path),
      };
    },
    collection: col => ({
      onSnapshot(next, error) {
        subs[col] = next;
        if (!loaded) return error?.(new Error('offline'));
        last[col] = JSON.stringify(data[col] || {});
        next(snapshot(col));
      },
    }),
  };
  const assets = {
    upload: blob => api('upload', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: blob }),
  };
  const downloads = {
    async save({ filename, data: content }) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(content instanceof Blob ? content : new Blob([content]));
      a.download = filename;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    },
  };
  const user = { canEdit: async () => role === 'admin', id: async () => (role === 'admin' ? 'admin' : uid) };

  window.claude = {
    async use(name) {
      await ready;
      return { db, user, downloads, assets: role === 'admin' ? assets : null }[name] ?? null;
    },
  };
  window.GP = {
    login: () => gate(false),
    logout: async () => { await post('logout', {}); location.reload(); },
    restore: async file => { await post('restore', JSON.parse(await file.text())); await refresh(); },
  };
})();
