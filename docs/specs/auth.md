# Spec: Phase 1 · Database, đăng nhập và tài khoản

- **Mục tiêu / người dùng:** người dùng đăng nhập bằng Google hoặc GitHub, có tài khoản và trang Cài đặt. Đây là nền cho kho kỷ niệm (Phase 2).
- **Phạm vi:**
  - Làm: Prisma + MySQL, module auth (Arctic), phiên trong DB, `/api/me`, trang đăng nhập, Cài đặt, `/data-deletion`, Playwright, CI có MySQL.
  - KHÔNG làm: avatar (cần lưu ảnh lên Cloudinary, chuyển sang Phase 2; tạm hiện chữ cái đầu), Facebook/TikTok (D-005), trang admin.

## Tiêu chí chấp nhận (mỗi dòng thành một test)

- [ ] Đăng nhập lần đầu tạo User + Account; đăng nhập lại dùng đúng User cũ.
- [ ] Callback sai `state` hoặc thiếu cookie state → 400 `BAD_OAUTH_STATE`.
- [ ] `redirect` chỉ nhận đường dẫn nội bộ (`/...`); `https://evil...`, `//evil`, `/\evil` → về `/`.
- [ ] Tự liên kết vào user cũ chỉ khi email từ nhà cung cấp **đã xác minh** và trùng; email chưa xác minh → tạo user mới, không liên kết.
- [ ] Production: cookie `__Host-memory` có HttpOnly, Secure, SameSite=Lax, Path=/, không có Domain.
- [ ] Logout xoá phiên trong DB; cookie cũ gọi `/api/me` → 401.
- [ ] Phiên hết hạn → 401. Phiên được gia hạn trượt 30 ngày.
- [ ] User bị khoá (BANNED): mọi phiên bị từ chối (401) và bị xoá.
- [ ] Email trong `ADMIN_EMAILS` nhận ADMIN khi đăng nhập; bị bỏ khỏi danh sách thì về USER ở lần đăng nhập sau.
- [ ] `POST /api/auth/dev-login` chỉ có khi `NODE_ENV=development`; production và test → 404.
- [ ] `PATCH /api/me` kiểm zod (tên 1–50 ký tự, locale vi|en, theme night|light, reduceMotion boolean); sai → 400.
- [ ] `DELETE /api/me/accounts/:provider`: còn 1 tài khoản liên kết → 409 `LAST_ACCOUNT`.
- [ ] `DELETE /api/me` (body `{ confirm: "DELETE" }`) xoá User, Account, Session; phiên cũ → 401.
- [ ] **IDOR:** user B không đọc, sửa, xoá được dữ liệu tài khoản của A (mọi route chỉ dùng user từ phiên, không nhận userId từ client).
- [ ] Request ghi không có Origin đúng → 403 (đã có `checkOrigin`).
- [ ] Harness từ chối `TEST_DATABASE_URL` không chứa "test" và DB không phải collation `utf8mb4_0900_as_ci` (D-028).
- [ ] [E2E] dev-login → Cài đặt → đổi ngôn ngữ (lưu vào tài khoản) → đăng xuất.
- [ ] [tay] Đăng nhập thật bằng Google và GitHub trên localhost.

## Thiết kế kỹ thuật

**Database** (`apps/api/prisma/schema.prisma`, tên bảng snake_case qua `@@map`):

- `User`: id (cuid), displayName, email? (unique), role USER|ADMIN, status ACTIVE|BANNED, locale, theme, reduceMotion, storageUsed, storageQuotaMB?, rulesAcceptedVersion?, phoneVerifiedAt?, createdAt, updatedAt.
- `Account`: userId, provider GOOGLE|GITHUB, providerAccountId, email?, emailVerified · `@@unique(provider, providerAccountId)`.
- `Session`: id = sha256(token) hex, userId, expiresAt, lastSeenAt, userAgent?.
- `Setting`: key (PK), value Json. `AuditLog`: actorId?, action, targetType, targetId?, details Json, createdAt.
- Xoá User thì cascade Account và Session.

**API** (`apps/api/src/modules/`):

- `auth/`: registry provider (google, github nếu có đủ biến env; `fake` chỉ được tiêm trong test), `GET /api/auth/providers`,
  `GET /api/auth/:provider/start?redirect=`, `GET /api/auth/:provider/callback`, `POST /api/auth/logout`, `POST /api/auth/dev-login`.
  Cookie tạm `memory_oauth` (HttpOnly, 10 phút) giữ state, code verifier (PKCE) và đường dẫn quay về.
  Redirect URI = `APP_URL + /api/auth/<provider>/callback`, luôn gửi tường minh (D-027).
- `session/`: token 32 byte ngẫu nhiên, DB chỉ lưu sha256; `lastSeenAt` cập nhật tối đa 1 lần/giờ; middleware `loadSession`, `requireUser`, `requireAdmin`.
  Cookie: `__Host-memory` ở production; `memory_session` (không Secure) ở máy dev vì chạy http.
- `users/`: `GET/PATCH/DELETE /api/me`, `DELETE /api/me/accounts/:provider`. Xoá tài khoản là một service; module sau đăng ký phần dọn dữ liệu riêng.
- `createApp({ env, logger, db, providers? })`: tiêm PrismaClient và provider để test dùng DB thật + provider giả.
- `config/env.ts` thêm: `DATABASE_URL` (bắt buộc), `GOOGLE_*`, `GITHUB_*` (thiếu thì provider đó tắt), `ADMIN_EMAILS`.
- Build: `@prisma/client` để ngoài bundle esbuild; `prisma generate` chạy ở `postinstall` của `apps/api`.

**Test:**

- Vitest `globalSetup` (project api): kiểm tên DB chứa "test" và collation, chạy `prisma migrate deploy` vào `TEST_DATABASE_URL`.
- Các file test API chạy tuần tự (`fileParallelism: false`), xoá dữ liệu các bảng trước mỗi test.
- CI: thêm service `mysql:8.0` tạo sẵn `memory_test` (as_ci) với mật khẩu giả chỉ dùng trong CI.
- Playwright (`e2e/`, Chromium): chạy `npm run dev` với DB `memory` ở máy, đăng nhập qua dev-login.

**Web:**

- `features/auth/`: `useMe` (TanStack Query, 401 → chưa đăng nhập), `RequireAuth` (chưa đăng nhập → `/login?redirect=...`).
- Trang `/login` (nút Google, GitHub; chỉ hiện provider đang bật), `/settings`, `/data-deletion`.
- Header: chưa đăng nhập hiện "Đăng nhập"; đã đăng nhập hiện chữ cái đầu của tên + menu Cài đặt / Đăng xuất (theo D-026: chữ, không icon trang trí).
- Đăng nhập xong: locale và theme lưu trong tài khoản được áp dụng.

## Bảo mật / riêng tư

- Mọi route `/api/me*` lấy user từ phiên, không nhận id từ client. Test IDOR với 2 user.
- Không log token, cookie, secret (pino đã redact cookie, authorization, set-cookie).
- Không lưu access token của nhà cung cấp; chỉ dùng một lần để lấy hồ sơ.
- Nhà cung cấp trả lỗi hoặc người dùng bấm huỷ → về `/login?error=...`, không lộ chi tiết lỗi.

## Chữ hiển thị

Khoá mới `auth.*`, `settings.*`, `pages.dataDeletion.*` (vi + en) trong `common.json`. Tách namespace khi file lớn.

## Rủi ro / câu hỏi mở

- Arctic 3.7 cho GitHub: kiểm xem có PKCE không; không có thì dùng state (GitHub OAuth App vẫn an toàn với state + client secret).
- `npx playwright install chromium` tải khoảng 150 MB về máy.
- Prisma đọc `apps/api/.env` khi chạy lệnh trong `apps/api`; Claude không đọc file này. Thiếu biến thì `loadEnv()` báo **tên** biến thiếu lúc khởi động.

## Kế hoạch các bước (mỗi bước một commit)

1. `chore`: cài `prisma` 6.19, `@prisma/client` 6.19, `arctic` 3.7, `@playwright/test` 1.66; thêm biến env + `.env.example`.
2. `feat`: schema Prisma + migration đầu tiên + harness DB test (globalSetup, kiểm tên và collation).
3. `feat`: session service + middleware + `/api/me` (kèm test IDOR).
4. `feat`: OAuth Google/GitHub + provider giả + dev-login + quy tắc liên kết + ADMIN_EMAILS.
5. `feat(web)`: `useMe`, `/login`, `RequireAuth`, menu header, `/settings`, `/data-deletion`.
6. `test`: Playwright E2E + CI có MySQL.
7. `docs`: ARCHITECTURE, DECISIONS, ROADMAP, PROGRESS; chạy `/gate 1`.
