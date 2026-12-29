# Nhật ký quyết định

> Quyết định mới thêm lên ĐẦU. Không xoá quyết định cũ: đánh dấu "Bị thay thế bởi D-xxx".
> D-001 đến D-014 chốt qua 3 vòng phỏng vấn ngày 2026-12-25. D-015 trở đi chốt sau khi duyệt kế hoạch.

## D-040 · 2026-12-27 · Lần mở trang đầu tiên: ít file, ít lượt chờ mạng

- **Quyết định:**
  - Mã cần ngay nằm trong hai file (`react` ít đổi, và `index`); trang khác tải khi cần qua `lazyPage`, tải song song với việc hỏi phiên. Tường nằm trong gói chính vì là trang đầu tiên của mọi người đã đăng nhập.
  - `packages/shared` tách phần không dùng zod (`frames/options.ts`, `text/input.ts`, hằng số). Web không kiểm lại bằng zod những gì API đã kiểm; chỉ trang Quản trị còn tải zod.
  - `index.html` có sẵn thanh đầu trang tĩnh, tải trước `/api/me` và 4 file phông chính. Giao diện dùng `ui.fonts.css` (Be Vietnam Pro, chỉ nét 400, 600, 700), tách khỏi `fonts.css` của trình soạn thảo; cả hai do `npm run fonts` sinh ra.
  - Ảnh trong lưới tải theo thứ tự (`usePhotoOrder`): hai ảnh đầu trước, có một tấm xong thì các ảnh khác mới bắt đầu.
  - Khung ngoài màn hình không vẽ (`content-visibility` ở `.mf-slot`). Trời sao vẽ tĩnh ngay, 1,5 giây sau mới chuyển động.
- **Lý do:** Lighthouse của Cổng 4 (điện thoại tầm trung, 4G chậm). Điểm Performance trước và sau: `/` 65–71 → 92–93, `/rules` 68–70 → 93, `/wall` với 50 kỷ niệm 41–64 → 85–86.
- **Cách đo:** bản build, 3 lượt mỗi trang, `--disable-gpu`. Chrome mở bằng hồ sơ trắng phải biên dịch shader của card đồ hoạ mất 300–500 ms, làm điểm thấp hơn và nhảy tới 17 điểm giữa hai lượt; người dùng chỉ gặp ở lần mở đầu tiên.
- **Phương án đã loại:** thêm cỡ ảnh 360 px. Chỉ được thêm 3 điểm, mà ảnh đã có trên Cloudinary không có cỡ đó (strict transformations), nên giữ hai cỡ 480 và 960 (D-031).
- **Đánh đổi:** `/wall` vừa đủ chỉ tiêu, nên thêm gì vào gói chính hay đầu trang Tường thì phải đo lại.
- **Trạng thái:** Có hiệu lực

## D-039 · 2026-12-27 · CSP viết ở `vite.config.ts`, kiểm bằng E2E trên bản build

- **Quyết định:** một hằng `CSP` trong `apps/web/vite.config.ts`, `vite preview` gửi kèm. `npm run test:e2e:build` build rồi chạy E2E trên bản đó (web 4173, api 3103). nginx ở Phase 6 chép đúng chuỗi này. API trong lượt chạy này vẫn đặt `NODE_ENV=development` vì production không có dev-login (D-021).
- **Lý do:** deploy lùi tới Phase 6 (D-035), nên phải biết sớm trang có chạy được dưới CSP thật hay không.
- **Đánh đổi:** hai nơi phải giống nhau (vite và nginx); Cổng 6 kiểm lại bằng `curl -I`.
- **Trạng thái:** Có hiệu lực

## D-038 · 2026-12-27 · Trang quản trị tối thiểu

- **Quyết định:** mỗi phần cài đặt là một dòng trong `settings`, kiểm bằng `siteSettingsSchema` ở `packages/shared`; giá trị hỏng hoặc chưa đặt thì dùng mặc định. Mã QR là `Media` kiểu `SYSTEM` (ai cũng xem được), không nằm trong schema chung vì có đường tải lên riêng. Mỗi lần sửa ghi `AuditLog` kèm giá trị cũ và mới.
  `requireAdmin` xét cả `role` lẫn `ADMIN_EMAILS` ở mỗi request; khách và người thường nhận 404.
- **Lý do:** đổi số tài khoản hay kênh liên hệ không cần sửa code, và các thông tin đó không vào repo public. `role` chỉ cập nhật lúc đăng nhập, mà phiên được gia hạn mỗi khi dùng nên có thể sống rất lâu.
- **Trạng thái:** Có hiệu lực

## D-037 · 2026-12-27 · Tải dữ liệu: ZIP đóng gói trên trình duyệt

- **Quyết định:** server chỉ trả JSON (gửi dần, mỗi đợt 50 kỷ niệm) và từng ảnh qua `/media` như bình thường; trình duyệt ghép ZIP bằng `client-zip`, kèm `index.html` mở được khi không có mạng. Một ảnh lỗi thì bỏ qua và ghi tên; mất mạng, hết phiên hoặc JSON bị cắt ngang thì báo lỗi, không đưa ra file thiếu.
- **Lý do:** VPS ít RAM, và không phải lưu file ZIP chứa dữ liệu riêng tư trên server.
- **Đánh đổi:** ZIP nằm trong bộ nhớ trình duyệt trước khi tải về; hạn mức mặc định 100 MB giữ cho kích thước này vừa phải, nâng hạn mức lên nhiều thì phải xem lại.
- **Trạng thái:** Có hiệu lực

## D-036 · 2026-12-27 · Xuất PNG trên trình duyệt bằng `modern-screenshot`

- **Quyết định:** tờ ảnh 360×450 (`ExportStage`) vẽ bằng chính `<FrameShell>`, `renderPng` chụp ở mức 3 lần thành 1080×1350. Tờ ảnh đặt bằng toạ độ và thẻ `<div>`, bỏ bóng đổ của khung, vì Firefox và Safari vẽ lại flex, `margin` mặc định và `box-shadow` không đúng trong ảnh SVG.
- **Lý do:** chỉ một cách vẽ khung cho trang và ảnh tải về; server ít RAM không phải làm gì. Đo cả 38 mẫu so với ảnh chụp trang: Chromium và Firefox trùng khớp, WebKit lệch nhiều nhất 2,4% số điểm ảnh (nét mảnh).
- **Phương án đã loại:** vẽ trên server bằng trình duyệt ẩn (nặng cho VPS); tự vẽ lại từng mẫu bằng canvas (hai cách vẽ, dễ lệch nhau).
- **Trạng thái:** Có hiệu lực

## D-035 · 2026-12-27 · Deploy một lần, sau khi xong mọi phase

- **Quyết định:** (bạn chốt) làm hết các phase trên máy rồi mới đưa lên VPS. Phần deploy và các mục `[prod]` của Phase 4 chuyển sang Phase 6. Cộng đồng vẫn có công tắc bật/tắt, nên ngày ra mắt có thể mở riêng kho cá nhân trước (D-001, D-025).
- **Đánh đổi:** cấu hình production (nginx, CSP, OAuth thật, Cloudinary thật) được kiểm muộn hơn. Bù lại, E2E của Phase 4 và 5 phải chạy trên bản build production ở máy.
- **Trạng thái:** Có hiệu lực

## D-034 · 2026-12-27 · Popup đóng khi bấm ra ngoài và nhớ việc đang làm dở

- **Quyết định:** (bạn yêu cầu, áp dụng cho mọi popup)
  - Bấm ra ngoài hoặc nhấn Esc là đóng, không bắt bấm X. Mọi hộp thoại dùng `Dialog` trong `components/ui/dialog.tsx`; hỏi lại trước khi xoá dùng `ConfirmDialog` thay cho `window.confirm`, và bấm ra ngoài nghĩa là không xoá.
  - Phòng bấm nhầm: phải nhấn xuống và thả ra đều ở ngoài; bỏ qua cú bấm thứ hai của nháy đúp vào nút mở; đang lưu thì không đóng; đang tải hoa văn thì bấm ra ngoài không đóng (Esc và X vẫn đóng).
  - Đóng bằng X, Esc hay bấm ra ngoài thì giữ phần đang chỉnh trong `popupDrafts` (bộ nhớ của trang, đăng xuất thì xoá). Mở lại thấy câu "Đang mở lại khung bạn chỉnh dở" kèm nút quay về. Chỉ nút "Huỷ" mới bỏ hẳn.
  - Bảng màu và ô liên kết của trình soạn thảo: bấm vào bài viết thì KHÔNG đóng, vì hay tô màu nhiều chỗ liền nhau.
  - Điện thoại: trình chỉnh khung phủ kín màn hình nên không có chỗ trống, đóng bằng X hoặc nút quay lại của hộp thoại (Esc).
- **Trạng thái:** Có hiệu lực

## D-033 · 2026-12-27 · Khung: 38 mẫu, hạt bằng CSS, thư viện hoa văn, gradient chỉ trong khung

- **Quyết định:**
  - `FrameConfig` chỉ lưu id mẫu và phần người dùng đã chỉnh; `resolveFrame()` ghép với mẫu lúc vẽ. Không đổi id và không xoá mẫu đã phát hành.
  - Có nhóm Ánh sáng (gradient, quầng sáng) và viền chuyển màu tự chỉnh. D-026 giữ nguyên cho phần còn lại của giao diện: chữ, logo, nút vẫn màu phẳng.
  - Hạt hiệu ứng và viền động chỉ dùng CSS `transform`/`opacity`, không có canvas (thay phần "CSS/canvas" của D-006). Thẻ ngoài màn hình thì tạm dừng.
  - Hoa văn (`FRAME_TEXTURE`) nằm trong thư viện của user, tối đa 10, dùng lại cho nhiều kỷ niệm: ngoại lệ của D-031 (mỗi ảnh thuộc một kỷ niệm). Xoá hoa văn thì gỡ viền đó khỏi kỷ niệm, mẫu đã lưu và khung mặc định trong cùng transaction.
  - Trình chỉnh dùng `<dialog>` và `<input type="color">` của trình duyệt, không thêm thư viện.
- **Lý do:** sửa đẹp hơn một mẫu thì kỷ niệm cũ được theo; một cách vẽ cho mọi trang. Đo trên laptop có GPU tích hợp: Tường 60 khung động trộn đủ loại đạt 56 fps, 60 khung cùng có hạt đạt 49 tới 54 fps, không có long task > 100 ms.
- **Phương án đã loại:** engine canvas (thêm một cách vẽ thứ hai mà chưa cần); chép phần tử từ uiverse.io (chỉ lấy ý tưởng, tự vẽ lại nên không cần `docs/CREDITS.md`).
- **Trạng thái:** Có hiệu lực

## D-032 · 2026-12-26 · Phông chữ: chỉ nhận phông đặt dấu tiếng Việt đúng khi nhìn bằng mắt

- **Quyết định:** 44 phông `@fontsource` tự host, danh sách ở `apps/web/src/components/editor/font.list.json`, CSS sinh bằng `npm run fonts -w @memory/web` (chỉ lấy bộ chữ Việt và Latin, nét 400 và 700). Poppins (bạn yêu cầu) không có chữ Việt: chữ có dấu mượn của Be Vietnam Pro, `size-adjust: 103%`.
- **Lý do:** gói phông ghi có bộ "vietnamese" chưa chắc dùng được. Vẽ thử "ấ ầ ẩ ẫ Ấ Ỗ" thì nhiều phông đẩy dấu ra ngoài chữ hoặc dính thành cục.
- **Phương án đã loại (lỗi dấu):** Raleway, Josefin Sans, Patrick Hand, Source Sans 3, Work Sans, EB Garamond, Dancing Script, Great Vibes, Itim, Lobster, Anton, Baloo 2, JetBrains Mono, Sriracha, Pattaya, Philosopher, Cormorant Garamond, Spectral, Fraunces, Exo 2, Plus Jakarta Sans, IBM Plex Sans, IBM Plex Mono, Source Code Pro. Caveat không có chữ Việt.
- **Thêm phông mới:** chụp ảnh các chữ trên ở cỡ lớn, nét thường và đậm, xem rồi mới thêm.
- **Trạng thái:** Có hiệu lực

## D-031 · 2026-12-26 · Cách lưu ảnh và kỷ niệm ở Phase 2

- **Quyết định:**
  - `Media.memoryId` thay cho bảng nối `MemoryMedia`: mỗi ảnh thuộc nhiều nhất một kỷ niệm. `detachedAt` null khi đang gắn; job dọn ảnh rời quá 24 giờ.
  - Bảng `StorageDeletion` là hàng chờ xoá file. Khoá file được ghi vào đó TRƯỚC khi tải lên và gỡ ra khi lưu xong; xoá ảnh thì ghi cùng transaction. Server sập hay Cloudinary lỗi thì job thử lại, không để file riêng tư sót lại.
  - Cloudinary chỉ sinh sẵn thumb (480) và md (960); `lg` là bản gốc đã xử lý.
  - `GET /media/:id/:variant` trả `Cache-Control: private, no-cache` + ETag: trình duyệt hỏi lại mỗi lần (304, không đụng Cloudinary), đăng xuất rồi thì 404.
  - Không cấu hình Cloudinary ở dev/CI thì ảnh nằm trong `apps/api/.media-dev/`. Production bắt buộc có Cloudinary.
  - Avatar là Media kiểu `AVATAR`, không tính vào hạn mức.
  - Yêu thích nằm trong `PATCH`, không có route riêng. Không có cột `contentText` (chưa nơi nào dùng).
  - Tìm kiếm bỏ dấu cả hai phía: "đà lạt" và "da lat" cho cùng kết quả.
  - Nháp tự mở lại kèm nút "Bỏ nháp" (không hỏi bằng hộp thoại); đăng xuất hoặc xoá tài khoản thì xoá nháp trên máy.
  - Sửa cùng một kỷ niệm ở hai nơi: form gửi `baseUpdatedAt`, khác bản trên server thì API trả 409 `CONFLICT` và người dùng chọn giữ bản nào. Bấm yêu thích không đổi `updatedAt` nên không gây báo nhầm.
  - `User.storageUsed` cộng trừ cùng transaction với `Media`; job dọn dẹp đối chiếu lại với tổng thật để số không lệch dần.
  - Phiên hết hạn (401) thì về trang đăng nhập kèm đường quay lại, giữ nháp. Chỉ chủ động đăng xuất mới xoá nháp.
  - Log request chỉ ghi id, method, đường dẫn (không có query, vì query chứa từ khoá tìm kiếm riêng tư).
- **Trạng thái:** Có hiệu lực

## D-030 · 2026-12-25 · Phase 1: avatar để Phase 2, nút đăng nhập chỉ có chữ, có chế độ liên kết

- **Quyết định:**
  - Avatar từ Google/GitHub chuyển sang Phase 2 (cần lưu ảnh lên Cloudinary). Phase 1 hiện chữ cái đầu của tên.
  - Nút "Tiếp tục với Google/GitHub" chỉ có chữ (D-026; lucide không có logo hãng). Trước khi Publish app Google ở Phase 4 thì xem lại quy định thương hiệu của Google.
  - Thêm `/api/auth/:provider/start?mode=link`: gắn nhà cung cấp vào user đang đăng nhập, cookie tạm ghi id user, callback phải đúng user đó. Tài khoản nhà cung cấp đã thuộc user khác thì báo `account_in_use`, không chuyển.
  - GitHub dùng state (Arctic 3.7 chưa có PKCE cho GitHub); Google dùng state + PKCE.
  - Cookie phiên ở máy dev tên `memory_session` (không Secure vì chạy http); production `__Host-memory`.
- **Trạng thái:** Có hiệu lực

## D-029 · 2026-12-25 · Giữ Prisma 6 dù `npm audit` báo 4 lỗi high ở `@prisma/config`

- **Bối cảnh:** `deepmerge-ts` (stack exhaustion với object vòng) và `effect` (ReDoS) nằm trong `@prisma/config` của Prisma CLI 6.19. Bản sửa duy nhất là Prisma 7 (thay đổi lớn).
- **Quyết định:** giữ Prisma 6.19. Phần bị ảnh hưởng là CLI đọc file cấu hình do chính dự án viết, chạy lúc dev/build/migrate; không nằm trong đường xử lý request của API.
- **Xem lại:** khi Prisma 6 có bản vá, hoặc khi lên kế hoạch nâng Prisma 7 (một phiên riêng, có test đầy đủ).
- **Trạng thái:** Có hiệu lực

## D-028 · 2026-12-25 · Database dùng collation phân biệt dấu `utf8mb4_0900_as_ci`

- **Bối cảnh:** mặc định của MySQL 8 là `utf8mb4_0900_ai_ci` (không phân biệt dấu). Với tiếng Việt, "ma", "má", "mà", "mã" sẽ bị coi là bằng nhau trong so sánh và chỉ mục unique (ví dụ từ khoá kiểm duyệt "đụ" trùng "du").
- **Quyết định:** tạo DB `memory`, `memory_test` (máy) và DB trên VPS với `CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_ci`: phân biệt dấu, không phân biệt hoa/thường (email vẫn so không phân biệt hoa/thường).
- **Hệ quả:** tìm kiếm không dấu không dựa vào collation mà dựa vào cột `searchText` đã bỏ dấu (hàm `toSearchText` trong `packages/shared`). Harness test kiểm collation của DB test.
- **Phương án đã loại:** `ai_ci` mặc định (sai nghĩa tiếng Việt); `utf8mb4_bin` (phân biệt cả hoa/thường, email trùng kiểu `A@x` và `a@x`).
- **Trạng thái:** Có hiệu lực

## D-027 · 2026-12-25 · Một GitHub OAuth App cho cả dev và production

- **Bối cảnh:** kế hoạch ban đầu cần 2 app vì mỗi GitHub OAuth App chỉ nhận một callback. Từ 08/2026 GitHub cho mỗi OAuth App tối đa 10 redirect URI.
- **Quyết định:** một app `Memory` với 2 redirect URI (`http://localhost:5173/...` và `https://memory.ifanit.io.vn/...`), giống cách làm với Google. Code luôn gửi `redirect_uri` tường minh (thiếu tham số thì GitHub dùng URI đầu tiên). Không bật wildcard, không bật Device Flow. Giữ "Expire user access tokens" (token chỉ dùng một lần lúc đăng nhập).
- **Hệ quả:** VPS nên dùng client secret riêng (Generate a new client secret ở Phase 4) để thu hồi độc lập với secret trên máy.
- **Phương án đã loại:** 2 app riêng (thêm việc quản lý, không còn cần).
- **Trạng thái:** Có hiệu lực

## D-026 · 2026-12-25 · Ngôn ngữ thiết kế: chữ là chính, không lạm dụng gradient

- **Bối cảnh:** bạn nhận xét logo icon ✨ + chữ + gradient và tiêu đề chữ chuyển màu "nhìn AI lắm".
- **Quyết định:** logo chỉ là chữ "Memory" (favicon là chữ M). Không gradient cho chữ, logo, nút; nút chính nền đặc. Không đặt icon trang trí cạnh chữ (huy hiệu, thẻ tính năng, link); icon chỉ dùng cho nút chức năng chỉ có icon. Gradient chỉ còn ở khung kỷ niệm (sản phẩm) và nền trời đêm; theme sáng là giấy phẳng. Ảnh minh hoạ tự vẽ (SVG phẳng) thay cho icon đặt trong ô.
- **Hệ quả:** bỏ utility `text-gradient` và token `accent-2`. Ảnh minh hoạ nhỏ được Vite nhúng dạng `data:` nên CSP Phase 4 giữ `img-src 'self' data:`.
- **Trạng thái:** Có hiệu lực

## D-025 · 2026-12-25 · Nghị định 147/2024: cộng đồng nằm sau công tắc

- **Bối cảnh:** NĐ 147/2024/NĐ-CP yêu cầu tài khoản đăng bài trên mạng xã hội xác thực bằng số điện thoại Việt Nam. Mạng xã hội nhỏ chỉ cần thông báo; mạng lớn cần giấy phép.
- **Quyết định:** làm phần cộng đồng sau (Phase 5) và đặt sau công tắc `communityEnabled`. Có sẵn Setting `requirePhoneVerification` (mặc định tắt) và trường `User.phoneVerifiedAt`.
- **Lý do:** kho cá nhân không phải mạng xã hội. Trước khi mở cộng đồng rộng rãi (Phase 6), bạn quyết định thủ tục; đây không phải tư vấn pháp lý.
- **Phương án đã loại:** mở cộng đồng ngay từ v1.
- **Trạng thái:** Có hiệu lực

## D-024 · 2026-12-25 · Repo public trên GitHub, nhánh main

- **Quyết định:** github.com/PHUONGNAMKEM/MemoryPreserve, nhánh `main`. Làm tính năng trên nhánh `feat/p<N>-<tên>`.
- **Hệ quả:** không commit `.env`, báo cáo kiểm thử (`docs/test-reports/`), `*.bak`, file khoá, thông tin hạ tầng của dịch vụ khác. Luôn kiểm `git status` trước khi commit.
- **Trạng thái:** Có hiệu lực

## D-023 · 2026-12-25 · Chiến lược test và cổng kiểm thử

- **Quyết định:** Vitest cho cả 3 workspace (projects `shared`, `api`, `web`). Test API gọi HTTP thật vào server cổng ngẫu nhiên; từ Phase 1 dùng DB MySQL thật `memory_test` (tên DB bắt buộc chứa "test"). Playwright cho E2E, so ảnh khung, axe. Mỗi phase kết thúc bằng một Cổng (docs/ROADMAP.md), báo cáo lưu ở máy.
- **Lý do:** bắt lỗi tích hợp thật (cookie, header, SQL); harness đã chạy tốt ở PortfolioAPI.
- **Phương án đã loại:** supertest (thêm thư viện, không cần vì có `fetch`); mock Prisma (bỏ sót lỗi SQL thật).
- **Trạng thái:** Có hiệu lực

## D-022 · 2026-12-25 · Harness database chuyển sang Phase 1

- **Bối cảnh:** MySQL80 trên máy có mật khẩu root; Claude không hỏi mật khẩu trong chat.
- **Quyết định:** Phase 0 không cần DB. Ở Phase 1 bạn tự tạo `apps/api/.env` (DATABASE_URL, TEST_DATABASE_URL) và tự tạo DB.
- **Trạng thái:** Có hiệu lực

## D-021 · 2026-12-25 · Thiếu NODE_ENV thì API coi là production

- **Quyết định:** `loadEnv()` mặc định `NODE_ENV=production`. Production bắt buộc `APP_URL` dùng https. `npm run dev` chạy `src/dev.ts`, file này đặt `NODE_ENV=development` khi `.env` không ghi gì.
- **Lý do:** quên đặt biến trên server thì app vẫn an toàn (cookie Secure, không có route dev như `dev-login`), thay vì lặng lẽ chạy chế độ dev.
- **Phương án đã loại:** mặc định development (nguy hiểm khi quên); dùng `cross-env` (thêm thư viện).
- **Trạng thái:** Có hiệu lực

## D-020 · 2026-12-25 · Script chọn theme là file ngoài, không inline

- **Quyết định:** `apps/web/public/theme-init.js` được nạp đồng bộ trong `<head>` để áp theme và ngôn ngữ trước khi vẽ trang.
- **Lý do:** CSP production là `script-src 'self'`; script inline cần hash và dễ vỡ mỗi lần sửa.
- **Hệ quả:** Vite giữ nguyên thẻ `<script src="/theme-init.js">` (không bundle) và copy file từ `public/` sang `dist/`. Đã kiểm trên bản build.
- **Trạng thái:** Có hiệu lực

## D-019 · 2026-12-25 · Monorepo npm workspaces, shared xuất thẳng TypeScript

- **Quyết định:** `apps/web`, `apps/api`, `packages/shared`. `@memory/shared` trỏ `exports` thẳng vào `src/index.ts`; Vite, esbuild, tsx và Vitest tự biên dịch. API bundle bằng esbuild: gộp `@memory/*`, để nguyên thư viện trong `dependencies`.
- **Lý do:** một lần cài, kiểu dùng chung giữa web và api; tránh bước build riêng cho shared và bẫy alias `tsc-alias`.
- **Phương án đã loại:** tsup (esbuild là đủ, ít tầng hơn); repo riêng cho web và api.
- **Trạng thái:** Có hiệu lực

## D-018 · 2026-12-25 · Toolchain và phiên bản

- **Quyết định:** TypeScript 5.9, React 19, Vite 8, Vitest 5, ESLint 10 (flat config) + typescript-eslint 8, Tailwind CSS 4, React Router 7, TanStack Query 5, i18next, Express 5, zod 4, pino, Prisma 6.19 (Phase 1). Phiên bản khoá trong `package-lock.json`.
- **Lý do:** bản ổn định mới nhất có hỗ trợ lẫn nhau. typescript-eslint 8 chỉ nhận TypeScript < 6.1. React Router 7 giữ cách dùng như v6. Prisma 7+ đổi lớn cách cấu hình (driver adapter, prisma.config.ts), còn Prisma 6 là bản đã chạy thật ở PortfolioAPI.
- **Phương án đã loại:** TypeScript 7; React Router 8; Prisma 8; jsdom 30+ (cần Node ≥ 22.22.2, máy dev đang chạy 22.14; đang ghim jsdom 29.1.1, xem L-002).
- **Trạng thái:** Có hiệu lực

## D-017 · 2026-12-25 · Icon dùng lucide-react

- **Quyết định:** chỉ dùng `lucide-react`. Khi port editor từ portfolio, đổi icon react-icons sang lucide.
- **Lý do:** yêu cầu của bạn; bộ icon đồng nhất, tree-shake tốt.
- **Phương án đã loại:** react-icons.
- **Trạng thái:** Có hiệu lực

## D-016 · 2026-12-25 · API key Cloudinary dùng role Master Admin

- **Bối cảnh:** backend cần upload (authenticated, eager), rename, destroy và ký URL. Hộp thoại tạo key có 4 role: Master Admin, Media Library User, Reports, Viewer.
- **Quyết định:** key riêng tên `MemoryPreserve`, role **Master Admin**.
- **Lý do:** Master Admin là role có toàn quyền với Admin API và Upload API. Media Library User chỉ dùng được khi gắn folder role, mà gắn folder role cho API key chỉ làm được qua Permissions API; role tuỳ chỉnh và Permissions API thuộc gói Enterprise. Reports và Viewer chỉ đọc.
- **Giảm rủi ro:** key riêng cho app này; secret chỉ ở `.env` máy và `/etc/memory/memory.env` trên VPS; lộ thì tạo key mới và tắt key cũ; bật Strict transformations.
- **Trạng thái:** Có hiệu lực

## D-015 · 2026-12-25 · Ảnh lưu trên Cloudinary

- **Quyết định:**
  - Server dùng sharp kiểm và mã hoá lại ảnh (xoá EXIF/GPS, tạo LQIP) rồi upload kiểu `authenticated` vào `memorypreserve/<env>/u_<userId>/<publicId ngẫu nhiên>`, kèm eager 3 cỡ (thumb, md, lg).
  - Ảnh riêng tư: `/media/:id/:variant` kiểm phiên, rồi server stream ảnh từ Cloudinary về (`Cache-Control: private`).
  - Ảnh cộng đồng: 302 tới URL ký trên CDN (`public, max-age=3600`). Gỡ bài thì đổi `public_id` để link cũ hết hiệu lực.
  - Xoá ảnh kèm `invalidate: true`. Interface `StorageDriver`: CloudinaryDriver cho dev/prod, FakeDriver cho test.
  - CSP thêm `https://res.cloudinary.com`. Hạn mức mặc định giảm từ 200 MB xuống 100 MB mỗi người.
- **Lý do:** đĩa VPS nhỏ, dùng chung nhiều dịch vụ. URL ký của gói Free không hết hạn (token có hạn chỉ có từ gói Advanced), nên ảnh riêng tư phải đi qua server để kiểm quyền mỗi lần xem.
- **Phương án đã loại:** lưu trên đĩa VPS + X-Accel-Redirect (bản kế hoạch đầu); trả thẳng URL ký cho ảnh riêng tư (link lộ là xem được mãi).
- **Trạng thái:** Có hiệu lực

## D-014 · 2026-12-25 · Admin không xem được kỷ niệm riêng tư

- **Quyết định:** không có API nào cho admin đọc kỷ niệm riêng tư. Admin chỉ thấy bài đã ĐĂNG (đang chờ duyệt hoặc đã lên cộng đồng). Chỉ chủ kỷ niệm mới xuất được PNG.
- **Trạng thái:** Có hiệu lực

## D-013 · 2026-12-25 · Hạn mức và giới hạn

- **Quyết định:** 100 MB mỗi người (admin chỉnh được, xem D-015). Thùng rác giữ 30 ngày. Tối đa 5 bài ĐĂNG mỗi người mỗi ngày. Ảnh tải lên tối đa 10 MB.
- **Trạng thái:** Có hiệu lực

## D-012 · 2026-12-25 · Danh mục cố định, tiêu đề bắt buộc khi ĐĂNG

- **Quyết định:** 6 danh mục: Đồ công nghệ, Bài học, Chia sẻ, Du lịch, Khoảnh khắc, Khác (mặc định Khác). Tag và album để tự phân loại thêm. Tiêu đề không bắt buộc với kỷ niệm riêng (tối đa 120 ký tự), bắt buộc khi ĐĂNG (từ 3 ký tự).
- **Trạng thái:** Có hiệu lực

## D-011 · 2026-12-25 · Song ngữ vi/en từ đầu, mặc định tiếng Việt

- **Quyết định:** i18next với 2 ngôn ngữ ngay từ Phase 0. Mặc định tiếng Việt; không đoán theo ngôn ngữ trình duyệt. Lựa chọn nhớ trong localStorage (`memory.lang`).
- **Lý do:** người dùng chính là người Việt; nhiều người để trình duyệt tiếng Anh nhưng vẫn muốn giao diện tiếng Việt.
- **Phương án đã loại:** i18next-browser-languagedetector.
- **Trạng thái:** Có hiệu lực

## D-010 · 2026-12-25 · Bầu trời đêm mặc định, có theme sáng

- **Quyết định:** theme `night` (trời sao: canvas port từ portfolio + gradient của skill night-sky-background) là mặc định; theme `light` kiểu sổ lưu niệm. Lựa chọn nhớ trong localStorage (`memory.theme`). Theme sáng không chạy canvas.
- **Trạng thái:** Có hiệu lực

## D-009 · 2026-12-25 · Không làm bình luận, chat, nút báo cáo

- **Quyết định:** cộng đồng chỉ có thả tim (chỉ tác giả thấy số tim), lưu vào "Đã lưu", chia sẻ.
- **Lý do:** lựa chọn của bạn; giảm gánh kiểm duyệt.
- **Rủi ro:** vi phạm sau khi đăng phụ thuộc admin. Giảm bằng: sửa bài thì kiểm duyệt lại, admin ẩn nhanh được. Xem lại nếu bị lạm dụng.
- **Trạng thái:** Có hiệu lực

## D-008 · 2026-12-25 · Tính năng thêm: xuất PNG, "Ngày này năm xưa", Album

- **Trạng thái:** Có hiệu lực

## D-007 · 2026-12-25 · Tường ảnh lưới đều, thumbnail 4:5

- **Quyết định:** lưới đều, ảnh cắt 4:5 bằng react-easy-crop lúc tạo kỷ niệm.
- **Phương án đã loại:** masonry (lệch nhịp, khó so khung).
- **Trạng thái:** Có hiệu lực

## D-006 · 2026-12-25 · Hệ thống khung

- **Quyết định:** hiệu ứng động dựng sẵn (CSS/canvas) và ảnh tự tải làm hoa văn. Không nhận video. FrameConfig v1 là schema zod trong `packages/shared`, **không có trường độ dày viền**: độ dày lấy từ token `--frame-w` (6px desktop, 5px mobile). Tối đa 2 hiệu ứng, 2 sticker, 3 kiểu góc. Từ 24 mẫu trở lên, chia 5 nhóm.
- **Lý do:** mọi thẻ trên tường đều nhau; video nặng và khó kiểm duyệt.
- **Trạng thái:** Có hiệu lực

## D-005 · 2026-12-25 · Đăng nhập Google + GitHub, phiên lưu trong DB

- **Quyết định:** chỉ Google và GitHub, dùng Arctic (state + PKCE). Phiên lưu trong DB (DB chỉ giữ sha256 của token), cookie `__Host-memory` ở production. Email trong `ADMIN_EMAILS` nhận quyền ADMIN. Avatar từ nhà cung cấp được tải về lưu như ảnh hệ thống, để CSP `img-src` vẫn chặt.
- **Lý do:** thu hồi phiên ngay khi đăng xuất, khoá hoặc xoá tài khoản (JWT không làm được).
- **Phương án đã loại:** Facebook và TikTok (bạn bỏ hẳn ngày 2026-12-25, kể cả ở Phase 6); JWT.
- **Trạng thái:** Có hiệu lực

## D-004 · 2026-12-25 · Toàn bộ chạy trên VPS, một origin

- **Quyết định:** nginx trên VPS phục vụ SPA, `/api`, `/media`, `/m/:id` (thẻ OG) dưới `memory.ifanit.io.vn`. API chạy systemd ở cổng 3003.
- **Lý do:** một origin nên không cần CORS và cookie đơn giản; điều khoản Vercel Hobby coi việc xin tiền người xem là thương mại, xung đột với QR donate.
- **Phương án đã loại:** frontend trên Vercel.
- **Trạng thái:** Có hiệu lực

## D-003 · 2026-12-25 · Kiểm duyệt: từ khoá + mô hình ảnh tự host + hàng chờ admin

- **Quyết định:** lọc từ khoá VI/EN (có dấu và không dấu) và mô hình NSFW (nsfwjs + tfjs WASM trong worker_threads) chạy trên VPS. Bài nghi ngờ vào hàng chờ admin. Admin đổi được AUTO/MANUAL. Bộ phân loại lỗi thì bài vào hàng chờ (fail-closed).
- **Lý do:** miễn phí, dữ liệu không rời server.
- **Phương án đã loại:** API kiểm duyệt trả phí (để trong backlog làm lớp bổ sung).
- **Trạng thái:** Có hiệu lực

## D-002 · 2026-12-25 · "Riêng tư" thay cho "offline"

- **Quyết định:** kỷ niệm lưu trên server, chỉ chủ tài khoản xem được. Giao diện gọi là "Riêng tư" vì dữ liệu không thật sự offline.
- **Trạng thái:** Có hiệu lực

## D-001 · 2026-12-25 · Kho cá nhân trước, cộng đồng sau

- **Quyết định:** v1 (Phase 4) là kho kỷ niệm cá nhân. Cộng đồng làm ở Phase 5–6, có công tắc admin bật/tắt toàn bộ.
- **Lý do:** ra mắt sớm phần giá trị cốt lõi; cộng đồng cần kiểm duyệt và thủ tục pháp lý (D-025).
- **Trạng thái:** Có hiệu lực
