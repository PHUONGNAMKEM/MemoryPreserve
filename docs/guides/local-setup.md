# Chạy dự án trên máy (Windows)

Yêu cầu: Node 22 (khuyên dùng bản 22 mới nhất, tối thiểu 22.13), npm 10, Git. MySQL80 cần từ Phase 1.

## Phase 0

1. Ở thư mục gốc: `npm install`.
2. (Không bắt buộc) Sao chép `apps/api/.env.example` thành `apps/api/.env`. Không có file này, `npm run dev` vẫn chạy với giá trị mặc định.
3. Trong PowerShell: `npm run dev` → web http://localhost:5173, API http://localhost:3003/health.
4. Kiểm tra: `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

## Phase 1: database

1. Mở MySQL bằng Workbench, hoặc trong PowerShell (bạn tự gõ mật khẩu khi được hỏi):
   ```powershell
   & "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p
   ```
2. Tạo 2 database (collation **phân biệt dấu**, D-028):
   ```sql
   CREATE DATABASE memory CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_ci;
   CREATE DATABASE memory_test CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_ci;
   ```
   Kiểm lại: `SHOW CREATE DATABASE memory;` phải có `utf8mb4_0900_as_ci`. Gõ `exit` để thoát.
3. Điền vào `apps/api/.env` (thay `<mat-khau>`; ký tự đặc biệt trong mật khẩu phải mã hoá URL, ví dụ `@` → `%40`):
   ```
   DATABASE_URL="mysql://root:<mat-khau>@127.0.0.1:3306/memory"
   TEST_DATABASE_URL="mysql://root:<mat-khau>@127.0.0.1:3306/memory_test"
   ```
   Tên DB test bắt buộc chứa chữ `test`: harness từ chối DB khác để không xoá nhầm dữ liệu thật.
4. Thêm biến đăng nhập (docs/guides/oauth-google-github.md) và Cloudinary (docs/guides/cloudinary.md, cần từ Phase 2).

## Gặp lỗi

| Hiện tượng                              | Cách xử lý                                                                                        |
| --------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `Port 5173 is already in use`           | Một dự án khác đang chạy Vite. Tắt nó, hoặc tạm đổi `server.port` trong `apps/web/vite.config.ts` |
| API báo `APP_URL is required...`        | `apps/api/.env` có `NODE_ENV=production`. Ở máy dev để `NODE_ENV=development`                     |
| Cảnh báo `EBADENGINE` khi `npm install` | Node trên máy cũ hơn yêu cầu của vài gói. Cập nhật Node 22 lên bản mới nhất                       |
