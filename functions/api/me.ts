import {getEnvPasscode, getSessionFromRequest} from '../_lib/auth';
import {getStoredAuth, requireDb} from '../_lib/db';
import type {PagesContext} from '../_lib/types';
import {errorResponse, jsonResponse} from '../_lib/validation';

export async function onRequestGet(context: PagesContext): Promise<Response> {
  try {
    const db = requireDb(context.env);
    const [session, stored] = await Promise.all([
      getSessionFromRequest(context.request, context.env),
      getStoredAuth(db),
    ]);
    const setupRequired = getEnvPasscode(context.env).length === 0 && !stored;
    return jsonResponse({
      admin: Boolean(session),
      username: session?.u || null,
      setupRequired,
    });
  } catch (err) {
    return errorResponse(err instanceof Error ? err.message : 'Lỗi máy chủ.', 500);
  }
}
