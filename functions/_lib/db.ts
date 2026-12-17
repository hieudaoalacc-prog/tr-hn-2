import {INITIAL_ROOMS, type Room, type RoomInput} from '../../src/types/room';
import type {D1Database, Env} from './types';

export interface StoredAuthRow {
  username: string;
  salt: string;
  hash: string;
}

export interface UploadMetaRow {
  id: string;
  object_key: string;
  mime: string;
  size: number;
  created_at: number;
}

interface RoomRow {
  id: string;
  code: string;
  addr: string;
  dist: string;
  type: string;
  price: number;
  area: string;
  beds: string;
  wash: string;
  ev: string;
  pet: string;
  fur: string;
  ut: string;
  fee: string;
  desc: string;
  imgs: string;
  vid: string | null;
  ok: number;
  created_at: number;
}

let readyPromise: Promise<void> | null = null;

export function requireDb(env: Env): D1Database {
  if (!env.DB) {
    throw new Error('Chưa gắn Cloudflare D1 database (binding tên "DB").');
  }
  return env.DB;
}

export async function ensureDbReady(db: D1Database): Promise<void> {
  if (!readyPromise) {
    readyPromise = initSchemaAndSeed(db).catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

async function initSchemaAndSeed(db: D1Database): Promise<void> {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS rooms (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      addr TEXT NOT NULL,
      dist TEXT NOT NULL DEFAULT '',
      type TEXT NOT NULL DEFAULT 'Khép kín',
      price INTEGER NOT NULL,
      area TEXT NOT NULL DEFAULT '',
      beds TEXT NOT NULL DEFAULT '',
      wash TEXT NOT NULL DEFAULT '',
      ev TEXT NOT NULL DEFAULT '',
      pet TEXT NOT NULL DEFAULT '',
      fur TEXT NOT NULL DEFAULT '[]',
      ut TEXT NOT NULL DEFAULT '[]',
      fee TEXT NOT NULL DEFAULT '',
      desc TEXT NOT NULL DEFAULT '',
      imgs TEXT NOT NULL DEFAULT '[]',
      vid TEXT,
      ok INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL
    )`),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_rooms_created_at ON rooms(created_at DESC)'),
    db.prepare(`CREATE TABLE IF NOT EXISTS admin_auth (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      username TEXT NOT NULL,
      salt TEXT NOT NULL,
      hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS uploads (
      id TEXT PRIMARY KEY,
      object_key TEXT NOT NULL,
      mime TEXT NOT NULL,
      size INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS login_attempts (
      ip TEXT PRIMARY KEY,
      count INTEGER NOT NULL DEFAULT 0,
      lock_until INTEGER NOT NULL DEFAULT 0
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS revoked_tokens (
      jti TEXT PRIMARY KEY,
      expires_at INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )`),
  ]);

  const seeded = await db
    .prepare("SELECT value FROM app_meta WHERE key = 'seeded'")
    .first<{value: string}>();
  if (!seeded) {
    const existingCount = await db
      .prepare('SELECT COUNT(*) AS cnt FROM rooms')
      .first<{cnt: number}>();
    if (!existingCount || existingCount.cnt === 0) {
      const stmts = INITIAL_ROOMS.map((room) =>
        db
          .prepare(
            `INSERT OR IGNORE INTO rooms (
              id, code, addr, dist, type, price, area, beds, wash, ev, pet,
              fur, ut, fee, desc, imgs, vid, ok, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            room.id,
            room.code,
            room.addr,
            room.dist,
            room.type,
            room.price,
            room.area,
            room.beds,
            room.wash,
            room.ev,
            room.pet,
            JSON.stringify(room.fur || []),
            JSON.stringify(room.ut || []),
            room.fee,
            room.desc,
            JSON.stringify(room.imgs || []),
            room.vid || null,
            room.ok ? 1 : 0,
            room.createdAt || Date.now(),
          ),
      );
      await db.batch(stmts);
    }
    await db
      .prepare("INSERT OR IGNORE INTO app_meta (key, value) VALUES ('seeded', '1')")
      .run();
  }
}

function parseJsonArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function mapRoomRow(row: RoomRow): Room {
  return {
    id: row.id,
    code: row.code,
    addr: row.addr,
    dist: row.dist,
    type: row.type,
    price: Number(row.price),
    area: row.area,
    beds: row.beds,
    wash: row.wash,
    ev: row.ev === 'y' || row.ev === 'n' ? row.ev : '',
    pet: row.pet === 'y' || row.pet === 'n' ? row.pet : '',
    fur: parseJsonArray(row.fur),
    ut: parseJsonArray(row.ut),
    fee: row.fee,
    desc: row.desc,
    imgs: parseJsonArray(row.imgs),
    vid: row.vid || undefined,
    ok: row.ok !== 0,
    createdAt: Number(row.created_at),
  };
}

export async function listRooms(db: D1Database, includeSold: boolean): Promise<Room[]> {
  await ensureDbReady(db);
  const query = includeSold
    ? 'SELECT * FROM rooms ORDER BY created_at DESC'
    : 'SELECT * FROM rooms WHERE ok != 0 ORDER BY created_at DESC';
  const res = await db.prepare(query).all<RoomRow>();
  return res.results.map(mapRoomRow);
}

export async function createRoomRow(db: D1Database, id: string, input: RoomInput): Promise<Room> {
  await ensureDbReady(db);
  const createdAt = Date.now();
  await db
    .prepare(
      `INSERT INTO rooms (
        id, code, addr, dist, type, price, area, beds, wash, ev, pet,
        fur, ut, fee, desc, imgs, vid, ok, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      input.code,
      input.addr,
      input.dist,
      input.type,
      input.price,
      input.area,
      input.beds,
      input.wash,
      input.ev,
      input.pet,
      JSON.stringify(input.fur),
      JSON.stringify(input.ut),
      input.fee,
      input.desc,
      JSON.stringify(input.imgs),
      input.vid || null,
      input.ok ? 1 : 0,
      createdAt,
    )
    .run();

  return {...input, id, createdAt};
}

export async function updateRoomRow(
  db: D1Database,
  id: string,
  input: RoomInput,
): Promise<Room | null> {
  await ensureDbReady(db);
  const existing = await db.prepare('SELECT * FROM rooms WHERE id = ?').bind(id).first<RoomRow>();
  if (!existing) return null;

  await db
    .prepare(
      `UPDATE rooms SET
        code = ?, addr = ?, dist = ?, type = ?, price = ?, area = ?,
        beds = ?, wash = ?, ev = ?, pet = ?, fur = ?, ut = ?,
        fee = ?, desc = ?, imgs = ?, vid = ?, ok = ?
      WHERE id = ?`,
    )
    .bind(
      input.code,
      input.addr,
      input.dist,
      input.type,
      input.price,
      input.area,
      input.beds,
      input.wash,
      input.ev,
      input.pet,
      JSON.stringify(input.fur),
      JSON.stringify(input.ut),
      input.fee,
      input.desc,
      JSON.stringify(input.imgs),
      input.vid || null,
      input.ok ? 1 : 0,
      id,
    )
    .run();

  return {
    ...input,
    id,
    createdAt: Number(existing.created_at),
  };
}

export async function toggleRoomOkRow(
  db: D1Database,
  id: string,
  explicitOk?: boolean,
): Promise<Room | null> {
  await ensureDbReady(db);
  const existing = await db.prepare('SELECT * FROM rooms WHERE id = ?').bind(id).first<RoomRow>();
  if (!existing) return null;

  const nextOk = typeof explicitOk === 'boolean' ? explicitOk : existing.ok === 0;
  await db
    .prepare('UPDATE rooms SET ok = ? WHERE id = ?')
    .bind(nextOk ? 1 : 0, id)
    .run();

  const updated = mapRoomRow(existing);
  updated.ok = nextOk;
  return updated;
}

export async function deleteRoomRow(db: D1Database, id: string): Promise<boolean> {
  await ensureDbReady(db);
  const res = await db.prepare('DELETE FROM rooms WHERE id = ?').bind(id).run();
  return (res.meta.changes || 0) > 0;
}

export async function getStoredAuth(db: D1Database): Promise<StoredAuthRow | null> {
  await ensureDbReady(db);
  return db
    .prepare('SELECT username, salt, hash FROM admin_auth WHERE id = 1')
    .first<StoredAuthRow>();
}

export async function insertStoredAuth(
  db: D1Database,
  auth: StoredAuthRow,
): Promise<boolean> {
  await ensureDbReady(db);
  const res = await db
    .prepare(
      'INSERT OR IGNORE INTO admin_auth (id, username, salt, hash, created_at) VALUES (1, ?, ?, ?, ?)',
    )
    .bind(auth.username, auth.salt, auth.hash, Date.now())
    .run();
  return (res.meta.changes || 0) > 0;
}

export async function getOrCreateSessionSecret(db: D1Database, envSecret?: string): Promise<string> {
  const trimmed = (envSecret || '').trim();
  if (trimmed.length >= 16) return trimmed;

  await ensureDbReady(db);
  const existing = await db
    .prepare("SELECT value FROM app_meta WHERE key = 'session_secret'")
    .first<{value: string}>();
  if (existing?.value) return existing.value;

  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const generated = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  await db
    .prepare("INSERT OR IGNORE INTO app_meta (key, value) VALUES ('session_secret', ?)")
    .bind(generated)
    .run();

  const stored = await db
    .prepare("SELECT value FROM app_meta WHERE key = 'session_secret'")
    .first<{value: string}>();
  return stored?.value || generated;
}

export async function saveUploadMeta(db: D1Database, meta: UploadMetaRow): Promise<void> {
  await ensureDbReady(db);
  await db
    .prepare(
      'INSERT INTO uploads (id, object_key, mime, size, created_at) VALUES (?, ?, ?, ?, ?)',
    )
    .bind(meta.id, meta.object_key, meta.mime, meta.size, meta.created_at)
    .run();
}

export async function getUploadMeta(db: D1Database, id: string): Promise<UploadMetaRow | null> {
  await ensureDbReady(db);
  return db
    .prepare('SELECT id, object_key, mime, size, created_at FROM uploads WHERE id = ?')
    .bind(id)
    .first<UploadMetaRow>();
}

export async function getUploadMetas(
  db: D1Database,
  ids: string[],
): Promise<UploadMetaRow[]> {
  await ensureDbReady(db);
  if (!ids.length) return [];
  const placeholders = ids.map(() => '?').join(',');
  const res = await db
    .prepare(
      `SELECT id, object_key, mime, size, created_at FROM uploads WHERE id IN (${placeholders})`,
    )
    .bind(...ids)
    .all<UploadMetaRow>();
  return res.results || [];
}

export async function deleteUploadMetas(db: D1Database, ids: string[]): Promise<void> {
  await ensureDbReady(db);
  if (!ids.length) return;
  const placeholders = ids.map(() => '?').join(',');
  await db.prepare(`DELETE FROM uploads WHERE id IN (${placeholders})`).bind(...ids).run();
}

/** Ảnh/video đang gắn với một phòng (dùng để dọn file khi xoá hoặc gỡ ảnh). */
export async function getRoomMedia(
  db: D1Database,
  id: string,
): Promise<{imgs: string[]; vid: string | null}> {
  await ensureDbReady(db);
  const row = await db
    .prepare('SELECT imgs, vid FROM rooms WHERE id = ?')
    .bind(id)
    .first<{imgs: string; vid: string | null}>();
  if (!row) return {imgs: [], vid: null};
  return {imgs: parseJsonArray(row.imgs), vid: row.vid || null};
}
