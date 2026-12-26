# Bài học từ lỗi đã sửa

> Trước khi sửa một lỗi: tìm ở đây (theo triệu chứng, tên file, từ khoá).
> Sau khi sửa: thêm mục mới lên ĐẦU, theo mẫu ở cuối file.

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
