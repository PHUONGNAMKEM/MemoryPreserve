# Spec: Phase 2 · Kho kỷ niệm cá nhân

- **Mục tiêu / người dùng:** người đã đăng nhập tạo, xem, sửa, xoá kỷ niệm riêng tư của mình: thumbnail 4:5 bắt buộc, tiêu đề tuỳ chọn,
  danh mục, ngày kỷ niệm, tag, nội dung soạn kiểu Word có ảnh. Kỷ niệm hiện thành Tường ảnh, có thùng rác 30 ngày và "Ngày này năm xưa".
- **Phạm vi:**
  - Làm: Media (Cloudinary + driver cục bộ/giả), avatar từ Google/GitHub, Memory CRUD, tìm kiếm, lọc, cursor, thùng rác, job dọn dẹp,
    sanitize, editor Tiptap, cắt ảnh 4:5, nháp tự lưu, Tường, trang chi tiết, "Ngày này năm xưa".
  - KHÔNG làm: Album và lọc theo album (Phase 4), trình chỉnh khung (Phase 3: tạm một khung "Nét mảnh" cố định), xuất PNG (Phase 4),
    ĐĂNG cộng đồng (Phase 5), ảnh cộng đồng 302 tới CDN (Phase 5).

## Tiêu chí chấp nhận (mỗi dòng thành một test)

Media

- [ ] `POST /api/media` (multipart, field `image`, `kind` THUMBNAIL|CONTENT) nhận JPEG/PNG/WebP ≤ 10 MB, trả `{ id, width, height, lqip }`.
- [ ] Kiểm bằng magic bytes, không tin `Content-Type`: PNG giả (đổi đuôi), SVG, GIF, file rỗng → 400 `BAD_IMAGE`. > 10 MB → 413 `FILE_TOO_LARGE`.
- [ ] Ảnh lớn quá `limitInputPixels` (ảnh bom) → 400 `BAD_IMAGE`, không làm sập server.
- [ ] JPEG có EXIF GPS → bản lưu không còn EXIF; ảnh xoay theo EXIF Orientation trước khi xoá EXIF.
- [ ] THUMBNAIL phải đúng tỉ lệ 4:5 (sai số 1%) → khác thì 400 `BAD_ASPECT`.
- [ ] Vượt hạn mức (byte đã dùng + ảnh mới > hạn mức) → 413 `QUOTA_EXCEEDED`, không upload lên storage. Upload xong `storageUsed` tăng đúng.
- [ ] `GET /media/:id/:variant` (thumb|md|lg): chủ ảnh → 200, `Cache-Control: private, no-cache` + ETag (đăng xuất rồi thì 404), `Content-Type: image/webp`.
- [ ] **IDOR:** user B, khách chưa đăng nhập, id không tồn tại, variant lạ → cùng 404 (không phân biệt được ảnh có tồn tại hay không).
- [ ] Job dọn ảnh mồ côi: Media chưa gắn vào kỷ niệm sau 24 giờ bị xoá khỏi storage + DB, `storageUsed` giảm đúng. Ảnh đã gắn thì giữ.
- [ ] Rate limit upload: quá 30 ảnh / 10 phút / user → 429 `RATE_LIMITED`.

Avatar

- [ ] Đăng nhập lần đầu (hoặc chưa có avatar): tải ảnh từ URL của Google/GitHub (chỉ host cho phép, ≤ 2 MB, timeout 5 giây), lưu thành Media `AVATAR`.
      Lỗi tải ảnh không làm hỏng đăng nhập. `/api/me` trả `avatarUrl` dạng `/media/<id>/lg` hoặc null. Avatar không tính vào hạn mức.

Memory

- [ ] `POST /api/memories` hợp lệ → 201. zod: `thumbnailId` bắt buộc, tiêu đề ≤ 120, danh mục thuộc 6 loại, `memoryDate` (YYYY-MM-DD, không ở tương lai quá 1 ngày), tag ≤ 10 (mỗi tag 1–30 ký tự, không trùng).
- [ ] `thumbnailId` hoặc ảnh `/media/<id>/…` trong nội dung không thuộc user (hoặc sai kind, hoặc đã gắn bài khác) → 400 `BAD_MEDIA`.
- [ ] Sanitize: gỡ `<script>`, `onerror`, `style` lạ, link `javascript:`, `<iframe>`, ảnh từ ngoài; giữ đậm/nghiêng/gạch chân, căn lề, cỡ chữ, phông chữ, màu chữ và màu nền hợp lệ (`#rgb`, `#rrggbb`, `rgb(...)`).
- [ ] `searchText` (bỏ dấu, đ→d) tính ở server; tìm không phân biệt dấu: "da lat" và "ĐÀ LẠT" đều ra "Đà Lạt"; `%`, `_` là ký tự thường.
- [ ] `GET /api/memories`: cursor không trùng, không sót qua 3 trang (kể cả khi nhiều bài cùng `memoryDate`); lọc danh mục, yêu thích, năm, `q`; sắp xếp `newest` (memoryDate giảm) | `oldest` | `created`.
- [ ] `GET/PATCH /api/memories/:id` (`isFavorite` nằm trong PATCH, gọi lặp cho cùng kết quả), `DELETE /:id` (vào thùng rác), `POST /:id/restore`, `DELETE /:id/permanent`.
- [ ] Sửa nội dung bỏ một ảnh → ảnh đó thành mồ côi (job dọn sau 24 giờ). Đổi thumbnail → thumbnail cũ thành mồ côi.
- [ ] Xoá vĩnh viễn → xoá Memory + Media + file ảnh trên storage, trừ `storageUsed`.
- [ ] Thùng rác: `GET /api/memories?trash=1` chỉ trả bài đã xoá; danh sách thường không có bài đã xoá; xem/sửa bài trong thùng rác → 404 (trừ khôi phục, xoá vĩnh viễn).
- [ ] Job thùng rác: bài xoá > 30 ngày bị xoá vĩnh viễn (như trên); bài 29 ngày còn nguyên.
- [ ] **IDOR:** user B gọi GET, PATCH, DELETE, restore, permanent trên bài của A → 404; danh sách của B không có bài của A.
- [ ] `GET /api/memories/on-this-day?date=YYYY-MM-DD`: bài cùng ngày-tháng ở các năm trước (không gồm năm nay), đúng qua năm nhuận (29/2 chỉ khớp 29/2), không gồm bài trong thùng rác.
- [ ] Xoá tài khoản (Phase 1) xoá luôn kỷ niệm và ảnh của user trên storage (module đăng ký dọn dẹp).

Web

- [ ] Ảnh cắt ra đúng tỉ lệ 0,8 và nén WebP (unit test hàm tính vùng cắt).
- [ ] Editor: nút đậm, nghiêng, danh sách, màu chữ áp đúng định dạng (Testing Library); HTML hiển thị qua DOMPurify.
- [ ] Form tạo: thiếu thumbnail → không gửi được, báo lỗi; lỗi `QUOTA_EXCEEDED` hiện thông báo dễ hiểu (vi/en).
- [ ] Nháp tự lưu localStorage theo user + bài; mở lại trang thì tự khôi phục kèm nút Bỏ nháp; lưu xong, đăng xuất thì xoá nháp.
- [ ] Tường: trạng thái rỗng, skeleton, cuộn vô hạn, lọc, tìm (debounce), yêu thích; thẻ dùng LQIP rồi ảnh thật (`srcset` thumb/md).
- [ ] Banner "Ngày này năm xưa" hiện khi có bài; bấm đóng thì ẩn tới hết ngày.
- [ ] [E2E] dev-login → tạo kỷ niệm (thumbnail + chữ định dạng + ảnh trong bài) → hiện trên Tường → sửa → yêu thích → xoá → khôi phục → xoá vĩnh viễn.
- [ ] [tay] Màn 375 px; Lighthouse trang Tường với 50 kỷ niệm (Performance ≥ 85, Accessibility ≥ 95).

## Thiết kế kỹ thuật

**Dữ liệu (migration `memories`, collation as_ci theo L-004)**

```
Media           id cuid, ownerId → User, kind THUMBNAIL|CONTENT|AVATAR, storageKey (unique), width, height, bytes, lqip (data URI),
                memoryId? → Memory (mỗi ảnh thuộc nhiều nhất một kỷ niệm), detachedAt? (null khi đang gắn; job dọn dựa vào đây)
Memory          id cuid, userId → User, title?, category, memoryDate Date, tags Json, contentHtml, searchText, isFavorite, deletedAt?
                index (userId, deletedAt, memoryDate, id) · (userId, deletedAt, createdAt, id)
StorageDeletion storageKey: hàng chờ xoá file. Ghi cùng transaction với việc xoá Media, storage lỗi thì job thử lại (D-031)
```

`visibility`, `communityStatus`, `frame`, `heartCount`, `contentText`… để migration của Phase 3/5 (không thêm cột chưa dùng).

**API (`apps/api/src/modules/`)**

- `media/storage.ts`: interface `StorageDriver { put(key, buffer) → { variants bytes }, stream(key, variant), remove(key) }`.
  - `cloudinary.driver.ts`: upload `type: authenticated`, `eager` 2 cỡ thumb, md (strict transformations: chỉ bản eager được phép); lg là bản gốc, xoá kèm `invalidate`;
    `stream` tải URL ký (`sign_url`) rồi pipe về client.
  - `local.driver.ts`: ghi vào `apps/api/.media-dev/` (gitignore). Dùng khi **không phải production và thiếu biến Cloudinary** (CI E2E, máy chưa cấu hình).
    Production thiếu Cloudinary → `loadEnv()` báo lỗi.
  - `fake.driver.ts` trong `test/`: giữ trong bộ nhớ, đếm số lần gọi.
- `media/image.ts`: magic bytes (FF D8 FF, 89 50 4E 47, RIFF…WEBP) → sharp `{ limitInputPixels: 40M, failOn: "error" }` → `.rotate()` → WebP q82,
  cạnh dài ≤ 2000 (không giữ metadata) → LQIP 16px. Một bản gốc lên storage; thumb rộng 480, md rộng 960, lg là bản gốc.
- `media/media.routes.ts`: multer `memoryStorage`, giới hạn 10 MB, 1 file. Hàng đợi sharp concurrency 1 (RAM VPS).
  `/media` mount ở `app.ts` ngoài `/api` (cùng `loadSession`).
- `media/avatar.ts`: host cho phép `lh3.googleusercontent.com`, `avatars.githubusercontent.com`; gọi từ `signInWithProfile` sau khi tạo phiên, lỗi chỉ ghi log.
- `memories/memory.schema` trong `packages/shared/src/schemas/memory.ts` (web và api dùng chung).
- `memories/sanitize.ts`: port từ PortfolioAPI, thêm `color`/`background-color`, `img` chỉ nhận `^/media/<cuid>/(thumb|md|lg)$`.
- `memories/memory.service.ts`, `memory.routes.ts`; cursor = base64url(`{ v: sortValue, id }`), truy vấn `(sort, id)` < cursor.
- `jobs/cleanup.ts`: `sweepOrphanMedia`, `sweepTrash` chạy mỗi giờ trong `server.ts` (cùng chỗ sweep phiên); test gọi hàm trực tiếp với `now` giả.
- Rate limit: `express-rate-limit` **không thêm**: dùng bộ đếm nhỏ trong bộ nhớ theo user (một tiến trình), test được với đồng hồ giả.

**Web (`apps/web/src/`)**

- `features/memories/`: `memories.api.ts` (useInfiniteQuery, mutation), `memory.card.tsx`, `memory.wall.tsx`, `memory.form.tsx`,
  `thumbnail.picker.tsx` (react-easy-crop, xuất canvas 4:5 → WebP), `upload.image.ts` (port), `useDraft.ts` (port), `on.this.day.tsx`.
- `components/editor/`: port từ portfolio, icon lucide, CSS thường (không thêm sass), thêm màu chữ + tô nền (TextStyle Color, BackgroundColor), 4 mẫu nội dung mới.
  Tải lazy (route `memories/new`, `:id/edit` dùng `lazy()`) vì build đã cảnh báo chunk > 500 kB.
- `components/rich.content.tsx`: hiển thị HTML qua DOMPurify.
- Trang: `/wall` (Tường, trang chủ sau khi đăng nhập), `/memories/new`, `/memories/:id/edit`, `/m/:id`, `/trash`. Header thêm "Tường" khi đã đăng nhập.
- Khung tạm: class `.frame-thin` (viền mảnh dùng token, độ dày `--frame-w`).

## Bảo mật / riêng tư

- Mọi truy vấn Memory/Media lọc `userId = currentAuth(req).user.id`; không route nào nhận userId từ client. 404 cho cả "không có" và "của người khác".
- Ảnh riêng tư chỉ đi qua `/media/:id/:variant` sau khi kiểm phiên; URL Cloudinary không bao giờ tới trình duyệt.
- Upload: magic bytes, sharp mã hoá lại (xoá EXIF/GPS), `limitInputPixels`, 10 MB, hạn mức, rate limit. Request ghi qua `checkOrigin`.
- Tải avatar: chỉ host cho phép, `redirect: "error"`, giới hạn byte và thời gian (chống SSRF).
- HTML: sanitize-html ở server khi lưu, DOMPurify ở client khi hiển thị.
- Test IDOR: memory (6 route), media (`GET /media`), danh sách, on-this-day.

## Chữ hiển thị

Khoá mới (vi + en): `nav.wall`, `memories.*` (form, danh mục, lỗi), `wall.*` (rỗng, lọc, sắp xếp, tìm), `trash.*`, `onThisDay.*`,
`editor.*` (toolbar, mẫu, màu), `errors.QUOTA_EXCEEDED`, `BAD_IMAGE`, `BAD_ASPECT`, `FILE_TOO_LARGE`, `RATE_LIMITED`, `BAD_MEDIA`.

## Rủi ro / câu hỏi mở

- Strict transformations: eager phải khai báo đúng lúc upload, nếu không bản cỡ đó trả 401. Kiểm bằng một lần upload thật ở máy dev.
- Stream qua server tốn băng thông VPS (đã chấp nhận ở D-015); Tường dùng bản `thumb` (~30–60 KB).
- Tiptap trong jsdom có chỗ thiếu API (`getClientRects`…): test editor ở mức lệnh, phần hiển thị kiểm bằng E2E.
- sharp trên Windows/VPS cần binary sẵn (`@img/sharp-*`): kiểm `npm ci` trên CI Linux.
- Phông chữ (đã chốt 2026-12-26): 44 phông `@fontsource`, đã xem bằng mắt là đặt dấu đúng; bỏ 13 phông trong danh sách đầu vì dấu lệch (D-032). Riêng Poppins không có chữ Việt: chữ có dấu mượn từ Be Vietnam Pro.

## Kế hoạch các bước (mỗi bước một commit)

1. `chore`: thêm thư viện (sau khi bạn đồng ý), spec này.
2. `feat(api)`: migration Media/Memory/StorageDeletion, StorageDriver (Cloudinary, local, fake), `POST /api/media`, `GET /media/:id/:variant`, hạn mức, rate limit + test.
3. `feat(api)`: avatar khi đăng nhập + `avatarUrl` trong `/api/me` + test.
4. `feat(api)`: schema chung, sanitize, Memory CRUD, cursor, tìm kiếm, thùng rác, on-this-day, dọn dẹp khi xoá tài khoản + test (gồm IDOR).
5. `feat(api)`: job dọn ảnh mồ côi và thùng rác + test.
6. `feat(web)`: editor Tiptap (lazy), RichContent (DOMPurify), cắt ảnh 4:5, upload, nháp + test.
7. `feat(web)`: form tạo/sửa, Tường, chi tiết, thùng rác, Ngày này năm xưa, header + test.
8. `test`: E2E Phase 2 + upload thật một lần lên Cloudinary dev (kiểm strict transformations).
9. `docs`: ARCHITECTURE, DECISIONS, ROADMAP, PROGRESS; `/gate 2`.
