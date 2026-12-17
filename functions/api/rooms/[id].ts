import {requireAdminSession} from '../../_lib/auth';
import {deleteRoomRow, listRooms, requireDb, updateRoomRow} from '../../_lib/db';
import type {PagesContext} from '../../_lib/types';
import {
  errorResponse,
  jsonResponse,
  readJsonBody,
  sanitizeRoomInput,
} from '../../_lib/validation';

export async function onRequestPut(
  context: PagesContext<{id: string}>,
): Promise<Response> {
  try {
    const auth = await requireAdminSession(context.request, context.env);
    if (!auth.ok) return auth.response;

    const roomId = String(context.params.id || '');
    const body = await readJsonBody(context.request);
    const parsed = sanitizeRoomInput(body);
    if (!parsed.ok) {
      return errorResponse(parsed.error, 400);
    }

    const db = requireDb(context.env);
    const updated = await updateRoomRow(db, roomId, parsed.data);
    if (!updated) {
      return errorResponse('Không tìm thấy phòng để cập nhật.', 404);
    }

    const rooms = await listRooms(db, true);
    return jsonResponse({room: updated, rooms});
  } catch (err) {
    return errorResponse(err instanceof Error ? err.message : 'Không thể cập nhật phòng.', 500);
  }
}

export async function onRequestDelete(
  context: PagesContext<{id: string}>,
): Promise<Response> {
  try {
    const auth = await requireAdminSession(context.request, context.env);
    if (!auth.ok) return auth.response;

    const roomId = String(context.params.id || '');
    const db = requireDb(context.env);
    const deleted = await deleteRoomRow(db, roomId);
    if (!deleted) {
      return errorResponse('Không tìm thấy phòng để xóa.', 404);
    }

    const rooms = await listRooms(db, true);
    return jsonResponse({rooms});
  } catch (err) {
    return errorResponse(err instanceof Error ? err.message : 'Không thể xóa phòng.', 500);
  }
}
