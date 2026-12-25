# Tiến độ

Cập nhật: 2026-12-25 · Branch: `main` · Commit cuối: xem `git log -1` (commit đầu tiên: Phase 0)

## Mục tiêu hiện tại

Phase 0 (nền móng) đã xong phần tự động của Cổng 0. Tiếp theo: Phase 1 (database + đăng nhập Google/GitHub).

## Đang làm dở

- Task: chốt Cổng 0.
- Đã xong: khung monorepo, `.claude/` (hooks, lệnh, agent), CI, `packages/shared`, `apps/api`, `apps/web`, docs và hướng dẫn.
  Cổng 0 [auto] PASS: format, lint, typecheck, 58 test, build, chạy thử `dist/server.js`, chạy thử `npm run dev` (API + proxy Vite).
- **Bước tiếp theo cụ thể:**
  1. Bạn kiểm tay G0-13 (mở http://localhost:5173: trời sao, đổi sáng/tối, đổi EN, console không lỗi) và G0-14 (`curl http://localhost:3003/health`).
  2. Xem CI trên GitHub xanh chưa (G0-15).
  3. Bạn tạo `apps/api/.env` + 2 database `memory`, `memory_test` (docs/guides/local-setup.md), tạo OAuth Google/GitHub (docs/guides/oauth-google-github.md).
  4. Claude bắt đầu Phase 1 trên nhánh `feat/p1-auth`: Prisma 6 + migration đầu, harness DB thật, module auth (Arctic).
- File đang sửa: (không)

## Câu hỏi mở / bị chặn

- Node trên máy là 22.14: `npm install` vẫn báo EBADENGINE cho vài gói phụ của ESLint (cần ≥ 22.18), chỉ là cảnh báo, lint chạy bình thường.
  Nên cập nhật Node 22 lên bản mới nhất (máy có nvm-windows); khi đó có thể nâng jsdom lên 30+ (L-002).

## Lưu ý cho phiên sau

- Hook `.claude/hooks/format.mjs` (Prettier sau mỗi lần sửa file) và `verify.mjs` (typecheck + lint khi kết thúc lượt) đang bật.
- jsdom ghim ở 29.1.1 vì Node 22.14 (L-002). Dừng dev server chạy nền trên Windows phải kiểm lại cổng (L-003).
- Không đọc file bằng PowerShell `Get-Content` (L-001).

## Backlog ngắn

- [ ] G0-13, G0-14 (kiểm tay), G0-15 (CI xanh)
- [ ] Phase 1: Prisma + auth
- [ ] Menu điều hướng cho màn hình nhỏ (hiện chỉ có ở footer)
