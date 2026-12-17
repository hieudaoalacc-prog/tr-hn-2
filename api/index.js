import crypto from 'node:crypto';

const ADMIN_USERNAME = 'admin-moithue';
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

export const config = {
  api: {bodyParser: false},
};

function send(res, status, body, headers = {}) {
  res.status(status);
  for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function getPath(req) {
  return new URL(req.url || '/', 'https://moithue.local').pathname.replace(/\/$/, '') || '/';
}

// Đọc tham số query string (Vercel đã parse sẵn vào req.query).
function queryParam(req, name) {
  const raw = req.query ? req.query[name] : undefined;
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw) && typeof raw[0] === 'string') return raw[0];
  return '';
}

function supabaseConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) throw new Error('Website chưa được kết nối Supabase. Hãy thêm SUPABASE_URL và SUPABASE_SERVICE_ROLE_KEY trong Vercel.');
  return {url, key};
}

async function supabase(path, options = {}) {
  const {url, key} = supabaseConfig();
  const response = await fetch(`${url}${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      ...(options.headers || {}),
    },
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!response.ok) {
    const message = typeof data === 'object' && data?.message ? data.message : `Supabase lỗi (${response.status}).`;
    throw new Error(message);
  }
  return data;
}

async function readBody(req) {
  if (req.body !== undefined) {
    if (Buffer.isBuffer(req.body)) return req.body;
    if (typeof req.body === 'string') return req.body;
    return req.body;
  }
  const parts = [];
  for await (const part of req) parts.push(part);
  return Buffer.concat(parts);
}

async function getMeta(key) {
  const rows = await supabase(`/rest/v1/app_meta?key=eq.${encodeURIComponent(key)}&select=value&limit=1`);
  return rows?.[0]?.value || null;
}

async function setMeta(key, value) {
  await supabase('/rest/v1/app_meta?on_conflict=key', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal'},
    body: JSON.stringify({key, value}),
  });
}

function passwordHash(password, salt) {
  return crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
}

async function sessionSecret() {
  const configured = (process.env.SESSION_SECRET || '').trim();
  if (configured.length >= 32) return configured;
  const existing = await getMeta('session_secret');
  if (existing) return existing;
  const fresh = crypto.randomBytes(32).toString('hex');
  await setMeta('session_secret', fresh);
  return fresh;
}

async function createToken() {
  const secret = await sessionSecret();
  const payload = Buffer.from(JSON.stringify({u: ADMIN_USERNAME, exp: Date.now() + 86400000}), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

async function isAdmin(req) {
  const match = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || '');
  if (!match) return false;
  const [payload, sig] = match[1].split('.');
  if (!payload || !sig) return false;
  const secret = await sessionSecret();
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return data.u === ADMIN_USERNAME && Number(data.exp) > Date.now();
  } catch { return false; }
}

function array(value) { return Array.isArray(value) ? value.map(String) : []; }
function mapRoom(row) {
  return {
    id: row.id, code: row.code, addr: row.addr, dist: row.dist, type: row.type,
    price: Number(row.price), area: row.area, beds: row.beds, wash: row.wash,
    ev: row.ev === 'y' || row.ev === 'n' ? row.ev : '', pet: row.pet === 'y' || row.pet === 'n' ? row.pet : '',
    fur: array(row.fur), ut: array(row.ut), fee: row.fee, desc: row.description,
    imgs: array(row.imgs), vid: row.vid || undefined, ok: row.ok !== false,
    createdAt: Number(row.created_at),
  };
}

function clean(value, max) { return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max); }
function mediaId(value) { return typeof value === 'string' && /^[0-9a-f]{32}$/.test(value); }

const MEDIA_BUCKET = 'room-media';

/**
 * Xoá file ảnh/video trong Supabase Storage.
 * Không ném lỗi: xoá phòng phải thành công dù file ảnh không còn hoặc không xoá được.
 */
async function deleteMediaFiles(ids) {
  const list = array(ids).filter(mediaId);
  if (!list.length) return 0;
  const {url, key} = supabaseConfig();
  let removed = 0;
  await Promise.all(list.map(async (id) => {
    try {
      const response = await fetch(`${url}/storage/v1/object/${MEDIA_BUCKET}/${id}`, {
        method: 'DELETE',
        headers: {apikey: key, Authorization: `Bearer ${key}`},
      });
      if (response.ok || response.status === 404) removed += 1;
    } catch {
      // Bỏ qua: ưu tiên xoá phòng, không để lỗi file chặn việc xoá dữ liệu.
    }
  }));
  return removed;
}

/**
 * Danh sách id media bị gỡ khỏi phòng (xoá phòng, hoặc gỡ ảnh khi sửa phòng)
 * -> những file này phải bị xoá khỏi storage để không rò rỉ dung lượng.
 */
function removedMedia(oldRoom, nextImgs, nextVid) {
  const keep = new Set(array(nextImgs).filter(mediaId));
  const removed = array(oldRoom?.imgs).filter(mediaId).filter((id) => !keep.has(id));
  const oldVid = mediaId(oldRoom?.vid) ? oldRoom.vid : null;
  const nextVidId = mediaId(nextVid) ? nextVid : null;
  if (oldVid && oldVid !== nextVidId) removed.push(oldVid);
  return removed;
}
function roomInput(body) {
  if (!body || typeof body !== 'object') return {error: 'Dữ liệu phòng không hợp lệ.'};
  const code = clean(body.code, 40), addr = clean(body.addr, 240), price = Math.round(Number(body.price) || 0);
  if (!code || !addr) return {error: 'Vui lòng nhập đầy đủ Mã MT và địa chỉ.'};
  if (price < 100000 || price > 1000000000) return {error: 'Giá thuê phải nằm trong khoảng 100.000đ đến 1 tỷ/tháng.'};
  return {data: {
    code, addr, dist: clean(body.dist, 80), type: clean(body.type, 60) || 'Khép kín', price,
    area: clean(body.area, 20), beds: clean(body.beds, 40), wash: clean(body.wash, 60),
    ev: body.ev === 'y' || body.ev === 'n' ? body.ev : '', pet: body.pet === 'y' || body.pet === 'n' ? body.pet : '',
    fur: array(body.fur).map((x) => clean(x, 60)).filter(Boolean).slice(0, 20),
    ut: array(body.ut).map((x) => clean(x, 60)).filter(Boolean).slice(0, 20),
    fee: clean(body.fee, 300), desc: clean(body.desc, 3000),
    imgs: array(body.imgs).filter(mediaId).slice(0, 20), vid: mediaId(body.vid) ? body.vid : null,
    ok: body.ok !== false,
  }};
}

async function rooms(includeUnavailable) {
  const filter = includeUnavailable ? '' : '&ok=eq.true';
  const rows = await supabase(`/rest/v1/rooms?select=*&order=created_at.desc${filter}`);
  return rows.map(mapRoom);
}

function requireAdmin(res, allowed) {
  if (!allowed) { send(res, 401, {error: 'Chưa đăng nhập quản trị.'}); return false; }
  return true;
}

export default async function handler(req, res) {
  try {
    const path = getPath(req);
    const method = req.method || 'GET';

    if (path === '/api/blob' || path.startsWith('/api/blob/')) {
      const id = path === '/api/blob' ? queryParam(req, 'id') : path.split('/').pop();
      if (!mediaId(id)) return send(res, 404, {error: 'Không tìm thấy tệp.'});
      const {url} = supabaseConfig();
      res.writeHead(302, {Location: `${url}/storage/v1/object/public/room-media/${id}`});
      return res.end();
    }

    if (path === '/api/me' && method === 'GET') {
      const configured = Boolean((process.env.ADMIN_PASSCODE || '').trim());
      const saved = configured ? true : Boolean(await getMeta('admin_auth'));
      return send(res, 200, {admin: await isAdmin(req), username: (await isAdmin(req)) ? ADMIN_USERNAME : null, setupRequired: !saved});
    }

    if (path === '/api/setup' && method === 'POST') {
      const body = await readBody(req);
      const data = typeof body === 'object' && !Buffer.isBuffer(body) ? body : JSON.parse(String(body || '{}'));
      if (String(data.u || ADMIN_USERNAME).trim().toLowerCase() !== ADMIN_USERNAME) return send(res, 400, {error: 'Tên tài khoản quản trị không hợp lệ.'});
      const password = String(data.p || '');
      if (password.length < 8 || password.length > 100) return send(res, 400, {error: 'Mật khẩu phải có từ 8 đến 100 ký tự.'});
      if ((process.env.ADMIN_PASSCODE || '').trim() || await getMeta('admin_auth')) return send(res, 409, {error: 'Mật khẩu quản trị đã được thiết lập trước đó.'});
      const salt = crypto.randomBytes(16).toString('hex');
      await setMeta('admin_auth', JSON.stringify({salt, hash: passwordHash(password, salt)}));
      return send(res, 200, {token: await createToken(), admin: true, username: ADMIN_USERNAME});
    }

    if (path === '/api/login' && method === 'POST') {
      const body = await readBody(req);
      const data = typeof body === 'object' && !Buffer.isBuffer(body) ? body : JSON.parse(String(body || '{}'));
      const password = String(data.p || '');
      let valid = String(data.u || '').trim().toLowerCase() === ADMIN_USERNAME;
      const envPassword = (process.env.ADMIN_PASSCODE || '').trim();
      if (envPassword) valid = valid && password.length === envPassword.length && crypto.timingSafeEqual(Buffer.from(password), Buffer.from(envPassword));
      else {
        const saved = await getMeta('admin_auth');
        if (!saved) valid = false;
        else { const auth = JSON.parse(saved); valid = valid && crypto.timingSafeEqual(Buffer.from(passwordHash(password, auth.salt)), Buffer.from(auth.hash)); }
      }
      if (!valid) return send(res, 401, {error: 'Sai tài khoản hoặc mật khẩu.'});
      return send(res, 200, {token: await createToken(), admin: true, username: ADMIN_USERNAME});
    }

    if (path === '/api/logout' && method === 'POST') return send(res, 200, {ok: true});

    if (path === '/api/rooms' && method === 'GET') return send(res, 200, {rooms: await rooms(await isAdmin(req))});
    if (path === '/api/rooms' && method === 'POST') {
      if (!requireAdmin(res, await isAdmin(req))) return;
      const body = await readBody(req); const parsed = roomInput(typeof body === 'object' && !Buffer.isBuffer(body) ? body : JSON.parse(String(body || '{}')));
      if (parsed.error) return send(res, 400, {error: parsed.error});
      const row = {...parsed.data, id: `${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`, description: parsed.data.desc, created_at: Date.now()}; delete row.desc;
      const created = await supabase('/rest/v1/rooms', {method: 'POST', headers: {'Content-Type': 'application/json', Prefer: 'return=representation'}, body: JSON.stringify(row)});
      return send(res, 201, {room: mapRoom(created[0]), rooms: await rooms(true)});
    }

    // Đường dẫn 1 phần: /api/room?id=<id>
    // Dùng đường dẫn 1 phần để chắc chắn tới được function trên mọi
    // cấu hình route của Vercel (route nhiều phần có thể không được đăng ký).
    if (path === '/api/room') {
      if (!requireAdmin(res, await isAdmin(req))) return;
      const id = queryParam(req, 'id');
      if (!id) return send(res, 400, {error: 'Thiếu mã phòng.'});

      if (method === 'GET') {
        const rows = await supabase(
          `/rest/v1/rooms?id=eq.${encodeURIComponent(id)}&select=*&limit=1`,
        );
        if (!rows || !rows[0]) return send(res, 404, {error: 'Không tìm thấy phòng.'});
        return send(res, 200, {room: mapRoom(rows[0])});
      }

      if (method === 'PATCH') {
        const body = await readBody(req);
        const data = typeof body === 'object' && !Buffer.isBuffer(body) ? body : JSON.parse(String(body || '{}'));
        const updated = await supabase(`/rest/v1/rooms?id=eq.${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: {'Content-Type': 'application/json', Prefer: 'return=representation'},
          body: JSON.stringify({ok: Boolean(data.ok)}),
        });
        if (!updated[0]) return send(res, 404, {error: 'Không tìm thấy phòng.'});
        return send(res, 200, {room: mapRoom(updated[0]), rooms: await rooms(true)});
      }

      if (method === 'PUT') {
        const body = await readBody(req);
        const parsed = roomInput(typeof body === 'object' && !Buffer.isBuffer(body) ? body : JSON.parse(String(body || '{}')));
        if (parsed.error) return send(res, 400, {error: parsed.error});
        const previous = await supabase(`/rest/v1/rooms?id=eq.${encodeURIComponent(id)}&select=imgs,vid&limit=1`);
        const row = {...parsed.data, description: parsed.data.desc};
        delete row.desc;
        const updated = await supabase(`/rest/v1/rooms?id=eq.${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: {'Content-Type': 'application/json', Prefer: 'return=representation'},
          body: JSON.stringify(row),
        });
        if (!updated[0]) return send(res, 404, {error: 'Không tìm thấy phòng để cập nhật.'});
        await deleteMediaFiles(removedMedia(previous?.[0], parsed.data.imgs, parsed.data.vid));
        return send(res, 200, {room: mapRoom(updated[0]), rooms: await rooms(true)});
      }

      if (method === 'DELETE') {
        const deleted = await supabase(`/rest/v1/rooms?id=eq.${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: {Prefer: 'return=representation'},
        });
        if (!deleted[0]) return send(res, 404, {error: 'Không tìm thấy phòng để xóa.'});
        await deleteMediaFiles([...array(deleted[0].imgs), deleted[0].vid]);
        return send(res, 200, {rooms: await rooms(true)});
      }

      return send(res, 405, {error: 'Phương thức không được hỗ trợ.'});
    }

    const roomMatch = /^\/api\/rooms\/([^/]+)(?:\/(status))?$/.exec(path);
    if (roomMatch) {
      if (!requireAdmin(res, await isAdmin(req))) return;
      const id = roomMatch[1];
      if (roomMatch[2] === 'status' && method === 'PATCH') {
        const body = await readBody(req); const data = typeof body === 'object' && !Buffer.isBuffer(body) ? body : JSON.parse(String(body || '{}'));
        const updated = await supabase(`/rest/v1/rooms?id=eq.${encodeURIComponent(id)}`, {method: 'PATCH', headers: {'Content-Type': 'application/json', Prefer: 'return=representation'}, body: JSON.stringify({ok: Boolean(data.ok)})});
        if (!updated[0]) return send(res, 404, {error: 'Không tìm thấy phòng.'});
        return send(res, 200, {room: mapRoom(updated[0]), rooms: await rooms(true)});
      }
      if (method === 'PUT') {
        const body = await readBody(req); const parsed = roomInput(typeof body === 'object' && !Buffer.isBuffer(body) ? body : JSON.parse(String(body || '{}')));
        if (parsed.error) return send(res, 400, {error: parsed.error});
        const previous = await supabase(`/rest/v1/rooms?id=eq.${encodeURIComponent(id)}&select=imgs,vid&limit=1`);
        const row = {...parsed.data, description: parsed.data.desc}; delete row.desc;
        const updated = await supabase(`/rest/v1/rooms?id=eq.${encodeURIComponent(id)}`, {method: 'PATCH', headers: {'Content-Type': 'application/json', Prefer: 'return=representation'}, body: JSON.stringify(row)});
        if (!updated[0]) return send(res, 404, {error: 'Không tìm thấy phòng để cập nhật.'});
        await deleteMediaFiles(removedMedia(previous?.[0], parsed.data.imgs, parsed.data.vid));
        return send(res, 200, {room: mapRoom(updated[0]), rooms: await rooms(true)});
      }
      if (method === 'DELETE') {
        const deleted = await supabase(`/rest/v1/rooms?id=eq.${encodeURIComponent(id)}`, {method: 'DELETE', headers: {Prefer: 'return=representation'}});
        if (!deleted[0]) return send(res, 404, {error: 'Không tìm thấy phòng để xóa.'});
        await deleteMediaFiles([...array(deleted[0].imgs), deleted[0].vid]);
        return send(res, 200, {rooms: await rooms(true)});
      }
    }

    if (path === '/api/upload' && method === 'POST') {
      if (!requireAdmin(res, await isAdmin(req))) return;
      const buffer = await readBody(req);
      if (!Buffer.isBuffer(buffer) || !buffer.length) return send(res, 400, {error: 'Không nhận được dữ liệu tệp.'});
      if (buffer.length > MAX_UPLOAD_BYTES) return send(res, 413, {error: 'Tệp vượt quá 4MB. Vui lòng chọn ảnh nhỏ hơn.'});
      const type = String(req.headers['content-type'] || '').split(';')[0];
      if (!['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'].includes(type)) return send(res, 400, {error: 'Chỉ nhận JPG, PNG, WebP, MP4 hoặc WebM.'});
      const id = crypto.randomBytes(16).toString('hex');
      await supabase(`/storage/v1/object/room-media/${id}`, {method: 'POST', headers: {'Content-Type': type, 'x-upsert': 'false'}, body: buffer});
      return send(res, 201, {id, mime: type, size: buffer.length, url: `/api/blob/${id}`});
    }

    return send(res, 404, {error: 'Không tìm thấy API.'});
  } catch (error) {
    return send(res, 500, {error: error instanceof Error ? error.message : 'Lỗi máy chủ.'});
  }
}
