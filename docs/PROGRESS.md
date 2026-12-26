# Tiến độ

Cập nhật: 2026-12-27 · Branch: `feat/p3-frames` (đã push, tách từ `main` `d54ce56`) · Phase 1 và 2 đã gộp vào `main`

## Mục tiêu hiện tại

Phase 3 (hệ thống khung) đã code xong và push. Cổng 3 còn chờ: ảnh gốc của khung chụp trên CI Linux (cần mở PR), bạn duyệt bộ mẫu trên Chrome và điện thoại. Deploy để sau khi xong mọi phase (D-035).

## Đang làm dở

- Spec: `docs/specs/frames.md`. Quyết định: D-033. Bài học: L-010 (lỗi kho ảnh, `.env` đổi mà API không nạp lại).
- Đã có: 38 mẫu khung trong 6 nhóm (có nhóm Ánh sáng: gradient, quầng sáng), trình chỉnh 5 tab trong form và trang chi tiết,
  viền chuyển màu tự chỉnh, hoa văn tự tải, mẫu của tôi, khung mặc định, "Chọn nhiều" trên Tường để đổi khung một lượt.
- Sửa thêm của Phase 2: câu báo lỗi nói rõ nguyên nhân, cắt ảnh kéo được cả ngang lẫn dọc, nút "Cắt lại".
- Sửa theo góp ý sau khi bạn thử: "Đổi khung" và "Lưu" dùng luôn ảnh đang cắt (`useThumbnail`), trình chỉnh vẽ mọi mẫu trên ảnh của bạn, popup đóng khi bấm ra ngoài và nhớ phần làm dở (D-034, L-011, L-012).
- Báo cáo cổng: `docs/test-reports/phase-3.md` (local, gitignore).
- **Bước tiếp theo cụ thể:**
  1. Bạn mở PR `feat/p3-frames` vào `main` (CI chỉ chạy khi có PR).
  2. CI chạy xong: tải artifact `frames-baseline`, duyệt 38 ảnh, chép vào `e2e/frames.visual.spec.ts-snapshots/` rồi commit.
  3. Kiểm tay Cổng 3 (bộ mẫu trên Chrome, điện thoại), gộp, sang Phase 4.

## Câu hỏi mở / bị chặn

- Cổng production: lúc deploy (Phase 6) chọn cổng trống bằng `ss -tlnp`; máy dev vẫn dùng 3003.
- `npm audit`: 4 high trong `@prisma/config` (chỉ CLI), cần Prisma 7; giữ Prisma 6 (D-029).
- Node máy 22.14: cảnh báo EBADENGINE; nâng Node thì nâng được jsdom 30+ (L-002).
- DNS `memory.ifanit.io.vn` → VPS đã có; nginx chưa có server block tới Phase 6.

## Lưu ý cho phiên sau

- Hook `.claude/hooks/format.mjs` và `verify.mjs` đang bật.
- Test API cần `TEST_DATABASE_URL` (tên DB chứa "test"); harness tự `migrate deploy` và chặn bảng sai collation (L-004).
- E2E chạy trên `npm run dev` sẵn có, tải ảnh thật lên Cloudinary rồi tự xoá. Test hỏng giữa chừng để lại tài khoản `e2e-*@example.com`: xoá trong Cài đặt.
- E2E trên bản build: chạy API ở cổng khác với các biến `CLOUDINARY_*` để trống (ảnh lưu đĩa máy), `vite preview` với `MEMORY_API_URL`, rồi `E2E_BASE_URL=... npx playwright test`.
- `npm run dev` của bạn ở 3003/5173: không tắt. Dừng server nền trên Windows phải kiểm cổng (L-003).

## Backlog ngắn

- [ ] Cổng 2 còn 3 mục kiểm tay: URL ảnh không ký, màn 375 px, Lighthouse trang Tường
- [ ] G0-13 phần còn lại + G0-14 (`curl http://localhost:3003/api/health`): bạn kiểm tay nếu chưa
- [ ] Chunk JS chính 608 kB (cảnh báo > 500 kB); trình soạn thảo và trình chỉnh khung đã tải lười
- [ ] Menu điều hướng cho màn hình nhỏ
- [ ] Xem lại Branding Google trước khi Publish app (Phase 6)
