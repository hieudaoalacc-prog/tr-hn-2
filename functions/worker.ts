import type {Env, PagesContext} from './_lib/types';
import {errorResponse} from './_lib/validation';
import {onRequestGet as onBlobGet} from './api/blob/[id]';
import {onRequestPost as onLoginPost} from './api/login';
import {onRequestPost as onLogoutPost} from './api/logout';
import {onRequestGet as onMeGet} from './api/me';
import {
  onRequestDelete as onRoomDelete,
  onRequestPut as onRoomPut,
} from './api/rooms/[id]';
import {onRequestPatch as onRoomStatusPatch} from './api/rooms/[id]/status';
import {
  onRequestGet as onRoomsGet,
  onRequestPost as onRoomsPost,
} from './api/rooms/index';
import {onRequestPost as onSetupPost} from './api/setup';
import {onRequestPost as onUploadPost} from './api/upload';

interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

function makeCtx<P extends Record<string, string>>(
  request: Request,
  env: Env,
  ctx: WorkerExecutionContext,
  params: P,
): PagesContext<P> {
  return {
    request,
    env,
    params,
    waitUntil: (promise) => ctx.waitUntil(promise),
  };
}

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: WorkerExecutionContext,
  ): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const method = request.method.toUpperCase();

    if (pathname === '/api/me' && method === 'GET') {
      return onMeGet(makeCtx(request, env, ctx, {}));
    }
    if (pathname === '/api/setup' && method === 'POST') {
      return onSetupPost(makeCtx(request, env, ctx, {}));
    }
    if (pathname === '/api/login' && method === 'POST') {
      return onLoginPost(makeCtx(request, env, ctx, {}));
    }
    if (pathname === '/api/logout' && method === 'POST') {
      return onLogoutPost(makeCtx(request, env, ctx, {}));
    }
    if (pathname === '/api/rooms') {
      if (method === 'GET') return onRoomsGet(makeCtx(request, env, ctx, {}));
      if (method === 'POST') return onRoomsPost(makeCtx(request, env, ctx, {}));
    }
    if (pathname === '/api/upload' && method === 'POST') {
      return onUploadPost(makeCtx(request, env, ctx, {}));
    }

    // Đường dẫn 1 phần: /api/room?id=<id> (khớp với cách gọi mới của frontend)
    if (pathname === '/api/room') {
      const id = url.searchParams.get('id') || '';
      if (method === 'PUT') return onRoomPut(makeCtx(request, env, ctx, {id}));
      if (method === 'PATCH') return onRoomStatusPatch(makeCtx(request, env, ctx, {id}));
      if (method === 'DELETE') return onRoomDelete(makeCtx(request, env, ctx, {id}));
    }

    const statusMatch = /^\/api\/rooms\/([^/]+)\/status$/.exec(pathname);
    if (statusMatch && method === 'PATCH') {
      return onRoomStatusPatch(
        makeCtx(request, env, ctx, {id: decodeURIComponent(statusMatch[1])}),
      );
    }

    const roomMatch = /^\/api\/rooms\/([^/]+)$/.exec(pathname);
    if (roomMatch) {
      const id = decodeURIComponent(roomMatch[1]);
      if (method === 'PUT') return onRoomPut(makeCtx(request, env, ctx, {id}));
      if (method === 'DELETE') return onRoomDelete(makeCtx(request, env, ctx, {id}));
    }

    const blobMatch = /^\/(?:api\/blob|_blob)\/([^/]+)$/.exec(pathname);
    if (blobMatch && (method === 'GET' || method === 'HEAD')) {
      return onBlobGet(makeCtx(request, env, ctx, {id: decodeURIComponent(blobMatch[1])}));
    }

    if (pathname.startsWith('/api/')) {
      return errorResponse('API endpoint không tồn tại.', 404);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not found', {status: 404});
  },
};
