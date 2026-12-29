# Memory (repo MemoryPreserve)

Web app miễn phí để lưu giữ kỷ niệm (đồ công nghệ, bài học, chia sẻ, chuyến đi) thành tường ảnh có khung trang trí.
Kỷ niệm riêng tư theo mặc định; bấm ĐĂNG để lên cộng đồng có kiểm duyệt (chỉ thả tim, lưu, chia sẻ).
Production (deploy sau khi xong mọi phase, D-035): https://memory.ifanit.io.vn. Tiến độ: docs/PROGRESS.md. Lộ trình và cổng kiểm thử: docs/ROADMAP.md.

## Tech stack

- Monorepo **npm workspaces**. CHỈ dùng npm. Node ^22.13.
  - `apps/web`: React 19, Vite 8, TypeScript 5.9 strict, Tailwind CSS 4, React Router 7 (data router), TanStack Query 5, i18next (vi/en), lucide-react.
  - `apps/api`: Express 5, zod 4, pino. Từ Phase 1: Prisma 6 + MySQL 8, Arctic (OAuth Google/GitHub). Từ Phase 2: Cloudinary (ảnh). Bundle bằng esbuild.
  - `packages/shared`: TypeScript thuần, xuất thẳng mã nguồn (không build): hằng số, schema zod, xử lý chữ tiếng Việt.
- Test: Vitest (projects `shared`, `api`, `web`) + Testing Library + jsdom. Playwright từ Phase 1.

## Lệnh (chạy ở thư mục gốc)

- Cài: `npm install`
- Dev: `npm run dev` (web http://localhost:5173 + api http://localhost:3003). Chạy trong PowerShell.
- DB: `npm run db:migrate` (tạo/áp migration ở máy) · `npm run db:deploy` (áp migration có sẵn). Test API cần `TEST_DATABASE_URL` trong `apps/api/.env`.
- E2E: `npm run test:e2e` (Playwright, dùng lại `npm run dev` đang chạy; đăng nhập bằng dev-login). Server khác: đặt `E2E_BASE_URL`.
  Trên bản build, có CSP như production: `npm run test:e2e:build` (web 4173, api 3103).
- Phông: sửa `font.list.json` (trình soạn thảo) hoặc `scripts/build.fonts.mjs` (giao diện) rồi `npm run fonts -w @memory/web`; không sửa tay `fonts.css`, `ui.fonts.css`.
- Test: `npm test` · một project: `npx vitest run --project api` · một file: `npx vitest run apps/web/src/app/app.test.tsx`
- Typecheck: `npm run typecheck` · Lint: `npm run lint` · Format: `npm run format` (kiểm: `npm run format:check`)
- Build: `npm run build` (api → `apps/api/dist/server.js`, web → `apps/web/dist/`)

## Cấu trúc

- `apps/api/src/`: `server.ts` (điểm vào production), `dev.ts` (điểm vào `npm run dev`), `app.ts` (`createApp({ env, logger })`),
  `config/env.ts` (`loadEnv()` kiểm env bằng zod), `middleware/`, `lib/`, `modules/<feature>/` (từ Phase 1).
- `apps/api/test/`: test tích hợp gọi HTTP thật vào server cổng ngẫu nhiên (`startTestServer()` trong `helpers.ts`).
- `apps/web/src/`: `app/` (providers, routes), `components/` (layout, sky, ui), `features/<feature>/`, `pages/`, `hooks/`,
  `i18n/` (locales vi/en; chữ các trang pháp lý ở `legal.json`), `styles/index.css` (design tokens), `test/setup.ts`.
- `apps/web/public/theme-init.js`: script chạy trước khi vẽ trang, áp theme + ngôn ngữ đã lưu.
- `packages/shared/src/`: `constants.ts`, `text/`, `frames/`, `schemas/`. Web không gọi schema zod lúc chạy (trừ trang Quản trị): zod nặng và vướng CSP (D-040).
- Kiến trúc chi tiết: docs/ARCHITECTURE.md. Quyết định và lý do: docs/DECISIONS.md. Hướng dẫn thiết lập: docs/guides/.

## Quy ước code

- Thụt lề 4 dấu cách (json/yaml/md: 2), nháy kép, có dấu chấm phẩy, printWidth 140. Prettier lo hết.
- Tên file viết thường, nối bằng dấu chấm: `site.header.tsx`, `memory.service.ts`. Component PascalCase. Hook: `useXxx.ts`.
- Named export; chỉ dùng default export ở file config và `i18n/index.ts`.
- Comment bằng tiếng Việt. Thông báo lỗi trong code, log và trường `message` của API bằng tiếng Anh.
- Chữ hiển thị cho người dùng luôn qua i18n; thêm khoá thì thêm cả `vi` và `en` (có test đối chiếu).
- API trả lỗi dạng `{ message, code }` qua `HttpError`; client dựa vào `code`, không dựa vào `message`.
  Giao diện hiện lỗi qua `errorText(error, t)`; mã lỗi mới người dùng có thể gặp thì thêm câu giải thích vào `errors.*` (L-010).
- Import type viết `import { type X }` (ESLint tự sửa).
- Icon chỉ dùng `lucide-react`, kèm `aria-hidden="true"`; nút chỉ có icon phải có `aria-label`.
- Phong cách (D-026): logo chỉ là chữ "Memory". Không gradient cho chữ, logo, nút; không đặt icon trang trí cạnh chữ (icon chỉ cho nút chức năng).
  Gradient chỉ dùng trong khung kỷ niệm và nền trời đêm. Tránh mẫu "trông như AI": huy hiệu ✨, thẻ icon trong ô màu, chữ tím-xanh chuyển màu.
- **Popup (D-034):** mọi popup, hộp thoại, menu đều đóng được bằng cách bấm ra ngoài và phím Esc, không bắt bấm X. Dùng `Dialog` / `ConfirmDialog` trong
  `components/ui/dialog.tsx`, không dùng `window.confirm`. Phòng bấm nhầm: chỉ đóng khi nhấn VÀ thả ở ngoài; phần đang làm dở lưu vào `popupDrafts` để mở lại
  còn nguyên; đang gửi hoặc tải dữ liệu thì không đóng; nút "Huỷ" mới là bỏ hẳn.
- Nút bị khoá thì phải có chữ nói vì sao, hoặc tự làm giúp bước còn thiếu (L-012).
- Màu lấy từ token trong `styles/index.css` (`bg-surface`, `text-fg-muted`, `border-line`, `text-accent`...), không viết mã màu rời trong component.
- Khung ngoài (`#root`, layout, header) không đặt nền đặc vì trời sao nằm phía sau (canvas `z-index: -1`). Không đặt `background` cho `html`.
- Theo pattern có sẵn trong code xung quanh trước khi tạo pattern mới.

## Quy trình bắt buộc

- Đầu phiên: `/pickup`. Cuối phiên: `/handoff` (lệnh cấp người dùng, không tạo bản cấp dự án).
- Thay đổi > ~3 file hoặc đụng kiến trúc: đưa plan và CHỜ duyệt. Tính năng lớn: `/feature`, viết docs/specs/<tên>.md.
- Trước khi đổi thư viện hoặc kiến trúc: đọc docs/DECISIONS.md. Muốn đi ngược quyết định cũ thì hỏi trước.
- Sửa lỗi: `/fix-bug` (test tái hiện → sửa → ghi docs/LESSONS.md).
- Mỗi phase kết thúc bằng `/gate <N>`; báo cáo ở docs/test-reports/ (gitignore, không commit).
- Làm trên nhánh `feat/p<N>-<tên>`, commit nhỏ (`feat:`, `fix:`, `test:`, `docs:`, `chore:`).
  HỎI trước khi commit, push, thêm dependency, đổi DNS, deploy.
- VPS: Claude không SSH. Đưa từng khối lệnh ngắn kèm giải thích từng dòng; người dùng tự chạy.
- Windows: chạy `vite`, `npm run build` bằng PowerShell; ghi file bằng công cụ Write (PowerShell `Set-Content` làm hỏng encoding).

## Definition of Done

- [ ] `format:check`, `lint`, `typecheck`, `test`, `build` đều pass (chạy thật, dán kết quả)
- [ ] Đã kiểm hành vi thật (chạy app hoặc test) cho thay đổi UI hoặc logic
- [ ] Route mới đụng dữ liệu người dùng có test IDOR (user B nhận 404 với tài nguyên của A)
- [ ] Docs liên quan đã cập nhật (ARCHITECTURE / DECISIONS / LESSONS / ROADMAP)
- [ ] Commit nhỏ, message rõ ràng

## Bảo mật (không thương lượng)

- Mọi truy vấn tài nguyên lọc theo chủ sở hữu. Không có API nào cho admin xem kỷ niệm riêng tư.
- Mọi input qua zod. HTML qua sanitize-html (server) và DOMPurify (client).
- Request ghi phải qua `checkOrigin`. Cookie phiên `__Host-memory` (HttpOnly, Secure, SameSite=Lax) ở production.
- Thiếu `NODE_ENV` = production (D-021). Route chỉ dành cho dev phải kiểm `env.nodeEnv === "development"`.
- Secret chỉ nằm trong `apps/api/.env` (máy) và `/etc/memory/memory.env` (VPS). Repo public: chỉ commit `.env.example`.
- Không đưa vào repo: IP, cổng, tên container của các dịch vụ khác trên VPS.

## Bẫy đã biết (Gotchas)

- PowerShell 5.1 `Get-Content` đọc file UTF-8 thành ký tự lỗi: đọc file bằng công cụ Read (L-001).
- CSP `script-src 'self'`: không viết script inline trong `index.html`; script cần chạy sớm đặt ở `apps/web/public/` (D-020).
- Hàm trợ giúp trong test không đặt tên bắt đầu bằng `use`: ESLint coi là hook và báo lỗi.
- `jsdom` ghim ở 29: jsdom 30+ cần Node ≥ 22.22.2, máy dev đang chạy 22.14. Sau `npm install` đọc kỹ cảnh báo EBADENGINE (L-002).
- Dừng `npm run dev` chạy nền trên Windows không tắt tiến trình con: kiểm cổng 5173/3003 bằng `netstat`, rồi `taskkill //PID <pid> //T //F` (L-003).
- Migration Prisma mới: tạo bằng `prisma migrate dev --create-only`, sửa `COLLATE utf8mb4_unicode_ci` thành `utf8mb4_0900_as_ci` rồi mới áp. Harness test chặn bảng sai collation (L-004).
- Cài gói hoặc đổi schema Prisma khi `npm run dev` đang chạy sẽ lỗi EPERM trên Windows: dừng dev trước (L-005).
- Không ghi thẳng lỗi của dịch vụ ngoài vào log: Cloudinary chép lại API key trong câu lỗi (L-007).
- Thêm phông chữ: xem bằng mắt "ấ ầ ẩ ẫ Ấ Ỗ" trước, nhiều phông có bộ chữ Việt nhưng dấu lệch (D-032).
- Effect một dòng `useEffect(() => goiHam())` trả giá trị của hàm cho React: `scrollIntoView` trả Promise ở Chrome mới, làm sập trang. Luôn dùng ngoặc nhọn (L-011).
- Gửi luồng dữ liệu trong API: dùng `sendStream()`, không gọi `pipeline` thẳng, nếu không lỗi giữa chừng sẽ không có trong log (L-015).
- Trang tải lười: dùng `lazyPage` (`app/lazy.page.ts`), không dùng thẳng `lazy` của React (chỗ chờ bị giữ ít nhất 300 ms).
- Route mới đụng dữ liệu người dùng: lấy user từ `currentAuth(req)`, không bao giờ nhận userId từ client.

## Không bao giờ

- Đọc hoặc in nội dung `.env`, secret, token. Hỏi mật khẩu hay khoá trong chat.
- `git push --force`, xoá branch, sửa lịch sử git khi chưa được yêu cầu.
- Xoá hoặc vô hiệu hoá test để cho pass.
- Thêm dependency mới mà không hỏi.
- Đưa email hay thông tin cá nhân của người dùng vào repo hoặc vào request ra ngoài.

## Thứ tự ưu tiên khi mâu thuẫn

Yêu cầu hiện tại của người dùng > CLAUDE.md > docs/DECISIONS.md > code/test > docs/PROGRESS.md. Mâu thuẫn thì hỏi.
