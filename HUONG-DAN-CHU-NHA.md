# Hướng dẫn dùng website Phòng trọ (Moithue)

Trang đang chạy: **https://tr-hn-2.vercel.app**

## 1. Khách xem phòng

Khách vào trang là thấy ngay danh sách phòng: tìm theo quận, loại phòng, mức giá, xem ảnh thật và gọi/Zalo ngay. Không cần tài khoản.

## 2. Chủ nhà đăng phòng

1. Bấm nút **Đăng nhập** góc trên bên phải → nhập tài khoản `admin-moithue` + mật khẩu bạn đã đặt.
2. Bấm **Thêm phòng** → điền Mã MT, địa chỉ, giá thuê, diện tích, loại phòng, quận…
3. Kéo thả **ảnh** vào ô "Ảnh phòng" (JPG/PNG/WebP). Trình duyệt tự nén ảnh về khoảng 1600px trước khi tải lên, nên ảnh nặng cũng tải được.
4. Bấm **Lưu và đăng phòng**. Ảnh hiện ngay trên trang.

Trên mỗi thẻ phòng (khi đã đăng nhập) có 3 nút:

| Nút | Tác dụng |
|---|---|
| **Sửa** | Sửa thông tin + thêm/xoá ảnh (bấm lần 1 mở form) |
| **Đã thuê / Còn trống** | Đánh dấu phòng đã có người thuê (ẩn khỏi danh sách khách) |
| **Xóa** | Bấm 1 lần → hiện chữ **"Xác nhận"** → bấm lần 2 nữa để xoá thật |

## 3. Dữ liệu nằm ở đâu (Supabase)

Supabase là nơi lưu toàn bộ dữ liệu. Bạn **không cần đụng vào nó** khi dùng hằng ngày.

- Bảng `rooms` — mọi phòng trọ (giá, địa chỉ, ảnh, trạng thái).
- Bảng `app_meta` — thông tin nội bộ (mật khẩu quản trị đã băm, khoá phiên đăng nhập).
- Bucket `room-media` (public) — nơi lưu ảnh/video của phòng.

Để xem trực quan: <https://supabase.com/dashboard/project/hkjvqanjrnbeidhksfyp>

- **Table Editor → `rooms`**: xem/sửa/xoá phòng trực tiếp bằng bảng.
- **Storage → `room-media`**: xem toàn bộ ảnh đã tải lên.
- **SQL Editor**: chạy câu lệnh SQL (dùng để sửa hàng loạt).

Lưu ý: **không được sửa/xoá bảng `app_meta`** — nếu hỏng thì mất đăng nhập quản trị và phải cấu hình lại.

## 4. Mỗi lần sửa code → website tự lên

Quy trình:

```
Sửa code  →  git commit  →  git push (main)  →  Vercel tự build & deploy (~1-2 phút)
```

Repo GitHub (nguồn deploy): <https://github.com/hieudaoalacc-prog/tr-hn-2>
Dự án Vercel: <https://vercel.com/hieudao/tr-hn-2>

Biến môi trường đang set trong Vercel (Settings → Environment Variables):

| Tên | Vai trò |
|---|---|
| `SUPABASE_URL` | Địa chỉ dự án Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Khoá truy cập DB từ server (KHÔNG đưa lên frontend) |
| `SESSION_SECRET` | Khoá ký phiên đăng nhập quản trị |

## 5. Cạm ơn đã đọc — ghi chú kỹ thuật cho người sửa code

**Vấn đề đã gặp và cách đã sửa (rất quan trọng, đừng làm ngược lại):**

Trên Vercel, các route nhiều phần (`/api/rooms/abc`, `/api/blob/xyz`) **không được đăng ký** và trả về 404 của Vercel (dù file `api/[...path].js` đã có trong repo).
Vì vậy toàn bộ API của web này dùng **đường dẫn 1 phần + query string**:

| Mục đích | Endpoint |
|---|---|
| Đọc tệp media | `GET /api/blob?id=<id32hex>` |
| Sửa phòng | `PUT /api/room?id=<id>` |
| Đổi trạng thái | `PATCH /api/room?id=<id>` |
| Xoá phòng | `DELETE /api/room?id=<id>` |
| Đọc 1 phòng | `GET /api/room?id=<id>` |

Nếu đổi lại thành `/api/rooms/:id` thì **sửa/xoá phòng sẽ hỏng**.

**Ảnh:** frontend tải thẳng từ Supabase
(`https://hkjvqanjrnbeidhksfyp.supabase.co/storage/v1/object/public/room-media/<id>` — xem `resolveMediaUrl` trong `src/types/room.ts`),
không đi qua `/api/blob`. Nhanh hơn và không phụ thuộc route của Vercel. Nếu muốn đổi project Supabase thì sửa hằng `SUPABASE_MEDIA_BASE` hoặc set biến `VITE_SUPABASE_URL`.

**Ba backend trong repo (giữ cho giống nhau):**

- `api/index.js` — Vercel (production, đang dùng).
- `server.ts` — chạy local / AI Studio preview.
- `functions/worker.ts` — Cloudflare Workers (dự phòng).

Sửa logic API thì nhớ sửa cả ba.

**Lệnh build kiểm tra trước khi push:**

```bash
npm run lint    # tsc --noEmit
npm run build   # vite build
```
