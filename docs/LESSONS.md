# Bài học từ lỗi đã sửa

> Trước khi sửa một lỗi: tìm ở đây (theo triệu chứng, tên file, từ khoá).
> Sau khi sửa: thêm mục mới lên ĐẦU, theo mẫu ở cuối file.

## L-015 · 2026-12-27 · Đang gửi ảnh hay bản xuất mà hỏng giữa chừng thì log không có gì

- **Triệu chứng:** đọc database hoặc kho ảnh lỗi khi đã gửi được một phần: người dùng thấy lỗi mạng, log của API im lặng. Agent `reviewer` phát hiện khi đọc code.
- **Nguyên nhân gốc:** `pipeline` huỷ kết nối trước rồi mới báo lỗi. Code nhìn vào "kết nối đã đóng" để đoán người dùng bỏ đi, nên lỗi thật cũng bị coi là người dùng bỏ đi.
- **Cách sửa:** `sendStream()` phân biệt bằng loại lỗi (`ERR_STREAM_PREMATURE_CLOSE`, `AbortError` là người dùng bỏ đi).
- **Test chống tái phát:** `apps/api/test/export.test.ts` ("đứt giữa chừng"), `apps/api/test/media.test.ts`
- **Quy tắc rút ra:** gửi luồng dữ liệu thì dùng `sendStream`, không gọi `pipeline` thẳng → đã thêm vào Gotchas trong CLAUDE.md: có.
- **Vùng code liên quan:** `apps/api/src/lib/send.stream.ts`

## L-014 · 2026-12-27 · Dùng hằng ngày vẫn bị đăng xuất sau 30 ngày

- **Triệu chứng:** phiên hứa "hết hạn sau 30 ngày không dùng", nhưng trình duyệt bỏ cookie đúng 30 ngày sau lúc đăng nhập. Có từ Phase 1, `reviewer` phát hiện trước khi ra mắt.
- **Nguyên nhân gốc:** mỗi lần dùng chỉ đẩy hạn trong database; cookie có hạn riêng và không được gửi lại.
- **Cách sửa:** `validateSession` báo `renewed`, middleware gửi lại cookie. Riêng `/media` chỉ đọc phiên, vì phản hồi cache công khai không được kèm Set-Cookie.
- **Test chống tái phát:** `apps/api/test/auth.test.ts`
- **Quy tắc rút ra:** hạn nằm ở hai nơi (database và cookie) thì phải gia hạn cả hai → đã thêm vào Gotchas trong CLAUDE.md: không.
- **Vùng code liên quan:** `apps/api/src/modules/session/`

## L-013 · 2026-12-27 · Trên Safari khung mất phần lót dưới ảnh (dải trắng của Polaroid)

- **Triệu chứng:** Chrome và Firefox vẽ đúng, Safari/WebKit cho ảnh tràn xuống che mất lớp lót và dòng tên. Phát hiện khi thử xuất PNG trên cả 3 trình duyệt; E2E chỉ chạy Chromium nên Phase 3 không thấy.
- **Nguyên nhân gốc:** `.mf-mat` có chiều cao từ `aspect-ratio`, ảnh bên trong dùng `height: 100%`. WebKit không coi chiều cao đó là xác định khi có thêm padding.
- **Cách sửa:** `.mf-mat { height: 125cqi }` (4:5 theo bề rộng khung).
- **Test chống tái phát:** `e2e/frames.spec.ts` đo chiều cao khung ở Chromium; WebKit kiểm bằng ảnh khi đổi `frames.css` (chưa có trong CI).
- **Quy tắc rút ra:** đổi CSS của khung thì xem cả trên WebKit, không chỉ Chrome.
- **Vùng code liên quan:** `features/frames/frames.css`

## L-012 · 2026-12-27 · Không bấm được "Lưu kỷ niệm", đổi khung mà không thấy gì

- **Triệu chứng:** chọn ảnh xong bấm "Đổi khung" thì trình chỉnh vẽ trên tranh minh hoạ, chọn khung xong form không đổi, nút Lưu mờ mà không nói lý do.
- **Nguyên nhân gốc:** ảnh còn ở bước cắt (chưa bấm "Dùng ảnh này") nên form coi như chưa có ảnh. Nút Lưu bị khoá theo trạng thái đó nhưng không có chữ giải thích. Người dùng không biết còn một bước.
- **Cách sửa:** bỏ bước bắt buộc. "Đổi khung" và "Lưu kỷ niệm" tự dùng phần ảnh đang chọn (`useThumbnail().commit()`); bản đã cắt hiện ngay trong khung từ máy, phần tải lên chạy nền. Tải lỗi thì về lại bước cắt kèm lý do, bấm Lưu lần nữa là thử lại.
- **Test chống tái phát:** `apps/web/src/app/thumbnail.test.tsx`, `e2e/frame.editor.spec.ts`
- **Quy tắc rút ra:** nút bị khoá phải nói vì sao, tốt hơn là tự làm giúp bước còn thiếu → đã thêm vào CLAUDE.md: có.
- **Vùng code liên quan:** `features/memories/useThumbnail.ts`, `pages/memory.form.page.tsx`

## L-011 · 2026-12-27 · Mở trình chỉnh khung là sập trang trên Chrome mới

- **Triệu chứng:** `TypeError: destroy is not a function` khi mở hộp thoại; test jsdom vẫn xanh. Phát hiện trước khi commit, lúc chạy thử trên trình duyệt thật.
- **Nguyên nhân gốc:** `useEffect(() => phanTu.scrollIntoView(...))` trả kết quả của hàm cho React. Chrome mới cho `scrollIntoView` trả về Promise, React tưởng đó là hàm dọn dẹp. jsdom không có hàm này nên không thấy.
- **Cách sửa:** thêm ngoặc nhọn để effect không trả gì. `test/setup.ts` giả lập `scrollIntoView` trả Promise như Chrome.
- **Test chống tái phát:** `frame.editor.test.tsx` (cả 21 test hỏng nếu viết lại kiểu cũ)
- **Quy tắc rút ra:** effect gọi hàm của trình duyệt thì luôn dùng ngoặc nhọn → đã thêm vào Gotchas trong CLAUDE.md: có.
- **Vùng code liên quan:** `features/frames/frame.editor.tsx`

## L-010 · 2026-12-27 · Chèn ảnh báo "Có lỗi xảy ra" dù khoá Cloudinary đã đúng

- **Triệu chứng:** sửa khoá trong `apps/api/.env` xong, tải ảnh vẫn 500; giao diện chỉ hiện "Có lỗi xảy ra, bạn thử lại nhé".
- **Nguyên nhân gốc:** `tsx watch` chỉ theo dõi mã nguồn, không theo dõi `.env`, nên API đang chạy vẫn giữ khoá cũ. Lỗi của kho ảnh lại rơi vào nhánh 500 chung nên không ai biết hỏng ở đâu.
- **Cách sửa:** `tsx watch --include .env`. Kho ảnh lỗi trả 502 `STORAGE_UNAVAILABLE` (lỗi gốc chỉ vào log); `errorText()` có câu riêng cho mất mạng, server lỗi, kho ảnh lỗi, hết phiên, dữ liệu sai; trình soạn thảo nêu tên ảnh chưa chèn được. Thời gian chờ Cloudinary tăng lên 50 giây vì đo được có lần mất 23 giây.
- **Test chống tái phát:** `apps/api/test/media.test.ts` → "storage lỗi → 502…"; `apps/web/src/lib/error.text.test.ts`; `editor.test.tsx` → "một ảnh lỗi…".
- **Quy tắc rút ra:** lỗi của dịch vụ ngoài phải có mã riêng; giao diện hiện lỗi qua `errorText()`, không dùng thẳng câu chung → đã thêm vào Quy ước code trong CLAUDE.md: có.

## L-009 · 2026-12-26 · Sửa kỷ niệm ở hai máy: bản lưu sau lặng lẽ xoá mất bản trước

- **Triệu chứng:** (reviewer phát hiện) form sửa mở từ dữ liệu cũ trong bộ nhớ đệm hoặc từ nháp cũ, bấm Lưu thì đè lên nội dung vừa sửa ở máy khác mà không báo gì.
- **Nguyên nhân gốc:** form gửi lại toàn bộ giá trị, server không biết người dùng đang sửa trên bản nào.
- **Cách sửa:** trang sửa chờ dữ liệu mới từ server; gửi kèm `baseUpdatedAt` (nằm cả trong nháp); server khoá dòng, so rồi trả 409 `CONFLICT`.
- **Test chống tái phát:** `apps/api/test/memories.test.ts`; `apps/web/src/app/memories.test.tsx` → "bài vừa được sửa ở máy khác…", "mở lại trang sửa…".
- **Quy tắc rút ra:** form sửa nào lưu cả bản ghi thì phải gửi kèm phiên bản đang sửa → thêm vào Gotchas trong CLAUDE.md: không.

## L-008 · 2026-12-26 · Chèn nhiều ảnh vào bài chỉ còn ảnh cuối

- **Triệu chứng:** (reviewer phát hiện) chọn 2 ảnh thì bài chỉ giữ ảnh thứ hai; thả nhiều ảnh thì thứ tự bị đảo; gõ chữ ngay sau khi chèn thì mất ảnh.
- **Nguyên nhân gốc:** sau `setImage`, Tiptap để ảnh ở trạng thái đang chọn (NodeSelection). Lần chèn hoặc phím gõ tiếp theo thay thế phần đang chọn.
- **Cách sửa:** tải xong hết rồi chèn một lần bằng `insertContentAt`, sau đó đưa con trỏ vào chỗ gõ chữ sau ảnh cuối.
- **Test chống tái phát:** `apps/web/src/components/editor/editor.test.tsx` → nhóm "ảnh trong bài"; `e2e/memories.spec.ts` chèn 2 ảnh rồi gõ tiếp.
- **Quy tắc rút ra:** test chức năng chèn luôn thử từ 2 phần tử và gõ tiếp sau đó → thêm vào Gotchas trong CLAUDE.md: không.

## L-007 · 2026-12-26 · Lỗi từ Cloudinary chứa nguyên API key đã gửi

- **Triệu chứng:** upload thật trả 500; log của API in ra giá trị trong `CLOUDINARY_API_KEY`. Nếu điền nhầm secret vào ô key thì secret bị lộ.
- **Nguyên nhân gốc:** Cloudinary trả câu lỗi dạng "Invalid api_key <giá trị>", và code ghi thẳng object lỗi của thư viện vào log.
- **Cách sửa:** `redactCredentials()` che key, secret rồi tạo Error mới (không kèm object gốc). `loadEnv()` chỉ nhận API key toàn chữ số nên điền nhầm thì dừng ngay lúc khởi động.
- **Test chống tái phát:** `apps/api/test/media.test.ts`, `apps/api/test/env.test.ts`
- **Quy tắc rút ra:** không ghi thẳng lỗi của dịch vụ ngoài vào log → đã thêm vào Gotchas trong CLAUDE.md: có.

## L-006 · 2026-12-26 · Xoá xong thì nhận 404 vì trang chi tiết tải lại chính nó

- **Triệu chứng:** xoá kỷ niệm ở trang chi tiết: console có hai lỗi 404, trang có thể nháy "Không tìm thấy" trước khi về Tường.
- **Nguyên nhân gốc:** sau khi xoá, `invalidateQueries` tải lại mọi truy vấn đang mở, gồm cả kỷ niệm vừa xoá.
- **Cách sửa:** truy vấn chi tiết chỉ đánh dấu là cũ (`refetchType: "none"`), danh sách mới tải lại.
- **Test chống tái phát:** `apps/web/src/app/memories.test.tsx` → "xoá: về Tường, bấm Hoàn tác thì khôi phục"; E2E kiểm console không có lỗi.
- **Quy tắc rút ra:** E2E luôn kiểm lỗi console → đã thêm vào Gotchas trong CLAUDE.md: không.

## L-005 · 2026-12-26 · `npm install` báo EPERM khi `npm run dev` đang chạy

- **Triệu chứng:** `EPERM: operation not permitted, unlink query_engine-windows.dll.node`.
- **Nguyên nhân gốc:** trên Windows, API đang chạy khoá file engine của Prisma, mà `postinstall` chạy `prisma generate` ghi đè file đó.
- **Cách sửa:** dừng `npm run dev` rồi cài. Không dừng được thì `npm install --ignore-scripts` (khi schema không đổi).
- **Quy tắc rút ra:** dừng dev server trước khi cài gói hoặc đổi schema → đã thêm vào Gotchas trong CLAUDE.md: có.

## L-004 · 2026-12-25 · Prisma tự ghi collation không phân biệt dấu vào migration

- **Triệu chứng:** DB tạo bằng `utf8mb4_0900_as_ci` (D-028) nhưng file migration Prisma sinh ra có `DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci` cho từng bảng.
- **Nguyên nhân gốc:** Prisma (MySQL) luôn gắn `utf8mb4_unicode_ci` vào `CREATE TABLE`, bỏ qua collation mặc định của DB. `unicode_ci` coi "ma" = "mà" = "mã".
- **Cách sửa:** `prisma migrate dev --create-only` → thay `utf8mb4_unicode_ci` bằng `utf8mb4_0900_as_ci` trong `migration.sql` → `prisma migrate dev`. `test/global-setup.ts` kiểm collation của mọi bảng trong DB test và báo lỗi nếu sai.
- **Quy tắc rút ra:** không áp migration tự sinh mà chưa đọc SQL → đã thêm vào Gotchas trong CLAUDE.md: có.

## L-003 · 2026-12-25 · Tắt `npm run dev` chạy nền mà cổng 5173/3003 vẫn bận

- **Triệu chứng:** dừng task nền `npm run dev` báo thành công, nhưng `netstat` vẫn thấy `node.exe` nghe ở 5173 và 3003; lần chạy sau báo cổng đã bị chiếm.
- **Nguyên nhân gốc:** trên Windows, dừng tiến trình cha (shell → concurrently → npm) không kéo theo tiến trình con (`tsx watch`, `vite`).
- **Cách sửa:** sau khi dừng, kiểm `netstat -ano | grep LISTENING | grep -E ":(5173|3003) "`, xác nhận PID là tiến trình mình mở (`tasklist`), rồi `taskkill //PID <pid> //T //F`.
- **Quy tắc rút ra:** dừng dev server trên Windows luôn kiểm lại cổng → đã thêm vào Gotchas trong CLAUDE.md: có.

## L-002 · 2026-12-25 · Test web không khởi động được trên Node 22.14

- **Triệu chứng:** `npm test`: test của shared và api pass, 3 file test web báo `Failed to start forks worker`, nguyên nhân `TypeError: Cannot read properties of undefined (reading 'bind')` trong `undici/lib/interceptor/decompress.js`.
- **Nguyên nhân gốc:** `jsdom@31` phụ thuộc `undici@8`, cần Node ≥ 22.19 (jsdom 30+ ghi engines `^22.22.2`). Máy đang chạy Node 22.14. `npm install` đã báo EBADENGINE nhưng chỉ là cảnh báo.
- **Cách sửa:** ghim `jsdom` ở `^29.1.1` (engines `^22.13.0`, dùng `undici@7`), rồi `npm dedupe` để bỏ bản jsdom 31 còn sót ở gốc (Vitest khai báo jsdom là peer tuỳ chọn `"*"` và nạp bản ở gốc `node_modules`).
- **Test chống tái phát:** chính bộ test web (`apps/web/src/**/*.test.ts(x)`) phải khởi động được trên Node 22.13+.
- **Quy tắc rút ra:** sau `npm install`, đọc kỹ EBADENGINE; chỉ nâng jsdom lên 30+ khi máy dev đã lên Node ≥ 22.22.2 → đã thêm vào Gotchas trong CLAUDE.md: có.
- **Vùng code liên quan:** `apps/web/package.json`, `package-lock.json`

## L-001 · 2026-12-25 · Đọc file UTF-8 bằng PowerShell ra ký tự lỗi

- **Triệu chứng:** `Get-Content -Raw` trên file Markdown tiếng Việt in ra chữ lỗi (ví dụ "Ä‘" thay cho "đ").
- **Nguyên nhân gốc:** Windows PowerShell 5.1 đọc file UTF-8 không có BOM theo bảng mã ANSI của hệ thống. `Set-Content` mặc định cũng ghi bằng ANSI.
- **Cách sửa:** đọc file bằng công cụ Read; ghi file bằng công cụ Write. Cần PowerShell thì thêm `-Encoding utf8`.
- **Quy tắc rút ra:** không đọc/ghi file chữ bằng PowerShell trên máy này → đã thêm vào Gotchas trong CLAUDE.md: có.

<!--
## L-xxx · <YYYY-MM-DD> · <Triệu chứng ngắn gọn>
- **Triệu chứng:** <người dùng thấy gì>
- **Nguyên nhân gốc:** <vì sao xảy ra, không chỉ "sửa dòng X">
- **Cách sửa:** <tóm tắt> · commit `<hash>`
- **Test chống tái phát:** `<path/to/test>` → "<tên test case>"
- **Quy tắc rút ra:** <một câu> → đã thêm vào Gotchas trong CLAUDE.md: có/không
- **Vùng code liên quan:** `<path>`
-->
