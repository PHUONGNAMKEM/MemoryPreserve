# Lộ trình và cổng kiểm thử

Mỗi phase kết thúc bằng một **Cổng**: mọi tiêu chí phải PASS mới sang phase sau. Chạy bằng `/gate <N>`; báo cáo lưu ở `docs/test-reports/phase-<N>.md` (chỉ ở máy).
`[auto]` = test hoặc lệnh tự động · `[tay]` = bạn kiểm thủ công · `[prod]` = kiểm trên server thật.
Cỡ việc: S ≈ 1–2 phiên, M ≈ 3–4 phiên, L ≥ 5 phiên làm việc.

## Phase 0: Nền móng (M)

Monorepo npm workspaces, TypeScript strict, ESLint + Prettier, `.claude/` (settings, hooks, lệnh `/feature` `/fix-bug` `/gate`, agent `reviewer`), CI.
API: `createApp`, `/health`, header bảo mật, `checkOrigin`, lỗi JSON, `loadEnv`. Web: router, TanStack Query, i18n vi/en, theme đêm/sáng, trời sao, layout, trang tạm, 404.

### Cổng 0

| Mã    | Tiêu chí                                                                                                           | Cách kiểm                                                             |
| ----- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| G0-01 | Mã đúng định dạng Prettier                                                                                         | [auto] `npm run format:check`                                         |
| G0-02 | Lint sạch                                                                                                          | [auto] `npm run lint`                                                 |
| G0-03 | Typecheck sạch cả 3 workspace                                                                                      | [auto] `npm run typecheck`                                            |
| G0-04 | Toàn bộ test pass                                                                                                  | [auto] `npm test`                                                     |
| G0-05 | Build pass (api → `dist/server.js`, web → `dist/`)                                                                 | [auto] `npm run build`                                                |
| G0-06 | API: `/health` 200; header bảo mật; 404 dạng JSON; chặn request ghi sai Origin; JSON hỏng → 400; body > 1 MB → 413 | [auto] `apps/api/test/app.test.ts`                                    |
| G0-07 | Env: thiếu `NODE_ENV` = production; production bắt buộc `APP_URL` https; biến rỗng dùng mặc định                   | [auto] `apps/api/test/env.test.ts`                                    |
| G0-08 | Bỏ dấu tiếng Việt cho tìm kiếm ("da lat" ra "Đà Lạt")                                                              | [auto] `packages/shared/src/text/normalize.test.ts`                   |
| G0-09 | Web: header/footer; đổi vi ↔ en và nhớ; đổi theme và nhớ; trời sao chỉ ở theme đêm; 404; trang lỗi                 | [auto] `apps/web/src/app/app.test.tsx`                                |
| G0-10 | Bản dịch vi/en đủ khoá, không rỗng, cùng biến nội suy                                                              | [auto] `apps/web/src/i18n/i18n.test.ts`                               |
| G0-11 | Trời sao: không lỗi khi thiếu canvas 2D; giảm chuyển động thì vẽ tĩnh; dừng thì gỡ listener                        | [auto] `apps/web/src/components/sky/starfield.test.ts`                |
| G0-12 | Bản build API chạy được và trả `/health`                                                                           | [auto] `node apps/api/dist/server.js` (NODE_ENV=development) + `curl` |
| G0-13 | `npm run dev` → http://localhost:5173: thấy trời sao, đổi sáng/tối, đổi EN, console không lỗi                      | [tay] trong PowerShell                                                |
| G0-14 | `curl http://localhost:3003/health` trả `{"status":"ok"}`                                                          | [tay]                                                                 |
| G0-15 | CI xanh trên GitHub sau lần push đầu                                                                               | [auto] GitHub Actions                                                 |

## Phase 1: Đăng nhập và tài khoản (M) · đã làm, chờ kiểm tay đăng nhập thật

- Prisma + migration đầu: User, Account, Session, Setting, AuditLog. Harness test với DB thật `memory_test`.
- Auth (Arctic): Google + GitHub (mỗi bên 1 OAuth client có 2 redirect URI dev/prod, D-027; luôn gửi `redirect_uri` tường minh), `state` + PKCE, quy tắc liên kết tài khoản, phiên trong DB, `requireUser`, `requireAdmin`, ADMIN qua `ADMIN_EMAILS`. Provider `fake` chỉ có khi test. `POST /api/auth/dev-login` chỉ tồn tại khi `NODE_ENV=development`. Avatar tải về lưu thành ảnh hệ thống.
- API: `GET/PATCH/DELETE /api/me`, `POST /api/auth/logout`, `GET /api/auth/providers`, `DELETE /api/me/accounts/:provider` (còn ít nhất 1 tài khoản).
- Web: trang đăng nhập, `useMe`, route bảo vệ, Cài đặt (tên, ngôn ngữ, theme, giảm hiệu ứng, tài khoản liên kết, xoá tài khoản), bản đầu `/privacy`, `/terms`, `/data-deletion`.
- Playwright cài ở phase này (desktop + mobile Pixel 7). Thêm: liên kết nhà cung cấp từ Cài đặt (`mode=link`, D-030). Avatar chuyển sang Phase 2.

**Cổng 1:** [auto] user mới tạo đúng; đăng nhập lại được; sai `state` → 400; chặn `redirect=https://evil…`; liên kết theo email đã xác minh; cookie production có đủ `__Host-`, HttpOnly, Secure, SameSite=Lax; logout xoá phiên; user bị khoá không vào được; `ADMIN_EMAILS` nhận ADMIN; `dev-login` trả 404 ở production; xoá tài khoản xoá hết dữ liệu. [E2E] dev-login → Cài đặt → đổi ngôn ngữ → đăng xuất. [tay] đăng nhập thật bằng Google và GitHub trên localhost.

## Phase 2: Kho kỷ niệm cá nhân (L)

- Media: `StorageDriver` (Cloudinary + Fake), `POST /api/media` (sharp, 3 cỡ, LQIP, hạn mức), `GET /media/:id/:variant` có kiểm quyền (stream ảnh riêng), job dọn ảnh mồ côi.
- Memory: model (ảnh gắn bằng `Media.memoryId`, D-031); API danh sách (cursor; lọc danh mục, yêu thích, năm; album ở Phase 4; tìm kiếm; sắp xếp), xem, tạo, sửa, yêu thích, xoá mềm, khôi phục, xoá vĩnh viễn; job dọn thùng rác 30 ngày; sanitize (port từ PortfolioAPI, thêm màu chữ).
- Web: tạo/sửa (cắt 4:5, nén, editor Tiptap port từ portfolio với icon lucide, mẫu nội dung, nháp tự lưu), Tường (lưới 4:5, LQIP, cuộn vô hạn, lọc, tìm, yêu thích), chi tiết `/m/:id`, thùng rác, "Ngày này năm xưa".

**Cổng 2:** [auto] CRUD của chính mình; **IDOR** (user B nhận 404 với memory và media của A); vượt hạn mức → 413 `QUOTA_EXCEEDED`; PNG giả, SVG, GIF → 400; JPEG có GPS → bản lưu không còn EXIF; sanitize gỡ `<script>`, `onerror`, `javascript:`, ảnh ngoài; "da lat" ra "Đà Lạt"; cursor không trùng, không sót; thùng rác khôi phục và tự dọn đúng hạn. [E2E] tạo kỷ niệm → hiện trên Tường → sửa → yêu thích → xoá → khôi phục. [tay] màn 375 px; Lighthouse trang Tường với 50 kỷ niệm.

## Phase 3: Hệ thống khung (L)

Spec: [specs/frames.md](specs/frames.md). Quyết định: D-033. FrameConfig v1 + `resolveFrame()`; 38 mẫu trong 6 nhóm; `<MemoryFrame>`; hạt và viền động bằng CSS; trình chỉnh 5 tab; hoa văn tự tải; mẫu của tôi; khung mặc định; đổi khung hàng loạt.

Ý tưởng một số mẫu từ https://uiverse.io (bạn gợi ý). Hình tự vẽ lại; nếu sau này chuyển thể code từ đó thì giữ tên tác giả + link trong comment và ghi vào `docs/CREDITS.md`.

**Cổng 3:** [auto] schema từ chối mẫu lạ, màu sai, hơn 2 hiệu ứng, hoa văn của người khác; **độ dày viền như nhau ở mọi mẫu** (đo trên trình duyệt). [visual] Playwright chụp từng mẫu, so ảnh gốc (chạy trên CI Linux). [perf] Tường 60 thẻ khung động cuộn 10 giây không có long task > 100 ms; giảm hiệu ứng thì không khung nào chuyển động. [tay] bạn duyệt bộ mẫu trên Chrome và điện thoại.

## Phase 4: Hoàn thiện kho cá nhân (L)

- Album (dnd-kit), xuất PNG kèm khung, "Tải dữ liệu của tôi" (ZIP), hoàn tất xoá tài khoản.
- Admin tối thiểu: donate (ảnh QR, ngân hàng, số tài khoản, chủ tài khoản, lời nhắn vi/en), hạn mức mặc định, thông báo chung.
- Trang tĩnh chính thức (vi/en, bạn duyệt), landing có demo đổi khung.
- Gia cố: `/security-review`, CSP, rate limit, 404/500, SEO, manifest, axe, Lighthouse.
- Deploy chuyển sang Phase 6 (D-035).

**Cổng 4:** [auto] CI xanh; E2E chạy trên bản build production ở máy; header bảo mật đủ; URL ảnh riêng không kèm cookie → 404; tài khoản thứ hai không thấy album, bản xuất của tài khoản đầu; xuất PNG và ZIP chạy; axe không có lỗi nghiêm trọng; Lighthouse trên bản build đạt chỉ tiêu (Performance ≥ 85, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 90). [tay] bạn duyệt nội dung các trang tĩnh.

## Phase 5: Cộng đồng và kiểm duyệt (L)

- Spike nsfwjs + tfjs WASM (đo RAM, độ trễ; dự phòng onnxruntime-node).
- Migration Heart, Save, ModerationLog, BannedTerm; seed từ khoá vi/en.
- Đăng, gỡ, gửi lại; đồng ý quy tắc; giới hạn ngày; kiểm lại khi sửa; công tắc `communityEnabled`; `requirePhoneVerification` (mặc định tắt).
- Feed (mới nhất / nổi bật, không bao giờ trả số tim), chi tiết công khai, tim, lưu, Đã lưu, OG `/m/:id`.
- Admin: dashboard, hàng chờ (làm nổi từ khoá khớp và điểm ảnh), duyệt/từ chối/ẩn/khôi phục, quản lý từ khoá + công cụ thử, cài đặt, người dùng (khoá, hạn mức; **không** xem nội dung riêng tư), audit log.

**Cổng 5:** [auto] bộ 200 câu vi/en có nhãn: không lọt câu BLOCK nào, báo nhầm câu sạch ≤ 5% (có câu bẫy "du lịch", "đi chơi"); AUTO + sạch → APPROVED; bị gắn cờ → PENDING; MANUAL → luôn PENDING; BLOCK → REJECTED kèm lý do; sửa bài đã duyệt → kiểm lại và ẩn; gỡ bài → biến khỏi feed, Đã lưu hiện "Không còn khả dụng"; tim idempotent; `heartCount` chỉ trả cho tác giả; `communityEnabled=false` → 404; user bị khoá → bài biến mất; OG chỉ ở bài đã duyệt; bài thứ 6 trong ngày → 429. [E2E] A đăng → admin duyệt → B tim và lưu → A thấy 1 tim, B không thấy con số. [tay] chỉnh ngưỡng bằng ảnh mẫu trên máy (không commit).

## Phase 6: Deploy, ra mắt và vận hành (L)

- Deploy theo skill `vps-deploy`: DNS (docs/guides/dns-cloudflare.md), `first-install.sh`, systemd ở một cổng còn trống (kiểm `ss -tlnp`, không mặc định 3003), nginx, certbot, backup DB, `deploy-vps.yml` + `auto-deploy.sh` có rollback. Publish app Google, xem lại Branding.
- Pháp lý NĐ 147 (D-025): bạn quyết định thủ tục; nếu cần xác thực số điện thoại thì làm OTP sau công tắc `requirePhoneVerification`.
- Đúng lời hứa trong trang Quyền riêng tư (`POLICY` ở `packages/shared`): sao lưu DB tự xoá sau 14 ngày (cả bản kéo về máy), log nginx và journald tối đa 30 ngày. `log_format` của nginx chỉ ghi `$uri`, bỏ chuỗi truy vấn và referer, vì trang đó hứa nhật ký không chứa từ khoá tìm kiếm. nginx bật HTTP/2, nén JS/CSS và đặt đúng CSP trong `apps/web/vite.config.ts` (D-039). Phải đặt kênh Liên hệ trong trang Quản trị trước khi mở.
- Vận hành: UptimeRobot theo dõi `/api/health`, cảnh báo đĩa > 80% qua Gmail SMTP, xoay vòng log, diễn tập khôi phục backup hằng tháng, xuất bản sao Cloudinary định kỳ (tuỳ chọn), load test (autocannon hoặc k6).

**Cổng 6:** [prod] `curl -I` có đủ header bảo mật; `/health` 200; URL ảnh riêng không kèm cookie → 404; đăng nhập Google/GitHub thật; tài khoản thứ hai không thấy kỷ niệm của tài khoản đầu; backup chạy và khôi phục thử thành công; reboot VPS xong service tự chạy lại; Lighthouse đạt chỉ tiêu của Cổng 4; smoke test production; nhận được cảnh báo thử; load test feed đạt p95 < 300 ms ở 50 request/giây.

## Backlog (chưa cam kết)

Gửi lại form khi lần lưu trước đã thành công nhưng mất phản hồi thì báo nhầm `BAD_MEDIA` · coverage báo cáo bằng `@vitest/coverage-v8` (cần duyệt dependency) · AI hiểu ngữ cảnh làm lớp kiểm duyệt bổ sung · trang hồ sơ công khai của tác giả · PWA đọc offline · thông báo "bài đã được duyệt" · gói khung theo mùa.
