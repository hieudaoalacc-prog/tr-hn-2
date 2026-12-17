# Đưa Moithue lên Vercel miễn phí

Mã nguồn này dùng **Vercel Hobby** và **Supabase Free**. Không cần thanh toán.

## 1. Tạo dữ liệu trên Supabase

1. Mở project Supabase đã tạo.
2. Vào **SQL Editor** → **New query**.
3. Mở file `supabase.sql` trong repo, dán toàn bộ nội dung và bấm **Run**.

Lệnh này tạo bảng phòng, nơi lưu cấu hình quản trị và bucket ảnh `room-media`. Trình duyệt không có quyền truy cập trực tiếp vào database.

## 2. Lấy hai biến môi trường

Trong Supabase vào **Project Settings** → **API**:

- `SUPABASE_URL`: Project URL
- `SUPABASE_SERVICE_ROLE_KEY`: chọn secret/service_role key (không phải anon key)

Tại Vercel, mở project → **Settings** → **Environment Variables** và thêm hai biến trên cho Production, Preview và Development.

Tùy chọn: thêm `SESSION_SECRET` là chuỗi ngẫu nhiên dài ít nhất 32 ký tự. Nếu không thêm, website sẽ tự tạo khóa phiên một lần trong Supabase.

## 3. Triển khai

Vercel tự build khi có commit mới trên nhánh `main`.

- Framework: Vite
- Build command: `npm run build`
- Output directory: `dist`

Sau khi deploy lần đầu, mở website, bấm **Quản trị** rồi đặt mật khẩu (ít nhất 8 ký tự). Chỉ người biết mật khẩu này mới có thể đăng, sửa, ẩn hoặc xóa phòng.

## Giới hạn miễn phí

- Ảnh: tối đa 4 MB/tệp (ảnh thường được nén tự động trước khi tải).
- Video lớn không nên tải qua Vercel Hobby; dùng liên kết YouTube/Facebook hoặc dịch vụ video riêng nếu cần.
- Supabase Free phù hợp cho website mới, lưu phòng và ảnh cơ bản.
