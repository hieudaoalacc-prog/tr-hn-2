# Hướng dẫn dùng website Phòng trọ (Moithue)

Trang đang chạy: **https://moithuephongtro.vercel.app**

> Địa chỉ cũ `https://tr-hn-2.vercel.app` vẫn chạy bình thường (dùng làm dự phòng).
> Tên miền riêng `moithuephongtro.com` **chưa được mua** nên chưa dùng được — xem mục 6.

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

> **Xoá phòng = xoá luôn ảnh.** Ảnh/video gắn với phòng sẽ bị xoá khỏi kho lưu trữ
> (Supabase Storage → bucket `room-media`) ngay khi bấm xác nhận, nên dung lượng
> không bị rò rỉ. Tương tự, khi bạn **gỡ một ảnh** trong lúc sửa phòng thì ảnh đó
> cũng bị xoá khỏi kho. Ảnh cũ đã xoá trước đây (trước khi có tính năng này) thì
> phải xoá tay trong Supabase → Storage → `room-media`.

## 3. Dữ liệu nằm ở đâu (Supabase)

Supabase là nơi lưu toàn bộ dữ liệu. Bạn **không cần đụng vào nó** khi dùng hằng ngày.

- Bảng `rooms` — mọi phòng trọ (giá, địa chỉ, ảnh, trạng thái).
- Bảng `app_meta` — thông tin nội bộ (mật khẩu quản trị đã băm, khoá phiên đăng nhập).
- Bucket `room-media` (public) — nơi lưu ảnh/video của phòng.

> **Dung lượng bucket `room-media`** (gói Supabase Free chỉ có **1 GB**):
> tính từ dung lượng file trong bucket, không tính dung lượng database.
> Web tự nén ảnh còn ~386 KB/ảnh nên 1 GB chứa được khoảng **2.500 ảnh (~500 phòng)**.
> Xoá phòng sẽ xoá luôn ảnh nên dung lượng không bị rò rỉ.
> *Đã dọn 27 file ảnh mồ côi (từ các phòng đã xoá trước đó) — bucket còn ~142 file / ~29 MB.*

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
Dự án Vercel: <https://vercel.com/hieudao/moithuephongtro>

Biến môi trường đang set trong Vercel (Settings → Environment Variables):

| Tên | Vai trò |
|---|---|
| `SUPABASE_URL` | Địa chỉ dự án Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Khoá truy cập DB từ server (KHÔNG đưa lên frontend) |

> Khoá ký phiên đăng nhập (`session_secret`) **không** nằm ở Vercel mà nằm trong bảng
> `app_meta` của Supabase — do server tự sinh và lưu ở lần chạy đầu tiên.
> Đừng xoá dòng `session_secret` trong `app_meta`, nếu không mọi phiên đăng nhập sẽ mất hiệu lực.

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

## 6. Tên miền riêng `moithuephongtro.com` (chưa mua)

Hiện tại web chạy ở địa chỉ miễn phí `https://moithuephongtro.vercel.app`.
Tên miền `.com` **chưa được ai đăng ký** (tra cứu Verisign RDAP trả 404, whois báo "is available"), nên chưa thể trỏ DNS.

Trong Vercel (Settings → Domains) vẫn còn 2 dòng `moithuephongtro.com` và `www.moithuephongtro.com` hiện **"Invalid Configuration"** — đây là **bình thường, không phải lỗi web**, chỉ là chờ có domain rồi trỏ DNS. Có thể xoá (nút `...` → Disconnect Domain) hoặc giữ nguyên cũng được.

**Nếu sau này mua được domain**, làm đúng 3 việc:

1. Vercel → Settings → Domains → Add Existing → thêm `moithuephongtro.com` và `www.moithuephongtro.com`
   (đặt `moithuephongtro.com` làm chuyển hướng 308 sang `www.moithuephongtro.com`).
2. Tại nhà cung cấp DNS của domain, tạo 2 bản ghi:

   | Loại | Tên | Giá trị |
   |---|---|---|
   | A | `@` | `216.198.79.1` |
   | CNAME | `www` | `3ab10b00ff087368.vercel-dns-017.com` |

   (Giá trị CNAME có thể khác theo project — luôn lấy lại từ Vercel cho chính xác.)
3. Chờ DNS lan truyền (10 phút – 24 giờ), Vercel sẽ tự cấp chứng thư SSL HTTPS.

Giá tham khảo: `.com` ~$11.90/năm nếu mua trực tiếp trên Vercel.
