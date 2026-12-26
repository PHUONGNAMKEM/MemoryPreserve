# Tiến độ

Cập nhật: 2026-12-26 · Branch: `feat/p2-memories` (chưa push, tách từ `feat/p1-auth`) · `main` đang ở `1a7d8e2`

## Mục tiêu hiện tại

Phase 2 (kho kỷ niệm cá nhân) đã code xong trên máy, đã sửa hết góp ý của `reviewer`. Cổng 2 còn chờ: Cloudinary thật, màn 375 px, Lighthouse, CI.

## Đang làm dở

- Spec: `docs/specs/memories.md`. Quyết định: D-031 (lưu ảnh, xung đột khi sửa), D-032 (44 phông). Bài học: L-005 tới L-009.
- Đã có: tải ảnh (sharp, hạn mức, Cloudinary hoặc đĩa máy ở dev), kỷ niệm (thêm, sửa, yêu thích, tìm bỏ dấu, lọc, thùng rác 30 ngày),
  trình soạn thảo Tiptap, Tường, chi tiết, "Ngày này năm xưa", nháp tự lưu, avatar, dung lượng trong Cài đặt, job dọn dẹp.
- Kiểm lần cuối (2026-12-26): format:check, lint, typecheck, build PASS; 256 test PASS; E2E 4/4 PASS trên bản build production, ảnh lưu đĩa máy.
- Báo cáo cổng: `docs/test-reports/phase-2.md` (local, gitignore).
- **Bước tiếp theo cụ thể:**
  1. Bạn sửa `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` trong `apps/api/.env` (xem mục bị chặn), rồi thử tải ảnh thật.
  2. Mở PR `feat/p1-auth` → `main`, xem CI (job `check`, `e2e`), gộp.
  3. Bạn đồng ý thì push `feat/p2-memories`, mở PR sau khi Phase 1 đã gộp.
  4. Kiểm tay Cổng 2, xong thì sang Phase 3 (hệ thống khung).

## Câu hỏi mở / bị chặn

- Cloudinary: `CLOUDINARY_API_KEY` trong `.env` không phải dãy số, có vẻ bị đổi chỗ với secret. API từ chối khởi động tới khi sửa. Nên tạo khoá mới và tắt khoá cũ.
- Cổng production: lúc deploy (Phase 4) chọn cổng trống bằng `ss -tlnp`; máy dev vẫn dùng 3003.
- `npm audit`: 4 high trong `@prisma/config` (chỉ CLI), cần Prisma 7; giữ Prisma 6 (D-029).
- Node máy 22.14: cảnh báo EBADENGINE; nâng Node thì nâng được jsdom 30+ (L-002).
- DNS `memory.ifanit.io.vn` → VPS đã có; nginx chưa có server block tới Phase 4.

## Lưu ý cho phiên sau

- Hook `.claude/hooks/format.mjs` và `verify.mjs` đang bật.
- Test API cần `TEST_DATABASE_URL` (tên DB chứa "test"); harness tự `migrate deploy` và chặn bảng sai collation (L-004).
- E2E trên bản build: chạy API ở cổng khác với các biến `CLOUDINARY_*` để trống (ảnh lưu đĩa máy), `vite preview` với `MEMORY_API_URL`, rồi `E2E_BASE_URL=... npx playwright test`.
- `npm run dev` của bạn ở 3003/5173: không tắt. Dừng server nền trên Windows phải kiểm cổng (L-003).

## Backlog ngắn

- [ ] CI cho `feat/p1-auth`, gộp vào `main`
- [ ] G0-13 phần còn lại + G0-14 (`curl http://localhost:3003/api/health`): bạn kiểm tay nếu chưa
- [ ] Chunk JS chính 577 kB (cảnh báo > 500 kB); trình soạn thảo đã tải lười
- [ ] Menu điều hướng cho màn hình nhỏ
- [ ] Xem lại Branding Google trước khi Publish app (Phase 4)
