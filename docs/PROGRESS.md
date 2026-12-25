# Tiến độ

Cập nhật: 2026-12-25 · Branch: `feat/p1-auth` (chưa push) · Commit cuối trên `main`: `1a7d8e2` (dọn giao diện D-026)

## Mục tiêu hiện tại

Phase 1 (database + đăng nhập Google/GitHub + Cài đặt) đã code xong, Cổng 1 [auto] và [E2E] PASS trên máy.
Còn mục [tay]: đăng nhập thật bằng Google và GitHub trên localhost.

## Đang làm dở

- Task: Phase 1 theo `docs/specs/auth.md`.
- Đã xong trên nhánh `feat/p1-auth`:
  - Prisma 6.19 + migration `init` (User, Account, Session, Setting, AuditLog), collation as_ci (L-004).
  - Phiên trong DB (chỉ lưu sha256), cookie `__Host-memory` (production) / `memory_session` (dev), gia hạn trượt 30 ngày.
  - OAuth Google (state + PKCE) và GitHub (state), quy tắc liên kết theo email đã xác minh, liên kết thêm từ Cài đặt (`mode=link`).
  - `/api/me` (GET/PATCH/DELETE), gỡ liên kết, đăng xuất, dev-login (chỉ development), `ADMIN_EMAILS`.
  - Web: trang đăng nhập, menu tài khoản, Cài đặt (tên, ngôn ngữ, theme, giảm hiệu ứng, tài khoản liên kết, xoá tài khoản), `/data-deletion`.
  - Playwright (desktop + Pixel 7), CI có MySQL 8.0 và job E2E.
  - Kiểm: 134 test (api 87 trên DB thật, web 31, shared 16) + 2 E2E PASS; format, lint, typecheck, build PASS.
- **Bước tiếp theo cụ thể:**
  1. Bạn: đăng nhập thật Google + GitHub ở http://localhost:5173/login, thử "Liên kết" nhà cung cấp còn lại trong Cài đặt.
  2. Push `feat/p1-auth` để CI chạy (MySQL + E2E chưa từng chạy trên GitHub Actions), rồi gộp vào `main`.
  3. Phase 2: kho kỷ niệm cá nhân (Cloudinary, Memory CRUD, editor, tường ảnh). Viết spec trước.
- File đang sửa: (không)

## Câu hỏi mở / bị chặn

- `npm audit`: 4 lỗi high nằm trong `@prisma/config` (chỉ dùng lúc chạy CLI). Bản sửa cần Prisma 7, giữ Prisma 6 (D-029).
- Node trên máy là 22.14: vài gói báo EBADENGINE (chỉ là cảnh báo). Nâng Node thì có thể nâng jsdom lên 30+ (L-002).
- DNS `memory.ifanit.io.vn` → VPS đã có. nginx chưa có server block tới Phase 4.

## Lưu ý cho phiên sau

- Hook `.claude/hooks/format.mjs` và `verify.mjs` đang bật.
- Test API cần `TEST_DATABASE_URL` (tên DB chứa "test"); harness tự `migrate deploy` và chặn bảng sai collation.
- Migration mới: `--create-only`, sửa collation rồi mới áp (L-004).
- `npm run test:e2e` dùng lại `npm run dev` đang chạy; nếu không có thì Playwright tự bật.
- jsdom ghim 29.1.1 (L-002). Dừng dev server nền trên Windows phải kiểm cổng (L-003). Không đọc file bằng `Get-Content` (L-001).

## Backlog ngắn

- [ ] Cổng 1 [tay]: đăng nhập thật Google/GitHub (bạn kiểm)
- [ ] G0-13 phần còn lại + G0-14 (`curl http://localhost:3003/api/health`): bạn kiểm tay nếu chưa
- [ ] Avatar (tải về, lưu Cloudinary) ở Phase 2 (D-030)
- [ ] Menu điều hướng cho màn hình nhỏ
- [ ] Xem lại Branding Google trước khi Publish app (Phase 4)
