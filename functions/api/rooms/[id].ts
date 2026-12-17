import {requireAdminSession} from '../../_lib/auth';
import {
  deleteRoomRow,
  deleteUploadMetas,
  getRoomMedia,
  getUploadMetas,
  listRooms,
  requireDb,
  updateRoomRow,
} from '../../_lib/db';
import type {D1Database, Env, PagesContext} from '../../_lib/types';
import {
  errorResponse,
  jsonResponse,
  readJsonBody,
  sanitizeRoomInput,
} from '../../_lib/validation';

const MEDIA_ID = /^[0-9a-f]{32}$/;

/**
 * Danh sách id media bị gỡ khỏi phòng (xoá phòng, hoặc gỡ ảnh khi sửa phòng)
 * -> những file này phải bị xoá khỏi R2 để không rò rỉ dung lượng.
 */
function removedMedia(
  oldMedia: {imgs: string[]; vid: string | null},
  nextImgs: string[],
  nextVid?: string | null,
): string[] {
  const keep = new Set((nextImgs || []).filter((x) => MEDIA_ID.test(x)));
  const removed = (oldMedia.imgs || []).filter((id) => MEDIA_ID.test(id) && !keep.has(id));
  const oldVid = oldMedia.vid && MEDIA_ID.test(oldMedia.vid) ? oldMedia.vid : null;
  const nextVidId = nextVid && MEDIA_ID.test(nextVid) ? nextVid : null;
  if (oldVid && oldVid !== nextVidId) removed.push(oldVid);
  return removed;
}

/**
 * Xoá file ảnh/video trong R2 + dọn bảng uploads.
 * Không ném lỗi: xoá phòng phải thành công dù file ảnh không còn.
 */
async function deleteMedia(env: Env, db: D1Database, ids: string[]): Promise<void> {
  const list = (ids || []).filter((x) => MEDIA_ID.test(x));
  if (!list.length) return;
  try {
    const bucket = env.MEDIA_BUCKET;
    if (bucket) {
      const metas = await getUploadMetas(db, list);
      await Promise.all(
        metas.map((meta) => bucket.delete(meta.object_key).catch(() => undefined)),
      );
    }
    await deleteUploadMetas(db, list);
  } catch {
    // Bỏ qua: ưu tiên xoá phòng, không để lỗi file chặn việc xoá dữ liệu.
  }
}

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
    const previousMedia = await getRoomMedia(db, roomId);
    const updated = await updateRoomRow(db, roomId, parsed.data);
    if (!updated) {
      return errorResponse('Không tìm thấy phòng để cập nhật.', 404);
    }

    await deleteMedia(
      context.env,
      db,
      removedMedia(previousMedia, parsed.data.imgs, parsed.data.vid),
    );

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
    const media = await getRoomMedia(db, roomId);
    const deleted = await deleteRoomRow(db, roomId);
    if (!deleted) {
      return errorResponse('Không tìm thấy phòng để xóa.', 404);
    }

    await deleteMedia(context.env, db, removedMedia(media, [], null));

    const rooms = await listRooms(db, true);
    return jsonResponse({rooms});
  } catch (err) {
    return errorResponse(err instanceof Error ? err.message : 'Không thể xóa phòng.', 500);
  }
}
