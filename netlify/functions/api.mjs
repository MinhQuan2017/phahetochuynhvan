/* Máy chủ của gia phả: lưu dữ liệu và ảnh bằng Netlify Blobs, phân quyền bằng mật khẩu. */
import { getStore } from '@netlify/blobs';
import { createHmac, createHash, timingSafeEqual, randomUUID } from 'node:crypto';
import seed from '../../data/seed.json' with { type: 'json' };

export const config = { path: ['/api/*', '/_blob/*'] };

const COLLECTIONS = ['people', 'posts', 'contacts', 'settings', 'requests'];
const DAYS = 30;
const env = k => globalThis.Netlify?.env.get(k) ?? process.env[k] ?? '';
const store = name => getStore({ name, consistency: 'strong' });
const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
const fail = (error, status = 400) => Object.assign(new Error(error), { status });

const secret = () => `${env('ADMIN_PASSWORD')}\n${env('FAMILY_PASSWORD')}`;
const sign = text => createHmac('sha256', secret()).update(text).digest('hex');
const same = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

function roleOf(req) {
  const token = /(?:^|;\s*)gp=([^;]+)/.exec(req.headers.get('cookie') || '')?.[1];
  if (token) {
    const [role, exp, mac] = token.split('.');
    if (mac && +exp > Date.now() && same(mac, sign(`${role}.${exp}`))) return role;
  }
  return 'guest';
}
const cookie = (req, value, maxAge) =>
  `gp=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${new URL(req.url).protocol === 'https:' ? '; Secure' : ''}`;

/* Mỗi nhóm dữ liệu là một tệp JSON. */
async function read(col) {
  const s = store('giapha');
  const found = await s.getWithMetadata(col, { type: 'json' });
  if (found) return found;
  const first = seed[col] || {};
  await s.setJSON(col, first, { onlyIfNew: true });
  return (await s.getWithMetadata(col, { type: 'json' })) ?? { data: first };
}
/* Ghi có kiểm tra phiên bản, để hai người lưu cùng lúc không đè mất nhau. */
async function change(col, fn) {
  for (let i = 0; i < 8; i++) {
    const { data, etag } = await read(col);
    const next = structuredClone(data);
    fn(next);
    const result = await store('giapha').setJSON(col, next, etag ? { onlyIfMatch: etag } : {});
    if (result?.modified !== false) return;
    await new Promise(r => setTimeout(r, 50 + Math.random() * 200));
  }
  throw fail('Nhiều người đang lưu cùng lúc. Hãy thử lại.', 409);
}

const isObject = v => v && typeof v === 'object' && !Array.isArray(v);
const validId = id => /^[\w-]{1,80}$/.test(id) && !['__proto__', 'constructor', 'prototype'].includes(id);

/* Khách chỉ được gửi đề nghị vào hồ sơ của chính họ, và không tự duyệt được. */
async function guestRequest(uid, op, id, value) {
  if (op === 'delete' || id !== uid || !/^v-[a-f0-9]{32}$/.test(uid)) throw fail('Bạn không có quyền này.', 403);
  if (!isObject(value?.items) || JSON.stringify(value).length > 30000) throw fail('Đề nghị không hợp lệ.');
  await change('requests', all => {
    if (!all[uid] && Object.keys(all).length >= 500) throw fail('Hàng chờ đã đầy.', 429);
    const items = { ...all[uid]?.items };
    for (const [rid, item] of Object.entries(value.items)) {
      if (!validId(rid) || !isObject(item)) throw fail('Đề nghị không hợp lệ.');
      if (items[rid]) continue;
      items[rid] = { ...item, status: 'pending' };
    }
    if (Object.keys(items).length > 40) throw fail('Bạn đã gửi quá nhiều đề nghị.', 429);
    all[uid] = { items };
  });
}

async function handle(req) {
  const url = new URL(req.url);
  const role = roleOf(req);
  const uid = req.headers.get('x-uid') || '';
  const locked = !!env('FAMILY_PASSWORD') && role === 'guest';

  if (url.pathname.startsWith('/_blob/')) {
    if (locked) throw fail('Cần đăng nhập.', 401);
    const file = await store('giapha-anh').get(url.pathname.slice(7), { type: 'arrayBuffer' });
    if (!file) return new Response('Không có ảnh', { status: 404 });
    return new Response(file, { headers: { 'content-type': 'image/jpeg', 'x-content-type-options': 'nosniff', 'cache-control': 'private, max-age=86400' } });
  }

  const route = url.pathname.replace('/api/', '');
  if (req.method === 'GET' && route === 'data') {
    if (locked) throw fail('Cần đăng nhập.', 401);
    const data = {};
    await Promise.all(COLLECTIONS.map(async col => { data[col] = (await read(col)).data; }));
    if (role !== 'admin') {
      data.contacts = {};
      data.requests = data.requests[uid] ? { [uid]: data.requests[uid] } : {};
    }
    return json({ role, data });
  }
  if (req.method !== 'POST') throw fail('Không tìm thấy.', 404);
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== url.host) throw fail('Nguồn không hợp lệ.', 403);

  if (route === 'login') {
    const { password = '' } = await req.json();
    if (!env('ADMIN_PASSWORD')) throw fail('Chưa đặt biến ADMIN_PASSWORD trên Netlify.', 500);
    const who = same(password, env('ADMIN_PASSWORD')) ? 'admin'
      : env('FAMILY_PASSWORD') && same(password, env('FAMILY_PASSWORD')) ? 'family' : null;
    if (!who) { await new Promise(r => setTimeout(r, 1500)); throw fail('Mật khẩu chưa đúng.', 401); }
    const exp = Date.now() + DAYS * 864e5;
    return json({ role: who }, 200, { 'set-cookie': cookie(req, `${who}.${exp}.${sign(`${who}.${exp}`)}`, DAYS * 86400) });
  }
  if (route === 'logout') return json({}, 200, { 'set-cookie': cookie(req, '', 0) });
  if (locked) throw fail('Cần đăng nhập.', 401);

  if (route === 'write') {
    const { op, path = '', data } = await req.json();
    const [col, id, extra] = String(path).split('/');
    if (!COLLECTIONS.includes(col) || !validId(id) || extra || !['set', 'update', 'delete'].includes(op)) throw fail('Yêu cầu không hợp lệ.');
    if (role !== 'admin') {
      if (col !== 'requests') throw fail('Chỉ admin được sửa.', 403);
      await guestRequest(uid, op, id, data);
      return json({});
    }
    if (op !== 'delete' && !isObject(data)) throw fail('Dữ liệu không hợp lệ.');
    await change(col, all => {
      if (op === 'delete') delete all[id];
      else if (op === 'set') all[id] = data;
      else if (col === 'requests') all[id] = { items: { ...all[id]?.items, ...data.items } };
      else all[id] = { ...all[id], ...data };
    });
    return json({});
  }

  if (role !== 'admin') throw fail('Chỉ admin được làm việc này.', 403);

  if (route === 'upload') {
    const bytes = new Uint8Array(await req.arrayBuffer());
    if (bytes.length > 4e6 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw fail('Ảnh không hợp lệ hoặc quá lớn.');
    const id = 'img-' + randomUUID();
    await store('giapha-anh').set(id, bytes.buffer);
    return json({ id });
  }
  if (route === 'restore') {
    const backup = await req.json();
    if (!isObject(backup?.people)) throw fail('Đây không phải tệp sao lưu gia phả.');
    const keep = {};
    for (const col of ['people', 'contacts', 'posts', 'settings']) keep[col] = (await read(col)).data;
    await store('giapha').setJSON('truoc-khi-khoi-phuc', keep);
    /* ảnh tải lên ở bản Claude không chuyển theo được */
    const ok = v => (String(v).startsWith('img-') ? v : '');
    for (const p of Object.values(backup.people)) { p.photo = ok(p.photo); p.gravePhoto = ok(p.gravePhoto); }
    for (const p of Object.values(backup.posts || {})) p.photos = (p.photos || []).filter(ok);
    if (backup.settings?.bg) backup.settings.bg.photo = ok(backup.settings.bg.photo);
    for (const col of ['people', 'contacts', 'posts', 'settings']) {
      if (isObject(backup[col])) await store('giapha').setJSON(col, backup[col]);
    }
    return json({});
  }
  throw fail('Không tìm thấy.', 404);
}

export default async req => {
  try { return await handle(req); }
  catch (e) {
    if (!e.status) console.error(e);
    return json({ error: e.status ? e.message : 'Máy chủ gặp lỗi. Thử lại sau.' }, e.status || 500);
  }
};
