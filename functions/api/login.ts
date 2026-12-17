import {ADMIN_USERNAME} from '../../src/types/room';
import {createSessionToken, verifyAdminPassword} from '../_lib/auth';
import {ensureDbReady, requireDb} from '../_lib/db';
import type {PagesContext} from '../_lib/types';
import {errorResponse, jsonResponse, readJsonBody} from '../_lib/validation';

export async function onRequestPost(context: PagesContext): Promise<Response> {
  try {
    const db = requireDb(context.env);
    await ensureDbReady(db);

    const ip =
      context.request.headers.get('CF-Connecting-IP') ||
      context.request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
      'unknown';

    const failInfo = await db
      .prepare('SELECT count, lock_until FROM login_attempts WHERE ip = ?')
      .bind(ip)
      .first<{count: number; lock_until: number}>();

    if (failInfo && Date.now() < failInfo.lock_until) {
      const retrySec = Math.ceil((failInfo.lock_until - Date.now()) / 1000);
      return errorResponse(`Sai quá nhiều lần. Thử lại sau ${retrySec} giây.`, 429);
    }

    const body = (await readJsonBody(context.request)) as Record<string, unknown> | null;
    const username = String(body?.u || '').trim().toLowerCase();
    const password = String(body?.p || '');

    const ok =
      username === ADMIN_USERNAME && (await verifyAdminPassword(context.env, db, password));

    if (!ok) {
      const count = (failInfo?.count || 0) + 1;
      const lockMs = count >= 5 ? Math.min(3600, 30 * 2 ** (count - 5)) * 1000 : 0;
      await db
        .prepare(
          `INSERT INTO login_attempts (ip, count, lock_until) VALUES (?, ?, ?)
           ON CONFLICT(ip) DO UPDATE SET count = excluded.count, lock_until = excluded.lock_until`,
        )
        .bind(ip, count, Date.now() + lockMs)
        .run();
      return errorResponse('Sai tài khoản hoặc mật khẩu.', 401);
    }

    await db.prepare('DELETE FROM login_attempts WHERE ip = ?').bind(ip).run();
    const token = await createSessionToken(context.env, db, ADMIN_USERNAME);
    return jsonResponse({token, admin: true, username: ADMIN_USERNAME});
  } catch (err) {
    return errorResponse(err instanceof Error ? err.message : 'Lỗi máy chủ.', 500);
  }
}
