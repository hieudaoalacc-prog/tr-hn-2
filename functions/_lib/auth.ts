import {
  ensureDbReady,
  getOrCreateSessionSecret,
  getStoredAuth,
  requireDb,
} from './db';
import type {D1Database, Env} from './types';
import {errorResponse} from './validation';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export interface SessionPayload {
  u: string;
  exp: number;
  jti: string;
}

export function randomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str: string): Uint8Array | null {
  try {
    const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export async function hashPassword(password: string, saltHex: string): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: encoder.encode(saltHex),
      iterations: 100_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return Array.from(new Uint8Array(derived), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function timingSafeEqualString(a: string, b: string): Promise<boolean> {
  const [digestA, digestB] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(a)),
    crypto.subtle.digest('SHA-256', encoder.encode(b)),
  ]);
  const bytesA = new Uint8Array(digestA);
  const bytesB = new Uint8Array(digestB);
  let diff = 0;
  for (let i = 0; i < bytesA.length; i += 1) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0;
}

export function getEnvPasscode(env: Env): string {
  return (env.ADMIN_PASSCODE || '').trim();
}

export async function verifyAdminPassword(env: Env, db: D1Database, password: string): Promise<boolean> {
  const envPasscode = getEnvPasscode(env);
  if (envPasscode.length > 0) {
    return timingSafeEqualString(password, envPasscode);
  }
  const stored = await getStoredAuth(db);
  if (!stored) return false;
  const candidateHash = await hashPassword(password, stored.salt);
  return timingSafeEqualString(candidateHash, stored.hash);
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    {name: 'HMAC', hash: 'SHA-256'},
    false,
    ['sign', 'verify'],
  );
}

export async function createSessionToken(
  env: Env,
  db: D1Database,
  username: string,
): Promise<string> {
  const secret = await getOrCreateSessionSecret(db, env.SESSION_SECRET);
  const payload: SessionPayload = {
    u: username,
    exp: Date.now() + 24 * 60 * 60 * 1000,
    jti: randomHex(16),
  };
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const sigBuf = await crypto.subtle.sign('HMAC', key, encoder.encode(body));
  const sig = toBase64Url(new Uint8Array(sigBuf));
  return `${body}.${sig}`;
}

export async function getSessionFromRequest(
  request: Request,
  env: Env,
): Promise<SessionPayload | null> {
  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [body, sig] = parts;
  const sigBytes = fromBase64Url(sig);
  const bodyBytes = fromBase64Url(body);
  if (!sigBytes || !bodyBytes) return null;

  const db = requireDb(env);
  const secret = await getOrCreateSessionSecret(db, env.SESSION_SECRET);
  const key = await importHmacKey(secret);
  const valid = await crypto.subtle.verify(
    'HMAC',
    key,
    sigBytes as BufferSource,
    encoder.encode(body),
  );
  if (!valid) return null;

  try {
    const payload = JSON.parse(decoder.decode(bodyBytes)) as SessionPayload;
    if (!payload?.u || !payload?.exp || !payload?.jti || Date.now() > payload.exp) {
      return null;
    }
    await ensureDbReady(db);
    const revoked = await db
      .prepare('SELECT jti FROM revoked_tokens WHERE jti = ?')
      .bind(payload.jti)
      .first<{jti: string}>();
    if (revoked) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function revokeSessionToken(
  request: Request,
  env: Env,
): Promise<void> {
  const session = await getSessionFromRequest(request, env);
  if (!session) return;
  const db = requireDb(env);
  await db
    .prepare('INSERT OR IGNORE INTO revoked_tokens (jti, expires_at) VALUES (?, ?)')
    .bind(session.jti, session.exp)
    .run();
}

export async function requireAdminSession(
  request: Request,
  env: Env,
): Promise<{ok: true; session: SessionPayload} | {ok: false; response: Response}> {
  const session = await getSessionFromRequest(request, env);
  if (!session) {
    return {ok: false, response: errorResponse('Chưa đăng nhập quản trị.', 401)};
  }
  return {ok: true, session};
}
