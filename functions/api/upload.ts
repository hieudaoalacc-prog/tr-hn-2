import {randomHex, requireAdminSession} from '../_lib/auth';
import {requireDb, saveUploadMeta} from '../_lib/db';
import type {PagesContext} from '../_lib/types';
import {detectMediaType, errorResponse, jsonResponse} from '../_lib/validation';

export async function onRequestPost(context: PagesContext): Promise<Response> {
  try {
    const auth = await requireAdminSession(context.request, context.env);
    if (!auth.ok) return auth.response;

    const bucket = context.env.MEDIA_BUCKET;
    if (!bucket) {
      return errorResponse('Chưa gắn Cloudflare R2 bucket (binding tên "MEDIA_BUCKET").', 500);
    }

    const contentLengthHeader = Number(context.request.headers.get('Content-Length') || 0);
    if (contentLengthHeader > 100 * 1024 * 1024) {
      return errorResponse('Tệp tải lên vượt quá giới hạn 100MB của Cloudflare.', 413);
    }

    const buffer = await context.request.arrayBuffer();
    if (!buffer || buffer.byteLength === 0) {
      return errorResponse('Không nhận được dữ liệu tệp tải lên.', 400);
    }

    const bytes = new Uint8Array(buffer);
    const detected = detectMediaType(bytes, context.request.headers.get('Content-Type'));
    if (!detected) {
      return errorResponse(
        'Định dạng ảnh hoặc video không được hỗ trợ (chỉ nhận JPG, PNG, WebP, MP4, WebM).',
        400,
      );
    }

    if (detected.kind === 'image' && bytes.byteLength > 15 * 1024 * 1024) {
      return errorResponse('Ảnh vượt quá giới hạn 15MB.', 413);
    }
    if (detected.kind === 'video' && bytes.byteLength > 100 * 1024 * 1024) {
      return errorResponse('Video vượt quá giới hạn 100MB.', 413);
    }

    const id = randomHex(16);
    const objectKey = `uploads/${id}.${detected.ext}`;

    await bucket.put(objectKey, bytes, {
      httpMetadata: {contentType: detected.mime},
    });

    const db = requireDb(context.env);
    await saveUploadMeta(db, {
      id,
      object_key: objectKey,
      mime: detected.mime,
      size: bytes.byteLength,
      created_at: Date.now(),
    });

    return jsonResponse(
      {
        id,
        mime: detected.mime,
        size: bytes.byteLength,
        url: `/api/blob/${id}`,
      },
      201,
    );
  } catch (err) {
    return errorResponse(err instanceof Error ? err.message : 'Tải tệp thất bại.', 500);
  }
}
