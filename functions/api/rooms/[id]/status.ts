import {requireAdminSession} from '../../../_lib/auth';
import {listRooms, requireDb, toggleRoomOkRow} from '../../../_lib/db';
import type {PagesContext} from '../../../_lib/types';
import {errorResponse, jsonResponse, readJsonBody} from '../../../_lib/validation';

export async function onRequestPatch(
  context: PagesContext<{id: string}>,
): Promise<Response> {
  try {
    const auth = await requireAdminSession(context.request, context.env);
    if (!auth.ok) return auth.response;

    const roomId = String(context.params.id || '');
    const body = (await readJsonBody(context.request)) as Record<string, unknown> | null;
    const explicitOk = typeof body?.ok === 'boolean' ? body.ok : undefined;

    const db = requireDb(context.env);
    const room = await toggleRoomOkRow(db, roomId, explicitOk);
    if (!room) {
      return errorResponse('Không tìm thấy phòng.', 404);
    }

    const rooms = await listRooms(db, true);
    return jsonResponse({room, rooms});
  } catch (err) {
    return errorResponse(err instanceof Error ? err.message : 'Không cập nhật được trạng thái.', 500);
  }
}
