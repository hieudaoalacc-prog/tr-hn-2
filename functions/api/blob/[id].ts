import {getUploadMeta, requireDb} from '../../_lib/db';
import type {PagesContext} from '../../_lib/types';

export async function onRequestGet(
  context: PagesContext<{id: string}>,
): Promise<Response> {
  try {
    const id = String(context.params.id || '');
    if (!/^[0-9a-f]{32}$/.test(id)) {
      return new Response('Invalid media ID', {status: 400});
    }

    const bucket = context.env.MEDIA_BUCKET;
    if (!bucket) {
      return new Response('R2 bucket not configured', {status: 500});
    }

    const db = requireDb(context.env);
    const meta = await getUploadMeta(db, id);
    if (!meta) {
      return new Response('Not found', {status: 404});
    }

    const headers = new Headers();
    headers.set('Content-Type', meta.mime);
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    headers.set('Accept-Ranges', 'bytes');

    const rangeHeader = context.request.headers.get('Range');
    if (rangeHeader) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader);
      if (match) {
        const start = Number(match[1]);
        const end = match[2] ? Math.min(Number(match[2]), meta.size - 1) : meta.size - 1;
        if (start < meta.size && start <= end) {
          const length = end - start + 1;
          const obj = await bucket.get(meta.object_key, {
            range: {offset: start, length},
          });
          if (!obj) {
            return new Response('Not found', {status: 404});
          }
          headers.set('Content-Range', `bytes ${start}-${end}/${meta.size}`);
          headers.set('Content-Length', String(length));
          return new Response(obj.body, {status: 206, headers});
        }
      }
    }

    const obj = await bucket.get(meta.object_key);
    if (!obj) {
      return new Response('Not found', {status: 404});
    }
    headers.set('Content-Length', String(obj.size));
    return new Response(obj.body, {status: 200, headers});
  } catch {
    return new Response('Internal server error', {status: 500});
  }
}
