# Tiến độ

Cập nhật: 2026-12-26 · Branch: `feat/p1-auth` (chưa push, commit cuối `f614c73`) · Commit cuối trên `main`: `1a7d8e2` (dọn giao diện D-026)

## Mục tiêu hiện tại

Phase 1 (database + đăng nhập Google/GitHub + Cài đặt) xong trên máy. Cổng 1: mọi mục [auto], [E2E], [tay] PASS
(bạn đã đăng nhập thật Google + GitHub ngày 2026-12-25). Còn duy nhất: CI trên GitHub Actions (chưa push).

## Đang làm dở

- Task: đóng Phase 1 theo `docs/specs/auth.md`.
- Commit trên `feat/p1-auth` (chưa push): `f56d148` spec · `364fab6` thêm prisma/arctic/playwright · `f487a16` API auth ·
  `dce17ad` web đăng nhập + Cài đặt · `81e6877` E2E + CI MySQL · `f614c73` docs Phase 1.
- Đã có: Prisma 6.19 + migration `init` (collation as_ci, L-004); phiên trong DB (chỉ lưu sha256), cookie `__Host-memory` / `memory_session`;
  OAuth Google (state + PKCE) và GitHub (state); liên kết theo email đã xác minh và từ Cài đặt (`mode=link`); `/api/me`; dev-login (chỉ development);
  `ADMIN_EMAILS`; web: đăng nhập, menu tài khoản, Cài đặt, `/data-deletion`; Playwright desktop + Pixel 7; CI có MySQL 8.0 + job E2E.
- Kiểm lần cuối (2026-12-25, trước `f614c73`): format:check, lint, typecheck (gồm e2e), build PASS; 134 test (api 87 trên DB thật, web 31, shared 16); E2E 2 passed.
- Báo cáo cổng: `docs/test-reports/phase-1.md` (local, gitignore): G1-01…G1-23 PASS, G1-24 (CI) CHỜ.
- **Bước tiếp theo cụ thể:**
  1. Chờ bạn đồng ý push `feat/p1-auth` → xem CI (job `check` có MySQL, job `e2e`; `upload-artifact@v4` chưa kiểm). CI xanh thì gộp vào `main`.
  2. Phase 2 (kho kỷ niệm cá nhân): chạy `/feature`, viết `docs/specs/memories.md` trước (Cloudinary, Memory CRUD, editor Tiptap, tường ảnh, avatar).
     Tách code (lazy) cho editor/admin: build đã cảnh báo chunk JS > 500 kB.
- File đang sửa (chưa commit, phiên handoff 2026-12-26): `docs/PROGRESS.md`, `docs/ROADMAP.md` + `docs/ARCHITECTURE.md` (bỏ cổng 3003 cứng cho production).

## Câu hỏi mở / bị chặn

- Cổng production: 3003 trên VPS đã có app khác dùng. Lúc deploy (Phase 4) chọn cổng trống bằng `ss -tlnp`; máy dev vẫn dùng 3003.
- `npm audit`: 4 high trong `@prisma/config` (chỉ CLI), cần Prisma 7; giữ Prisma 6 (D-029).
- Node máy 22.14: cảnh báo EBADENGINE; nâng Node thì nâng được jsdom 30+ (L-002).
- DNS `memory.ifanit.io.vn` → VPS đã có; nginx chưa có server block tới Phase 4.

## Lưu ý cho phiên sau

- Hook `.claude/hooks/format.mjs` và `verify.mjs` đang bật. Chạy lại bộ kiểm tra đầy đủ có thể bị chế độ auto chặn: khi đó xin bạn cho phép.
- Test API cần `TEST_DATABASE_URL` (tên DB chứa "test"); harness tự `migrate deploy` và chặn bảng sai collation.
- Migration mới: `--create-only`, sửa collation rồi mới áp (L-004).
- `npm run test:e2e` dùng lại `npm run dev` đang chạy (của bạn, cổng 3003/5173: không tắt).
- jsdom ghim 29.1.1 (L-002). Dừng dev server nền trên Windows phải kiểm cổng (L-003). Không đọc file bằng `Get-Content` (L-001).

## Backlog ngắn

- [ ] Push + CI cho `feat/p1-auth`, gộp vào `main` (chờ bạn đồng ý)
- [ ] G0-13 phần còn lại + G0-14 (`curl http://localhost:3003/api/health`): bạn kiểm tay nếu chưa
- [ ] Avatar (tải về, lưu Cloudinary) ở Phase 2 (D-030)
- [ ] Tách chunk JS (lazy route) khi thêm editor
- [ ] Menu điều hướng cho màn hình nhỏ
- [ ] Xem lại Branding Google trước khi Publish app (Phase 4)
