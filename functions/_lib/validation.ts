import {isValidMediaRef, type RoomInput} from '../../src/types/room';

export function jsonResponse(data: unknown, status = 200, extraHeaders?: HeadersInit): Response {
  const headers = new Headers(extraHeaders);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(data), {status, headers});
}

export function errorResponse(message: string, status = 400): Response {
  return jsonResponse({error: message}, status);
}

export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export function cleanText(val: unknown, maxLen: number): string {
  return String(val ?? '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function cleanStringArray(val: unknown, maxItems = 30): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => cleanText(item, 60))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function sanitizeRoomInput(
  body: unknown,
): {ok: true; data: RoomInput} | {ok: false; error: string} {
  if (!body || typeof body !== 'object') {
    return {ok: false, error: 'Dữ liệu phòng không hợp lệ.'};
  }
  const b = body as Record<string, unknown>;
  const code = cleanText(b.code, 40);
  const addr = cleanText(b.addr, 240);
  const dist = cleanText(b.dist, 80);
  const type = cleanText(b.type, 60);
  const price = Math.round(Number(b.price) || 0);
  const area = cleanText(b.area, 20);
  const beds = cleanText(b.beds, 40);
  const wash = cleanText(b.wash, 60);
  const ev = b.ev === 'y' || b.ev === 'n' ? b.ev : '';
  const pet = b.pet === 'y' || b.pet === 'n' ? b.pet : '';
  const fur = cleanStringArray(b.fur, 20);
  const ut = cleanStringArray(b.ut, 20);
  const fee = cleanText(b.fee, 300);
  const desc = cleanText(b.desc, 3000);
  const imgs = Array.isArray(b.imgs)
    ? b.imgs.filter((x): x is string => typeof x === 'string' && isValidMediaRef(x)).slice(0, 20)
    : [];
  const vid = typeof b.vid === 'string' && isValidMediaRef(b.vid) ? b.vid : undefined;
  const ok = b.ok !== false;

  if (!code || !addr) {
    return {ok: false, error: 'Vui lòng nhập đầy đủ Mã MT và địa chỉ.'};
  }
  if (price < 100_000 || price > 1_000_000_000) {
    return {ok: false, error: 'Giá thuê phải nằm trong khoảng 100.000đ đến 1 tỷ/tháng.'};
  }

  return {
    ok: true,
    data: {
      code,
      addr,
      dist,
      type: type || 'Khép kín',
      price,
      area,
      beds,
      wash,
      ev,
      pet,
      fur,
      ut,
      fee,
      desc,
      imgs,
      vid,
      ok,
    },
  };
}

function asciiAt(buf: Uint8Array, start: number, end: number): string {
  let out = '';
  for (let i = start; i < end && i < buf.length; i += 1) {
    out += String.fromCharCode(buf[i]);
  }
  return out;
}

export function detectMediaType(
  buf: Uint8Array,
  contentTypeHeader?: string | null,
): {kind: 'image' | 'video'; ext: string; mime: string} | null {
  if (buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return {kind: 'image', ext: 'jpg', mime: 'image/jpeg'};
  }
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return {kind: 'image', ext: 'png', mime: 'image/png'};
  }
  // GIF: GIF8
  if (asciiAt(buf, 0, 4) === 'GIF8') {
    return {kind: 'image', ext: 'gif', mime: 'image/gif'};
  }
  // WEBP: RIFF....WEBP
  if (asciiAt(buf, 0, 4) === 'RIFF' && asciiAt(buf, 8, 12) === 'WEBP') {
    return {kind: 'image', ext: 'webp', mime: 'image/webp'};
  }
  // WEBM / Matroska: 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return {kind: 'video', ext: 'webm', mime: 'video/webm'};
  }
  // ISO Base Media (MP4 / AVIF / HEIC): 'ftyp' at offset 4
  if (asciiAt(buf, 4, 8) === 'ftyp') {
    const brand = asciiAt(buf, 8, 12).toLowerCase();
    if (brand === 'avif' || brand === 'avis') {
      return {kind: 'image', ext: 'avif', mime: 'image/avif'};
    }
    if (brand === 'heic' || brand === 'heix' || brand === 'mif1') {
      return {kind: 'image', ext: 'heic', mime: 'image/heic'};
    }
    if ((contentTypeHeader || '').includes('video/mp4') || /^isom|mp41|mp42|avc1|qt/.test(brand)) {
      return {kind: 'video', ext: 'mp4', mime: 'video/mp4'};
    }
    return {kind: 'video', ext: 'mp4', mime: 'video/mp4'};
  }
  return null;
}
