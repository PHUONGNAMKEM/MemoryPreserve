# Kiến trúc

> Phần "Hiện có" mô tả code đang chạy. Phần "Thiết kế mục tiêu" là đích đến theo docs/ROADMAP.md; lý do từng lựa chọn ở docs/DECISIONS.md.

## Tổng quan (thiết kế mục tiêu)

```
Trình duyệt: React SPA (vi/en, theme đêm/sáng)
      │  https://memory.ifanit.io.vn  (chỉ một origin)
      ▼
nginx trên VPS (Let's Encrypt · limit_req · HSTS · CSP)
 ├─ /          → /var/www/memory (bản build Vite; đường dẫn lạ trả về index.html)
 ├─ /assets/*  → cache 1 năm (immutable)
 ├─ /api/*     → Express 127.0.0.1:<PORT> (cổng trống trên VPS, chọn lúc deploy)
 ├─ /media/*   → Express kiểm quyền → ảnh riêng: stream từ Cloudinary · ảnh cộng đồng: 302 tới URL ký
 └─ /m/:id     → Express chèn thẻ OG vào index.html (link chia sẻ có ảnh xem trước)

Express 5 (systemd "memory", Node 22)
 ├─ modules: auth · users · media · memories · frames · albums · community · moderation · admin · settings · share
 ├─ Prisma 6 → MySQL 8 (DB "memory", tên bảng snake_case chữ thường qua @@map)
 ├─ sharp: xoay đúng chiều, xoá EXIF/GPS, giới hạn số điểm ảnh, tạo LQIP
 ├─ StorageDriver → Cloudinary (upload "authenticated", eager thumb/md/lg) · FakeDriver khi test
 ├─ worker kiểm duyệt ảnh: nsfwjs + tfjs WASM trong worker_threads (Phase 5)
 └─ job định kỳ: dọn thùng rác sau 30 ngày, ảnh mồ côi sau 24 giờ, phiên hết hạn
```

**Dev:** Vite (cổng 5173) chuyển tiếp `/api` và `/media` sang Express (cổng 3003), nên vẫn chỉ một origin như production.

## Hiện có (Phase 0)

| Phần              | Đã có                                                                                                                                                                               |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api`        | `createApp()`, `/health` và `/api/health`, header bảo mật, `checkOrigin` cho request ghi, lỗi JSON `{ message, code }`, `loadEnv()` kiểm bằng zod, log pino (ẩn cookie)             |
| `apps/web`        | React Router 7 (data router), TanStack Query, i18next vi/en, theme đêm/sáng có nhớ, trời sao, layout, trang chủ, trang tạm Donate/Quy tắc/Quyền riêng tư/Điều khoản, 404, trang lỗi |
| `packages/shared` | Hằng số (danh mục, ngôn ngữ, theme, giới hạn), `toSearchText()` bỏ dấu tiếng Việt                                                                                                   |

## Hiện có (Phase 1)

| Phần              | Nội dung                                                                                                                                       |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Database          | Prisma 6 (`apps/api/prisma/schema.prisma`): users, accounts, sessions, settings, audit_logs; collation `utf8mb4_0900_as_ci` (D-028, L-004)     |
| `modules/session` | Token 32 byte, DB giữ sha256; gia hạn trượt 30 ngày; `loadSession` gắn `req.auth`; `requireUser`, `requireAdmin`; dọn phiên hết hạn mỗi 6 giờ  |
| `modules/auth`    | Arctic: Google (state + PKCE), GitHub (state); `mode=link`; dev-login chỉ ở development; `ADMIN_EMAILS` đồng bộ quyền mỗi lần đăng nhập        |
| `modules/users`   | `/api/me` GET/PATCH/DELETE, `DELETE /api/me/accounts/:provider`; `registerAccountCleanup()` cho module sau dọn dữ liệu khi xoá tài khoản       |
| `apps/web`        | `features/auth` (useMe, RequireAuth, usePreferences), `/login`, `/settings`, `/data-deletion`, menu tài khoản; `lib/api.ts` (`ApiError`)       |
| Test              | API: DB thật `memory_test` (globalSetup kiểm tên + collation, áp migration), provider giả; web: fetch giả (`test/api.mock.ts`); E2E Playwright |

## Hiện có (Phase 2)

| Phần               | Nội dung                                                                                                                                                                               |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Database           | `media`, `memories`, `storage_deletions` (D-031)                                                                                                                                       |
| `modules/media`    | `POST /api/media`, `GET /media/:id/:variant`; `StorageDriver`: Cloudinary, hoặc đĩa máy khi dev/CI không cấu hình; sharp xử lý lần lượt từng ảnh; hạn mức; avatar tải từ Google/GitHub |
| `modules/memories` | CRUD, cursor, lọc, tìm bỏ dấu, thùng rác, `/years`, `/on-this-day`, `sanitize.ts`                                                                                                      |
| `jobs/cleanup.ts`  | Mỗi giờ: thùng rác quá 30 ngày, ảnh rời quá 24 giờ, hàng chờ xoá file                                                                                                                  |
| `apps/web`         | `/wall`, `/memories/new`, `/memories/:id/edit`, `/m/:id`, `/trash`; `components/editor` (Tiptap, 44 phông D-032); trang có trình soạn thảo hoặc phông tải lười (`app/lazy.pages.ts`)   |
| Test               | Storage giả trong bộ nhớ (`test/media.helpers.ts`); E2E `memories.spec.ts` chạy trọn vòng đời một kỷ niệm trên desktop và mobile                                                       |

## Hiện có (Phase 4)

| Phần               | Nội dung                                                                                                                                                                                                                                                               |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Database           | `albums`, `album_items` (khoá chính đôi, `position`); `MediaKind.SYSTEM` cho mã QR ủng hộ; `settings`, `audit_logs` bắt đầu được dùng                                                                                                                                  |
| `modules/albums`   | `/api/albums`: tạo, xem, sửa, xoá, thêm/bớt kỷ niệm, `PUT /:id/order`. Kỷ niệm trong thùng rác vẫn giữ chỗ nhưng bị ẩn; ảnh bìa mất thì lấy kỷ niệm đầu tiên                                                                                                           |
| `modules/settings` | `GET /api/site` (phần ai cũng xem được), `/api/admin/settings` và mã QR (`requireAdmin(env)`, người khác nhận 404). Mỗi lần sửa ghi `AuditLog`. Không route nào đọc kỷ niệm riêng tư (D-014)                                                                           |
| `modules/users`    | `GET /api/me/export`: JSON gửi dần, mỗi đợt đọc 50 kỷ niệm                                                                                                                                                                                                             |
| `apps/web`         | `/albums`, `/albums/:id` (dnd-kit), `/admin`, `/donate`; `features/export` (ZIP, D-037), xuất PNG (D-036); chữ pháp lý ở `i18n/locales/*/legal.json`; trang chủ thử khung; menu điện thoại (`mobile.nav.tsx`); manifest, icon, thẻ OG, robots, sitemap trong `public/` |
| Test               | E2E trên bản build (`npm run test:e2e:build`, web 4173 có CSP, api 3103); `e2e/a11y.spec.ts` (axe, hai giao diện)                                                                                                                                                      |

## Điểm vào

- `apps/api/src/server.ts`: điểm vào production (esbuild → `dist/server.js`). Nạp `.env` nếu có, kiểm env, mở cổng, tắt êm khi nhận SIGTERM.
- `apps/api/src/dev.ts`: điểm vào `npm run dev`; đặt `NODE_ENV=development` nếu `.env` không ghi (D-021).
- `apps/web/src/main.tsx`: nạp font, CSS, i18n; tạo router; gắn providers.
- `apps/web/public/theme-init.js`: chạy trong `<head>` trước khi vẽ trang, áp theme và ngôn ngữ đã lưu (D-020).

## Module

| Thư mục                           | Trách nhiệm                                                               | Phụ thuộc vào             |
| --------------------------------- | ------------------------------------------------------------------------- | ------------------------- |
| `packages/shared`                 | Hằng số, schema zod, FrameConfig, xử lý chữ. Không phụ thuộc DOM hay Node | (không)                   |
| `apps/api/src/config`             | Đọc và kiểm biến môi trường                                               | zod                       |
| `apps/api/src/middleware`         | Header bảo mật, `checkOrigin`; sau này `requireUser`, `requireAdmin`      | `lib/http.error`          |
| `apps/api/src/modules/<feature>`  | `<f>.routes.ts` (HTTP) + `<f>.service.ts` (nghiệp vụ, Prisma)             | shared, Prisma (Phase 1+) |
| `apps/web/src/app`                | Providers, bảng route                                                     | features, pages           |
| `apps/web/src/features/<feature>` | State và UI theo tính năng (theme, auth, memories, frames...)             | shared                    |
| `apps/web/src/components`         | Layout, trời sao, UI dùng chung                                           | features/theme            |
| `apps/web/src/pages`              | Trang gắn với route                                                       | components, features      |

## Luồng chính (thiết kế)

1. **Đăng nhập (Arctic, Phase 1):** `/api/auth/:provider/start` tạo `state` + PKCE, lưu cookie 10 phút, chuyển sang Google/GitHub. `/callback` kiểm `state`, đổi code lấy token, lấy hồ sơ, tìm `Account(provider, providerAccountId)`; chưa có thì tạo User. Chỉ tự liên kết vào user cũ khi cả hai email đều đã xác minh và trùng nhau. Tạo phiên trong DB (lưu sha256 của token), đặt cookie `__Host-memory` (HttpOnly, Secure, SameSite=Lax, gia hạn trượt 30 ngày). Quay về trang trước, chỉ nhận đường dẫn nội bộ. Email trong `ADMIN_EMAILS` nhận ADMIN.
2. **Tạo kỷ niệm (Phase 2):** chọn ảnh → cắt 4:5 → nén WebP ở trình duyệt → `POST /api/media` (kiểm magic bytes, sharp mã hoá lại, trừ hạn mức, upload Cloudinary) → điền tiêu đề, danh mục, ngày, tag, album, khung, nội dung Tiptap (nháp tự lưu) → `POST /api/memories`: zod → sanitize HTML → chỉ nhận ảnh `/media/<id>` của chính user → gắn `Media.memoryId` → tính `searchText`.
3. **Xem ảnh `/media/:id/:variant`:** được xem khi là chủ ảnh, ảnh thuộc bài cộng đồng đã duyệt, hoặc admin đang duyệt bài chứa ảnh. Ảnh riêng: server stream từ Cloudinary, `Cache-Control: private, no-cache` + ETag (D-031). Ảnh cộng đồng: 302 tới URL ký, `public, max-age=3600` (D-015).
4. **ĐĂNG (Phase 5):** đồng ý Quy tắc (lưu phiên bản) → kiểm giới hạn ngày → PENDING → pipeline kiểm duyệt → APPROVED / PENDING (chờ admin) / REJECTED (kèm lý do). Sửa bài đã duyệt thì kiểm lại và ẩn khỏi feed tới khi đạt.
5. **Cộng đồng (Phase 5):** tim bật/tắt idempotent, API chỉ trả `heartCount` cho tác giả. Lưu vào "Đã lưu". Chia sẻ qua Web Share API hoặc copy link.

## Mô hình dữ liệu (thiết kế, Prisma, rút gọn)

```
User          id, displayName, avatarMediaId?, email? (unique), role USER|ADMIN, status ACTIVE|BANNED, locale vi|en,
              theme night|light, reduceMotion, defaultFrame Json?, storageUsed (byte), storageQuotaMB? (null = theo Setting),
              rulesAcceptedVersion?, phoneVerifiedAt?
Account       userId, provider GOOGLE|GITHUB, providerAccountId, email?, emailVerified      @@unique(provider, providerAccountId)
Session       id = sha256(token), userId, expiresAt, lastSeenAt, userAgent?
Media         id (cuid), ownerId, kind THUMBNAIL|CONTENT|AVATAR|FRAME_TEXTURE, storageKey (public_id Cloudinary),
              width, height, bytes, lqip, memoryId?, detachedAt?, nsfw Json? (Phase 5)
StorageDeletion storageKey (hàng chờ xoá file, D-031)
Memory        id (cuid), userId, title?, category TECH|LESSON|SHARING|TRAVEL|MOMENT|OTHER, memoryDate?, thumbnailId,
              frame Json (FrameConfig v1), contentHtml (đã sanitize), searchText, tags Json (≤ 10), isFavorite,
              visibility PRIVATE|COMMUNITY, communityStatus NONE|PENDING|APPROVED|REJECTED|HIDDEN, rejectReason?,
              publishedAt?, approvedAt?, heartCount, contentVersion, deletedAt? (thùng rác)
Album         id, userId, title, description?, coverMemoryId?        AlbumItem   albumId, memoryId, position
FrameTemplate id, userId, name, config Json
Heart, Save   userId, memoryId, createdAt (khoá chính đôi)            (Phase 5)
ModerationLog memoryId, action, reason?, details Json, actorId?, contentVersion   (Phase 5)
BannedTerm    term, category, severity BLOCK|REVIEW, lang vi|en|any, matchMode ACCENTED|NORMALIZED|REGEX   (Phase 5)
Setting       key, value Json: donate {bank, accountNo, holder, message vi/en}, donateQr (id Media), contact, defaultQuotaMB,
              announcement {enabled, vi, en}; Phase 5: communityEnabled, moderationMode, nsfwThresholds, publishDailyLimit,
              rulesVersion, requirePhoneVerification
AuditLog      actorId, action, targetType, targetId, details Json
```

## Hệ thống khung (Phase 3)

- **Dữ liệu:** `FrameConfig v1` (zod strict, `packages/shared/src/frames/config.ts`) lưu `preset` và những phần đã chỉnh: `border` (solid, double, dashed, gradient, texture), `corner`, `mat`, `glow`, `photoFilter`, `effects` (tối đa 2), `stickers` (tối đa 2, mỗi góc một cái), `caption`. **Không có độ dày viền.** 38 mẫu ở `presets.ts`; `resolveFrame()` ghép mẫu với phần đã chỉnh.
- **API** (`modules/frames`): `/api/frame-templates` (tối đa 20), `/api/frame-textures` (tối đa 10, tải lên qua `POST /api/media` với `kind=FRAME_TEXTURE`), `PATCH /api/memories/frame` đổi tối đa 100 kỷ niệm, tất cả hoặc không gì cả. `frame` nằm trong kỷ niệm, `defaultFrame` trong `/api/me`.
  Khung dùng hoa văn thì `assertOwnTexture` khoá hoa văn đó (FOR SHARE) trước khi khoá kỷ niệm hay user, để không lưu vào hoa văn đang bị xoá.
- **Web** (`features/frames`): `FrameShell` vẽ khung quanh một nội dung 4:5, `MemoryFrame` thêm ảnh thật. Viền là padding `--frame-w` + nền nên kiểu nào cũng dày như nhau. Hình vẽ của mẫu nằm ở `[data-border]`, `[data-mat]` trong `frames.css`. Thứ tự lớp: quầng sáng → viền → lớp lót → ảnh (CSS filter) → chú thích → hạt → sticker.
  Khung ra ngoài màn hình thì tạm dừng (một IntersectionObserver chung). Giảm chuyển động: media query và `[data-reduce-motion]` trên `<html>`.
- **Trình chỉnh** (`frame.editor.tsx`, trong `Dialog` dùng chung, tải lười trên Tường): vẽ mọi mẫu trên ảnh của người dùng (`photoUrl`); đóng dở thì nhớ trong `popupDrafts` theo `draftKey` (D-034); chỉ trả kết quả qua `onApply`; form giữ trong nháp, trang chi tiết và Tường gửi API. Tải và xoá hoa văn nằm ở `useTextureLibrary`, gọi từ hộp thoại chứ không từ tab, để đổi tab không mất kết quả.
- **Thêm mẫu mới:** thêm vào `presets.ts`, `frames.css`, tên vi/en trong `frames.presets`; test đo viền và ảnh so sánh tự nhận mẫu mới (ảnh gốc lấy từ artifact `frames-baseline` của CI).

## Kiểm duyệt (Phase 5)

1. Chuẩn hoá chữ: NFC, chữ thường, tạo bản có dấu và bản bỏ dấu; gỡ ký tự chèn (`s.e.x`), đổi leetspeak, gộp chữ lặp.
2. Đối chiếu `BannedTerm`: `ACCENTED` khớp bản có dấu, `NORMALIZED` khớp bản bỏ dấu, `REGEX`; luôn kiểm ranh giới từ.
3. Heuristic → REVIEW: nhiều link ngoài, có số điện thoại/email/số tài khoản, viết hoa toàn bộ, bài rất ngắn kèm link.
4. Ảnh qua mô hình NSFW; ngưỡng trong Setting; điểm lưu theo từng Media.
5. MANUAL: mọi bài vào hàng chờ. AUTO: BLOCK → từ chối, REVIEW → hàng chờ, sạch → duyệt. Bộ phân loại lỗi → hàng chờ (fail-closed).

## Bảo mật

- Phiên lưu DB, thu hồi ngay. CSRF: `checkOrigin` + SameSite=Lax.
- Mọi truy vấn lọc theo chủ sở hữu; test IDOR cho memory, media, album, frame-template. Route admin kiểm role ở server.
- Input qua zod; sanitize-html ở server + DOMPurify ở client.
- CSP của trang web: hằng `CSP` trong `apps/web/vite.config.ts` là bản gốc; `vite preview` gửi header này nên E2E bản build kiểm được, nginx phải đặt giống hệt (Phase 6, D-039). `style-src` có `'unsafe-inline'` vì nội dung kỷ niệm có màu, phông, cỡ chữ trong thuộc tính `style` (server chỉ cho qua các giá trị đã kiểm). `script-src` không nới.
- Quyền admin kiểm ở mỗi request bằng cả `role` lẫn `ADMIN_EMAILS`: gỡ email khỏi danh sách rồi khởi động lại API là phiên cũ mất quyền ngay.
- Upload: magic bytes, sharp mã hoá lại, `limitInputPixels`, tối đa 10 MB, trừ hạn mức, rate limit.
- nginx: `limit_req` cho auth, upload, đăng bài; lỗi 429 trả JSON; HSTS, nosniff, Referrer-Policy, Permissions-Policy.
- Quyền riêng tư: xem/sửa hồ sơ, tải dữ liệu (ZIP), xoá tài khoản vĩnh viễn. Không cookie theo dõi.

## Quy ước tích hợp

- Web gọi API bằng đường dẫn tương đối `/api/...` (cùng origin); cookie phiên tự gửi kèm.
- Lỗi API: `{ message, code }`; client hiện chữ theo `code` qua i18n.
- localStorage: `memory.theme`, `memory.lang`; nháp `memory.draft.<userId>.<id kỷ niệm | new>` (xoá khi đăng xuất); `memory.onThisDay.hidden`; `memory.announcement` (nội dung thông báo đã đóng).
- Env API: `NODE_ENV`, `HOST`, `PORT`, `APP_URL`, `LOG_LEVEL`; Phase 1 thêm DB và OAuth; Phase 2 thêm Cloudinary. Mẫu: `apps/api/.env.example`.
