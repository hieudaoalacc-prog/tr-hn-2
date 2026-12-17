# Hướng dẫn đẩy lên GitHub & Deploy lên Cloudflare Workers (D1 + R2)

## 1. Đẩy code lên GitHub
`.gitignore` đã được cấu hình để bỏ qua `node_modules/`, `dist/`, `data/`, `.env*`, `.wrangler/`, `.dev.vars`, `bun.lock`.

## 2. Tạo Database D1 và Kho ảnh/video R2 trên Cloudflare
1. Vào **Cloudflare Dashboard** → **Storage & Databases** → **D1 SQL Database** → **Create**:
   - Đặt tên: `moithue-db`
   - (Tuỳ chọn) Mở tab **Console** của `moithue-db` và chạy nội dung file `schema.sql` (nếu quên bước này, app cũng tự động tạo bảng và 3 phòng mẫu ở lần truy cập đầu tiên).
2. Vào **R2 Object Storage** → **Create bucket**:
   - Đặt tên: `moithue-media`

## 3. Tạo dự án trên Cloudflare Workers từ GitHub
1. Vào **Workers & Pages** → **Create** → **Import a repository** (chọn repo GitHub của bạn).
2. Cấu hình Build & Deploy:
   - **Build command**: `npm run build`
   - **Deploy command**: `npx wrangler deploy`
   - (File `wrangler.toml` đã khai báo `main = "functions/worker.ts"` và `[assets] directory = "./dist"` sẵn sàng cho `wrangler deploy`).
3. Nhấn **Save and Deploy**.

## 4. Gắn Binding & Biến môi trường (quan trọng)
Sau khi tạo xong Worker, vào **Settings** → **Bindings** (hoặc **Variables and Secrets**):
1. **D1 database binding**:
   - Variable name: `DB`
   - D1 database: chọn `moithue-db`
2. **R2 bucket binding**:
   - Variable name: `MEDIA_BUCKET`
   - R2 bucket: chọn `moithue-media`
3. **Variables / Secrets** (tùy chọn nhưng khuyên dùng):
   - `ADMIN_PASSCODE`: mật khẩu quản trị (nếu không đặt, lần đầu bấm "Quản trị" trên web sẽ hiện màn hình tự tạo mật khẩu và lưu vào D1).
   - `SESSION_SECRET`: chuỗi ngẫu nhiên dài (ít nhất 32 ký tự) để ký token đăng nhập.
4. Vào **Deployments** → **Retry deployment** (hoặc deploy lại) để áp dụng bindings mới.
