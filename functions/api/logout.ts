import {revokeSessionToken} from '../_lib/auth';
import type {PagesContext} from '../_lib/types';
import {jsonResponse} from '../_lib/validation';

export async function onRequestPost(context: PagesContext): Promise<Response> {
  try {
    await revokeSessionToken(context.request, context.env);
  } catch {
    // Ignore errors on logout
  }
  return jsonResponse({ok: true});
}
