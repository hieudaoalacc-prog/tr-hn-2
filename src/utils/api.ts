import type {AuthState, Room, RoomInput} from '../types/room';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(
  method: string,
  url: string,
  token: string | null,
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    // non-json response
  }
  if (!res.ok) {
    const message =
      typeof data.error === 'string' && data.error
        ? data.error
        : `Lỗi máy chủ (${res.status})`;
    throw new ApiError(message, res.status);
  }
  return data as T;
}

export function fetchMe(token: string | null): Promise<AuthState> {
  return requestJson<AuthState>('GET', '/api/me', token);
}

export function setupAdminPassword(u: string, p: string): Promise<{token: string; admin: boolean; username: string}> {
  return requestJson('POST', '/api/setup', null, {u, p});
}

export function loginAdmin(u: string, p: string): Promise<{token: string; admin: boolean; username: string}> {
  return requestJson('POST', '/api/login', null, {u, p});
}

export function logoutAdmin(token: string | null): Promise<{ok: boolean}> {
  return requestJson('POST', '/api/logout', token);
}

export function fetchRooms(token: string | null): Promise<{rooms: Room[]}> {
  return requestJson('GET', '/api/rooms', token);
}

export function createRoom(token: string, room: RoomInput): Promise<{room: Room; rooms: Room[]}> {
  return requestJson('POST', '/api/rooms', token, room);
}

// Các endpoint sửa/xoá dùng đường dẫn 1 phần + query string
// (/api/room?id=...) để chạy được với mọi cách route của Vercel.
export function updateRoom(token: string, id: string, room: RoomInput): Promise<{room: Room; rooms: Room[]}> {
  return requestJson('PUT', `/api/room?id=${encodeURIComponent(id)}`, token, room);
}

export function toggleRoomStatus(token: string, id: string, ok: boolean): Promise<{room: Room; rooms: Room[]}> {
  return requestJson('PATCH', `/api/room?id=${encodeURIComponent(id)}`, token, {ok});
}

export function deleteRoom(token: string, id: string): Promise<{rooms: Room[]}> {
  return requestJson('DELETE', `/api/room?id=${encodeURIComponent(id)}`, token);
}

export async function uploadMediaFile(
  token: string,
  blob: Blob,
): Promise<{id: string; mime: string; size: number; url: string}> {
  const res = await fetch('/api/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': blob.type || 'application/octet-stream',
    },
    body: blob,
  });
  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    // ignore
  }
  if (!res.ok) {
    const message =
      typeof data.error === 'string' && data.error
        ? data.error
        : `Tải tệp thất bại (${res.status})`;
    throw new ApiError(message, res.status);
  }
  return data as {id: string; mime: string; size: number; url: string};
}
