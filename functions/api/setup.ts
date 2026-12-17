import {ADMIN_USERNAME} from '../../src/types/room';
import {
  createSessionToken,
  getEnvPasscode,
  hashPassword,
  randomHex,
} from '../_lib/auth';
import {getStoredAuth, insertStoredAuth, requireDb} from '../_lib/db';
import type {PagesContext} from '../_lib/types';
import {errorResponse, jsonResponse, readJsonBody} from '../_lib/validation';

export async function onRequestPost(context: PagesContext): Promise<Response> {
  try {
    const db = requireDb(context.env);
    if (getEnvPasscode(context.env).length > 0 || (await getStoredAuth(db))) {
      return errorResponse('Mật khẩu quản trị đã được thiết lập trước đó.', 409);
    }

    const body = (await readJsonBody(context.request)) as Record<string, unknown> | null;
    const username = String(body?.u || ADMIN_USERNAME).trim().toLowerCase();
    const password = String(body?.p || '');

    if (username !== ADMIN_USERNAME) {
      return errorResponse('Tên tài khoản quản trị không hợp lệ.', 400);
    }
    if (password.length < 8 || password.length > 100) {
      return errorResponse('Mật khẩu phải có từ 8 đến 100 ký tự.', 400);
    }

    const salt = randomHex(16);
    const hash = await hashPassword(password, salt);
    const inserted = await insertStoredAuth(db, {
      username: ADMIN_USERNAME,
      salt,
      hash,
    });
    if (!inserted) {
      return errorResponse('Mật khẩu quản trị đã được thiết lập trước đó.', 409);
    }

    const token = await createSessionToken(context.env, db, ADMIN_USERNAME);
    return jsonResponse({token, admin: true, username: ADMIN_USERNAME});
  } catch (err) {
    return errorResponse(err instanceof Error ? err.message : 'Lỗi máy chủ.', 500);
  }
}
