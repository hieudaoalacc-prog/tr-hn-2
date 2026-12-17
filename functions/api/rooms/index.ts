import {
  getSessionFromRequest,
  randomHex,
  requireAdminSession,
} from '../../_lib/auth';
import {createRoomRow, listRooms, requireDb} from '../../_lib/db';
import type {PagesContext} from '../../_lib/types';
import {
  errorResponse,
  jsonResponse,
  readJsonBody,
  sanitizeRoomInput,
} from '../../_lib/validation';

export async function onRequestGet(context: PagesContext): Promise<Response> {
  try {
    const db = requireDb(context.env);
    const session = await getSessionFromRequest(context.request, context.env);
    const rooms = await listRooms(db, Boolean(session));
    return jsonResponse({rooms});
  } catch (err) {
    return errorResponse(err instanceof Error ? err.message : 'Không thể tải danh sách phòng.', 500);
  }
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  try {
    const auth = await requireAdminSession(context.request, context.env);
    if (!auth.ok) return auth.response;

    const body = await readJsonBody(context.request);
    const parsed = sanitizeRoomInput(body);
    if (!parsed.ok) {
      return errorResponse(parsed.error, 400);
    }

    const db = requireDb(context.env);
    const id = `${Date.now().toString(36)}-${randomHex(3)}`;
    const room = await createRoomRow(db, id, parsed.data);
    const rooms = await listRooms(db, true);
    return jsonResponse({room, rooms}, 201);
  } catch (err) {
    return errorResponse(err instanceof Error ? err.message : 'Không thể tạo phòng mới.', 500);
  }
}
