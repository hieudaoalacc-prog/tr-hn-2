import 'dotenv/config';
import express, {type NextFunction, type Request, type Response} from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  ADMIN_USERNAME,
  INITIAL_ROOMS,
  isValidMediaRef,
  type Room,
  type RoomInput,
} from './src/types/room.ts';

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const ROOMS_FILE = path.join(DATA_DIR, 'rooms.json');
const AUTH_FILE = path.join(DATA_DIR, 'auth.json');
const UPLOAD_INDEX_FILE = path.join(UPLOADS_DIR, 'index.json');

fs.mkdirSync(UPLOADS_DIR, {recursive: true});

interface StoredAuth {
  username: string;
  salt: string;
  hash: string;
}

interface UploadMeta {
  id: string;
  filename: string;
  mime: string;
  size: number;
  createdAt: number;
}

interface SessionRecord {
  username: string;
  expiresAt: number;
}

const sessions = new Map<string, SessionRecord>();
const loginFailures = new Map<string, {count: number; lockUntil: number}>();

function ensureRoomsFile(): Room[] {
  if (!fs.existsSync(ROOMS_FILE)) {
    fs.writeFileSync(ROOMS_FILE, JSON.stringify({rooms: INITIAL_ROOMS}, null, 2), 'utf8');
    return INITIAL_ROOMS;
  }
  try {
    const raw = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8'));
    if (Array.isArray(raw?.rooms)) {
      return raw.rooms;
    }
  } catch {
    // Fall back to initial seed if corrupted
  }
  fs.writeFileSync(ROOMS_FILE, JSON.stringify({rooms: INITIAL_ROOMS}, null, 2), 'utf8');
  return INITIAL_ROOMS;
}

function writeRooms(rooms: Room[]): void {
  const tempPath = `${ROOMS_FILE}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify({rooms}, null, 2), 'utf8');
  fs.renameSync(tempPath, ROOMS_FILE);
}

function readUploadIndex(): Record<string, UploadMeta> {
  if (!fs.existsSync(UPLOAD_INDEX_FILE)) {
    return {};
  }
  try {
    return JSON.parse(fs.readFileSync(UPLOAD_INDEX_FILE, 'utf8')) || {};
  } catch {
    return {};
  }
}

function writeUploadIndex(index: Record<string, UploadMeta>): void {
  const tempPath = `${UPLOAD_INDEX_FILE}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(index, null, 2), 'utf8');
  fs.renameSync(tempPath, UPLOAD_INDEX_FILE);
}

/**
 * Xoá file ảnh/video trong thư mục uploads (và dọn index).
 * Không ném lỗi: xoá phòng phải thành công dù file ảnh không còn.
 */
function deleteUploadFiles(ids: string[]): number {
  const index = readUploadIndex();
  let removed = 0;
  for (const id of ids) {
    const meta = index[id];
    if (!meta) continue;
    try {
      const targetPath = path.resolve(UPLOADS_DIR, meta.filename);
      if (targetPath.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(targetPath)) {
        fs.unlinkSync(targetPath);
      }
    } catch {
      // Bỏ qua: ưu tiên xoá phòng, không để lỗi file chặn việc xoá dữ liệu.
    }
    delete index[id];
    removed += 1;
  }
  if (removed > 0) writeUploadIndex(index);
  return removed;
}

/**
 * Danh sách id media bị gỡ khỏi phòng (xoá phòng, hoặc gỡ ảnh khi sửa phòng)
 * -> những file này phải bị xoá để không rò rỉ dung lượng.
 */
function removedMedia(oldRoom: Room | undefined, nextImgs?: string[], nextVid?: string | null): string[] {
  const keep = new Set((nextImgs || []).map(String));
  const removed = (oldRoom?.imgs || []).map(String).filter((id) => !keep.has(id));
  const oldVid = oldRoom?.vid ? String(oldRoom.vid) : null;
  const nextVidId = nextVid ? String(nextVid) : null;
  if (oldVid && oldVid !== nextVidId) removed.push(oldVid);
  return removed;
}

function readStoredAuth(): StoredAuth | null {
  if (!fs.existsSync(AUTH_FILE)) {
    return null;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf8'));
    if (parsed?.username && parsed?.salt && parsed?.hash) {
      return parsed as StoredAuth;
    }
  } catch {
    return null;
  }
  return null;
}

function getEnvPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function timingSafeEqualString(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function verifyAdminPassword(password: string): boolean {
  const envPasscode = getEnvPasscode();
  if (envPasscode.length > 0) {
    return timingSafeEqualString(password, envPasscode);
  }
  const stored = readStoredAuth();
  if (!stored) return false;
  const candidateHash = hashPassword(password, stored.salt);
  return timingSafeEqualString(candidateHash, stored.hash);
}

function createSession(username: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, {
    username,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
  });
  return token;
}

function getSessionFromReq(req: Request): SessionRecord | null {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  const rec = sessions.get(token);
  if (!rec) return null;
  if (Date.now() > rec.expiresAt) {
    sessions.delete(token);
    return null;
  }
  return rec;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const session = getSessionFromReq(req);
  if (!session) {
    res.status(401).json({error: 'Chưa đăng nhập quản trị.'});
    return;
  }
  next();
}

function cleanText(val: unknown, maxLen: number): string {
  return String(val ?? '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function cleanStringArray(val: unknown, maxItems = 30): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => cleanText(item, 60))
    .filter(Boolean)
    .slice(0, maxItems);
}

function sanitizeRoomInput(body: unknown): {ok: true; data: RoomInput} | {ok: false; error: string} {
  if (!body || typeof body !== 'object') {
    return {ok: false, error: 'Dữ liệu phòng không hợp lệ.'};
  }
  const b = body as Record<string, unknown>;
  const code = cleanText(b.code, 40);
  const addr = cleanText(b.addr, 240);
  const dist = cleanText(b.dist, 80);
  const type = cleanText(b.type, 60);
  const price = Math.round(Number(b.price) || 0);
  const area = cleanText(b.area, 20);
  const beds = cleanText(b.beds, 40);
  const wash = cleanText(b.wash, 60);
  const ev = b.ev === 'y' || b.ev === 'n' ? b.ev : '';
  const pet = b.pet === 'y' || b.pet === 'n' ? b.pet : '';
  const fur = cleanStringArray(b.fur, 20);
  const ut = cleanStringArray(b.ut, 20);
  const fee = cleanText(b.fee, 300);
  const desc = cleanText(b.desc, 3000);
  const imgs = Array.isArray(b.imgs)
    ? b.imgs.filter((x): x is string => typeof x === 'string' && isValidMediaRef(x)).slice(0, 20)
    : [];
  const vid = typeof b.vid === 'string' && isValidMediaRef(b.vid) ? b.vid : undefined;
  const ok = b.ok !== false;

  if (!code || !addr) {
    return {ok: false, error: 'Vui lòng nhập đầy đủ Mã MT và địa chỉ.'};
  }
  if (price < 100_000 || price > 1_000_000_000) {
    return {ok: false, error: 'Giá thuê phải nằm trong khoảng 100.000đ đến 1 tỷ/tháng.'};
  }

  return {
    ok: true,
    data: {
      code,
      addr,
      dist,
      type: type || 'Khép kín',
      price,
      area,
      beds,
      wash,
      ev,
      pet,
      fur,
      ut,
      fee,
      desc,
      imgs,
      vid,
      ok,
    },
  };
}

function detectMediaType(
  buf: Buffer,
  contentTypeHeader?: string,
): {kind: 'image' | 'video'; ext: string; mime: string} | null {
  if (buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return {kind: 'image', ext: 'jpg', mime: 'image/jpeg'};
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return {kind: 'image', ext: 'png', mime: 'image/png'};
  }
  // GIF: GIF87a / GIF89a
  if (buf.subarray(0, 4).toString('ascii') === 'GIF8') {
    return {kind: 'image', ext: 'gif', mime: 'image/gif'};
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return {kind: 'image', ext: 'webp', mime: 'image/webp'};
  }
  // WEBM / Matroska: 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return {kind: 'video', ext: 'webm', mime: 'video/webm'};
  }
  // ISO Base Media (MP4 / AVIF / HEIC): 'ftyp' at offset 4
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii').toLowerCase();
    if (brand === 'avif' || brand === 'avis') {
      return {kind: 'image', ext: 'avif', mime: 'image/avif'};
    }
    if (brand === 'heic' || brand === 'heix' || brand === 'mif1') {
      return {kind: 'image', ext: 'heic', mime: 'image/heic'};
    }
    if ((contentTypeHeader || '').includes('video/mp4') || /^isom|mp41|mp42|avc1|qt/.test(brand)) {
      return {kind: 'video', ext: 'mp4', mime: 'video/mp4'};
    }
    return {kind: 'video', ext: 'mp4', mime: 'video/mp4'};
  }
  return null;
}

async function startServer() {
  ensureRoomsFile();

  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({limit: '2mb'}));

  app.get('/api/me', (req, res) => {
    const session = getSessionFromReq(req);
    const envPasscode = getEnvPasscode();
    const stored = readStoredAuth();
    const setupRequired = envPasscode.length === 0 && !stored;
    res.json({
      admin: Boolean(session),
      username: session?.username || null,
      setupRequired,
    });
  });

  app.post('/api/setup', (req, res) => {
    if (getEnvPasscode().length > 0 || readStoredAuth()) {
      res.status(409).json({error: 'Mật khẩu quản trị đã được thiết lập trước đó.'});
      return;
    }
    const username = String(req.body?.u || ADMIN_USERNAME).trim().toLowerCase();
    const password = String(req.body?.p || '');
    if (username !== ADMIN_USERNAME) {
      res.status(400).json({error: 'Tên tài khoản quản trị không hợp lệ.'});
      return;
    }
    if (password.length < 8 || password.length > 100) {
      res.status(400).json({error: 'Mật khẩu phải có từ 8 đến 100 ký tự.'});
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPassword(password, salt);
    const authPayload: StoredAuth = {username: ADMIN_USERNAME, salt, hash};
    try {
      fs.writeFileSync(AUTH_FILE, JSON.stringify(authPayload, null, 2), {flag: 'wx'});
    } catch {
      res.status(409).json({error: 'Mật khẩu quản trị đã được thiết lập trước đó.'});
      return;
    }
    const token = createSession(ADMIN_USERNAME);
    res.json({token, admin: true, username: ADMIN_USERNAME});
  });

  app.post('/api/login', (req, res) => {
    const ip = req.ip || 'unknown';
    const failInfo = loginFailures.get(ip);
    if (failInfo && Date.now() < failInfo.lockUntil) {
      const retrySec = Math.ceil((failInfo.lockUntil - Date.now()) / 1000);
      res.status(429).json({error: `Sai quá nhiều lần. Thử lại sau ${retrySec} giây.`});
      return;
    }

    const username = String(req.body?.u || '').trim().toLowerCase();
    const password = String(req.body?.p || '');

    if (username !== ADMIN_USERNAME || !verifyAdminPassword(password)) {
      const count = (failInfo?.count || 0) + 1;
      const lockMs = count >= 5 ? Math.min(3600, 30 * 2 ** (count - 5)) * 1000 : 0;
      loginFailures.set(ip, {count, lockUntil: Date.now() + lockMs});
      res.status(401).json({error: 'Sai tài khoản hoặc mật khẩu.'});
      return;
    }

    loginFailures.delete(ip);
    const token = createSession(ADMIN_USERNAME);
    res.json({token, admin: true, username: ADMIN_USERNAME});
  });

  app.post('/api/logout', (req, res) => {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      sessions.delete(authHeader.slice(7).trim());
    }
    res.json({ok: true});
  });

  app.get('/api/rooms', (req, res) => {
    const session = getSessionFromReq(req);
    const allRooms = ensureRoomsFile();
    const visible = session ? allRooms : allRooms.filter((r) => r.ok !== false);
    res.json({rooms: visible});
  });

  app.post('/api/rooms', requireAdmin, (req, res) => {
    const parsed = sanitizeRoomInput(req.body);
    if (!parsed.ok) {
      res.status(400).json({error: parsed.error});
      return;
    }
    const rooms = ensureRoomsFile();
    const newRoom: Room = {
      ...parsed.data,
      id: `${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
      createdAt: Date.now(),
    };
    rooms.unshift(newRoom);
    writeRooms(rooms);
    res.status(201).json({room: newRoom, rooms});
  });

  app.put('/api/rooms/:id', requireAdmin, (req, res) => {
    const roomId = String(req.params.id || '');
    const parsed = sanitizeRoomInput(req.body);
    if (!parsed.ok) {
      res.status(400).json({error: parsed.error});
      return;
    }
    const rooms = ensureRoomsFile();
    const idx = rooms.findIndex((r) => r.id === roomId);
    if (idx === -1) {
      res.status(404).json({error: 'Không tìm thấy phòng để cập nhật.'});
      return;
    }
    const updated: Room = {
      ...rooms[idx],
      ...parsed.data,
      id: rooms[idx].id,
    };
    rooms[idx] = updated;
    writeRooms(rooms);
    res.json({room: updated, rooms});
  });

  app.patch('/api/rooms/:id/status', requireAdmin, (req, res) => {
    const roomId = String(req.params.id || '');
    const rooms = ensureRoomsFile();
    const idx = rooms.findIndex((r) => r.id === roomId);
    if (idx === -1) {
      res.status(404).json({error: 'Không tìm thấy phòng.'});
      return;
    }
    const nextOk =
      typeof req.body?.ok === 'boolean' ? req.body.ok : rooms[idx].ok === false;
    rooms[idx] = {...rooms[idx], ok: nextOk};
    writeRooms(rooms);
    res.json({room: rooms[idx], rooms});
  });

  app.delete('/api/rooms/:id', requireAdmin, (req, res) => {
    const roomId = String(req.params.id || '');
    const rooms = ensureRoomsFile();
    const target = rooms.find((r) => r.id === roomId);
    const filtered = rooms.filter((r) => r.id !== roomId);
    if (filtered.length === rooms.length) {
      res.status(404).json({error: 'Không tìm thấy phòng để xóa.'});
      return;
    }
    writeRooms(filtered);
    deleteUploadFiles(removedMedia(target, [], null));
    res.json({rooms: filtered});
  });

  // Đường dẫn 1 phần: /api/room?id=<id> (khớp với cách gọi mới của frontend)
  app.all('/api/room', requireAdmin, (req, res) => {
    const roomId = String(req.query.id || '');
    const method = req.method.toUpperCase();
    if (!roomId) {
      res.status(400).json({error: 'Thiếu mã phòng.'});
      return;
    }
    const rooms = ensureRoomsFile();
    const idx = rooms.findIndex((r) => r.id === roomId);

    if (method === 'GET') {
      if (idx === -1) {
        res.status(404).json({error: 'Không tìm thấy phòng.'});
        return;
      }
      res.json({room: rooms[idx]});
      return;
    }

    if (method === 'PATCH') {
      if (idx === -1) {
        res.status(404).json({error: 'Không tìm thấy phòng.'});
        return;
      }
      const nextOk =
        typeof req.body?.ok === 'boolean' ? req.body.ok : rooms[idx].ok === false;
      rooms[idx] = {...rooms[idx], ok: nextOk};
      writeRooms(rooms);
      res.json({room: rooms[idx], rooms});
      return;
    }

    if (method === 'PUT') {
      const parsed = sanitizeRoomInput(req.body);
      if (!parsed.ok) {
        res.status(400).json({error: parsed.error});
        return;
      }
      if (idx === -1) {
        res.status(404).json({error: 'Không tìm thấy phòng để cập nhật.'});
        return;
      }
      const previous = rooms[idx];
      const updated: Room = {...rooms[idx], ...parsed.data, id: rooms[idx].id};
      rooms[idx] = updated;
      writeRooms(rooms);
      deleteUploadFiles(removedMedia(previous, parsed.data.imgs, parsed.data.vid));
      res.json({room: updated, rooms});
      return;
    }

    if (method === 'DELETE') {
      const filtered = rooms.filter((r) => r.id !== roomId);
      if (filtered.length === rooms.length) {
        res.status(404).json({error: 'Không tìm thấy phòng để xóa.'});
        return;
      }
      writeRooms(filtered);
      deleteUploadFiles(removedMedia(rooms[idx], [], null));
      res.json({rooms: filtered});
      return;
    }

    res.status(405).json({error: 'Phương thức không được hỗ trợ.'});
  });

  app.post(
    '/api/upload',
    requireAdmin,
    express.raw({
      type: ['image/*', 'video/mp4', 'video/webm', 'application/octet-stream'],
      limit: '105mb',
    }),
    (req, res) => {
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({error: 'Không nhận được dữ liệu tệp tải lên.'});
        return;
      }
      const detected = detectMediaType(req.body, req.headers['content-type']);
      if (!detected) {
        res
          .status(400)
          .json({error: 'Định dạng ảnh hoặc video không được hỗ trợ (chỉ nhận JPG, PNG, WebP, MP4, WebM).'});
        return;
      }
      if (detected.kind === 'image' && req.body.length > 15 * 1024 * 1024) {
        res.status(413).json({error: 'Ảnh vượt quá giới hạn 15MB.'});
        return;
      }
      if (detected.kind === 'video' && req.body.length > 100 * 1024 * 1024) {
        res.status(413).json({error: 'Video vượt quá giới hạn 100MB.'});
        return;
      }

      const id = crypto.randomBytes(16).toString('hex');
      const filename = `${id}.${detected.ext}`;
      const targetPath = path.resolve(UPLOADS_DIR, filename);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({error: 'Đường dẫn tệp không hợp lệ.'});
        return;
      }

      fs.writeFileSync(targetPath, req.body);
      const index = readUploadIndex();
      index[id] = {
        id,
        filename,
        mime: detected.mime,
        size: req.body.length,
        createdAt: Date.now(),
      };
      writeUploadIndex(index);

      res.status(201).json({
        id,
        mime: detected.mime,
        size: req.body.length,
        url: `/api/blob/${id}`,
      });
    },
  );

  app.get(['/api/blob/:id', '/_blob/:id'], (req, res) => {
    const id = String(req.params.id || '');
    if (!/^[0-9a-f]{32}$/.test(id)) {
      res.status(400).send('Invalid media ID');
      return;
    }
    const index = readUploadIndex();
    const meta = index[id];
    if (!meta) {
      res.status(404).send('Not found');
      return;
    }
    const filePath = path.resolve(UPLOADS_DIR, meta.filename);
    if (!filePath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).send('Not found');
      return;
    }

    const stat = fs.statSync(filePath);
    res.setHeader('Content-Type', meta.mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Accept-Ranges', 'bytes');

    const range = req.headers.range;
    if (range) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(range);
      if (match) {
        const start = Number(match[1]);
        const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
        if (start < stat.size && start <= end) {
          res.status(206);
          res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
          res.setHeader('Content-Length', String(end - start + 1));
          fs.createReadStream(filePath, {start, end}).pipe(res);
          return;
        }
      }
    }

    res.setHeader('Content-Length', String(stat.size));
    fs.createReadStream(filePath).pipe(res);
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Moithue server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
