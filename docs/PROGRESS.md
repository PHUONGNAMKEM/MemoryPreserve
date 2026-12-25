# Tiến độ

Cập nhật: 2026-12-25 · Branch: `feat/p0-design-cleanup` (chưa commit) · Commit cuối trên `main`: `f1e80d9` (Phase 0)

## Mục tiêu hiện tại

Phase 0 xong (Cổng 0 [auto] PASS, CI xanh). Đang chỉnh giao diện theo góp ý trước khi sang Phase 1 (database + đăng nhập Google/GitHub).

## Đang làm dở

- Task: bỏ phong cách "trông như AI" (D-026).
- Đã xong trên nhánh `feat/p0-design-cleanup`:
  - Logo chỉ còn chữ "Memory", favicon chữ M. Tiêu đề trang chủ bỏ gradient, bỏ huy hiệu ✨.
  - Nút chính nền đặc. Bỏ icon trang trí ở nút, footer, thẻ tính năng, trang thông tin, 404, trang lỗi.
  - 3 khung mẫu: bạc (động), giấy kem, gỗ óc chó; ảnh minh hoạ SVG tự vẽ (`apps/web/src/assets/demo/`). Theme sáng là giấy phẳng.
  - Docs: D-026 (thiết kế), D-027 (một GitHub OAuth App), D-028 (collation `utf8mb4_0900_as_ci`), hướng dẫn OAuth viết lại, ROADMAP thêm uiverse.io cho Phase 3.
  - Kiểm: format, lint, typecheck, 58 test, build PASS; chụp màn hình bản build bằng Edge headless (desktop 1440, 520, 404).
- **Bước tiếp theo cụ thể:**
  1. Chờ bạn cho phép commit + push nhánh này (rồi gộp vào `main`).
  2. Bạn: tạo OAuth Google + GitHub, tạo DB `memory`, `memory_test` (collation as_ci), điền `apps/api/.env` (DATABASE_URL, TEST_DATABASE_URL, GOOGLE__, GITHUB__, ADMIN_EMAILS). Cloudinary đã điền.
  3. Claude: Phase 1 trên nhánh `feat/p1-auth` (cần đồng ý cài `prisma`, `@prisma/client`, `arctic`, `@playwright/test`).
- File đang sửa: (không)

## Câu hỏi mở / bị chặn

- Node trên máy là 22.14: `npm install` báo EBADENGINE cho vài gói phụ của ESLint (cần ≥ 22.18), chỉ là cảnh báo.
  Nên cập nhật Node 22 lên bản mới nhất (máy có nvm-windows); khi đó có thể nâng jsdom lên 30+ (L-002).
- DNS `memory.ifanit.io.vn` → VPS đã có (kiểm bằng nslookup). nginx chưa có server block cho tên này tới Phase 4,
  nên mở thử lúc này sẽ thấy trang mặc định của nginx hoặc lỗi chứng chỉ: bình thường.

## Lưu ý cho phiên sau

- Hook `.claude/hooks/format.mjs` (Prettier sau mỗi lần sửa file) và `verify.mjs` (typecheck + lint khi kết thúc lượt) đang bật.
- jsdom ghim ở 29.1.1 vì Node 22.14 (L-002). Dừng dev server chạy nền trên Windows phải kiểm lại cổng (L-003).
- Không đọc file bằng PowerShell `Get-Content` (L-001).
- Edge headless không thu cửa sổ hẹp hơn khoảng 500px: ảnh chụp 390px bị cắt mép phải, không phải lỗi bố cục. Kiểm mobile thật bằng Playwright (Phase 1+).

## Backlog ngắn

- [ ] G0-13 phần còn lại (console không lỗi, nút sáng/tối, EN) + G0-14 (`curl http://localhost:3003/health`): bạn kiểm tay
- [ ] Phase 1: Prisma + auth
- [ ] Menu điều hướng cho màn hình nhỏ (hiện chỉ có ở footer)
