# Tiến độ

Cập nhật: 2026-12-27 · Branch: `feat/p4-vault` (đã push, chưa có PR) · Phase 1, 2, 3 đã gộp vào `main` (`2452e38`)

## Mục tiêu hiện tại

- **Phase 4** (spec `docs/specs/vault.md`): code xong, đã push. Cổng 4: 9 mục đạt, còn 2 mục chờ (CI chạy khi có PR vào `main`, nội dung pháp lý cần người dùng đọc).
- **Phase 5** (cộng đồng): người dùng quyết **để sau** (2026-12-27). Đã chạy thử mô hình lọc ảnh và viết spec `docs/specs/community.md` (chưa commit, chỉ ở máy, **chưa duyệt**), chưa viết code.
- Deploy để sau khi xong mọi phase (D-035).

## Đã xong trong Phase 4

| Bước | Nội dung                                                                                                                               |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 1–4  | Ảnh gốc 38 khung, xuất PNG, API và trang Album                                                                                         |
| 5    | Tải toàn bộ dữ liệu thành ZIP xem được khi không có mạng                                                                               |
| 6    | Trang quản trị, trang Ủng hộ, thông báo chung, hạn mức mặc định                                                                        |
| 7    | Quy tắc, Quyền riêng tư, Điều khoản, Xoá dữ liệu (`legal.json` vi/en), thử khung ở trang chủ                                           |
| 8    | Gia cố: menu màn hình nhỏ, manifest, SEO, CSP, axe, E2E trên bản build, sửa các lỗi `reviewer` tìm ra, tối ưu lần mở trang đầu (D-040) |
| 9    | Cổng 4: báo cáo ở `docs/test-reports/phase-4.md` (chỉ ở máy)                                                                           |

## Kết quả kiểm gần nhất

`npm test` 423/423, E2E trên bản build 31 đạt, 0 lỗi. Lighthouse (bản build, 3 lượt mỗi trang, `--disable-gpu`):

| Trang                  | Performance | Accessibility | Best Practices | SEO  |
| ---------------------- | ----------- | ------------- | -------------- | ---- |
| `/`                    | 92–93       | 100           | 96             | 100  |
| `/rules`               | 93          | 100           | 96             | 100  |
| `/wall` với 50 kỷ niệm | 85–86       | 100           | 100            | 100  |
| Chỉ tiêu               | ≥ 85        | ≥ 95          | ≥ 95           | ≥ 90 |

Không tắt GPU thì `/wall` chỉ được 62–73, vì Chrome hồ sơ trắng phải biên dịch shader (D-040).

## Chờ người dùng

1. **Đọc và duyệt nội dung pháp lý.** Các cam kết: sao lưu xoá sau 14 ngày và có bản trên máy riêng của người vận hành, log máy chủ 30 ngày, nhật ký thao tác 365 ngày (mới thêm, có job tự xoá), báo trước 30 ngày khi đóng trang, từ 16 tuổi, theo luật Việt Nam.
2. **Mở PR `feat/p4-vault` → `main`** trên GitHub (máy không có `gh` nên Claude không mở được). CI chỉ chạy khi có PR. CI có thể báo ảnh gốc khung khác vì đã sửa lỗi Safari (L-013): khi đó lấy ảnh mới từ artifact `frames-baseline`, người dùng xem lại rồi commit.
3. Xem lại vài trang ở điện thoại thật (G2-13).
4. Điền kênh liên hệ và thông tin ủng hộ trong trang Quản trị (phải có kênh liên hệ trước khi mở trang).

## Bước tiếp theo

1. Có PR: xem CI, sửa nếu đỏ, điền G4-03 vào `docs/test-reports/phase-4.md`. Người dùng duyệt nội dung pháp lý xong thì đóng Cổng 4 và gộp PR.
2. Khi người dùng bảo làm Phase 5: hỏi duyệt `docs/specs/community.md` (4 quyết định, 3 thư viện TensorFlow.js, file mô hình 4 MB trong repo), rồi tách nhánh `feat/p5-community`.
3. Xong Phase 5 thì sang Phase 6 luôn: người dùng tự chạy lệnh trên VPS.

## Người dùng đã chốt

- Đã duyệt kế hoạch Phase 4, các thư viện trong bảng của spec, và commit từng bước ở máy trên `feat/p4-vault`. Đã duyệt push nhánh này (2026-12-27).
- Đã xem 38 mẫu khung: ổn (đóng G3-11, G3-12).
- Xong tất cả các phase rồi mới deploy lên VPS (D-035). Quy tắc popup (D-034).

## Câu hỏi mở / bị chặn

- Cổng production: lúc deploy (Phase 6) chọn cổng trống bằng `ss -tlnp`; máy dev vẫn dùng 3003.
- Phase 6: nginx đặt CSP giống `apps/web/vite.config.ts` và các header bảo mật cho HTML, `log_format` không ghi chuỗi truy vấn, thêm `limit_req` cho `/media` công khai.
- `npm audit`: 4 high trong `@prisma/config` (chỉ CLI), cần Prisma 7; giữ Prisma 6 (D-029).
- Node máy 22.14: cảnh báo EBADENGINE; nâng Node thì nâng được jsdom 30+ (L-002) và Lighthouse 13.
- DNS `memory.ifanit.io.vn` → VPS đã có; nginx chưa có server block tới Phase 6.

## Lưu ý cho phiên sau

- Hook `.claude/hooks/format.mjs` và `verify.mjs` đang bật.
- Test API cần `TEST_DATABASE_URL` (tên DB chứa "test"); harness tự `migrate deploy` và chặn bảng sai collation (L-004).
- `npm run test:e2e` dùng `npm run dev` sẵn có, tải ảnh thật lên Cloudinary rồi tự xoá. `npm run test:e2e:build` lưu ảnh trên đĩa máy.
- `npm run dev` của người dùng ở 3003/5173: không tắt. Dừng server nền trên Windows phải kiểm cổng (L-003).
- Đo Lighthouse: dùng `lighthouse@12` kèm `--disable-gpu`, nếu không điểm nhảy theo card đồ hoạ (D-040).
- Lệnh Bash quá dài bị từ chối trên Windows: viết script bằng công cụ Write rồi chạy bằng lệnh ngắn.
- `/security-review` lỗi vì repo ở máy không có `origin/HEAD`; đã soát tay thay thế.

## Backlog ngắn

- [ ] G0-13 phần còn lại + G0-14 (`curl http://localhost:3003/api/health`): người dùng kiểm tay nếu chưa
- [ ] Câu báo `BAD_MEDIA` khi gửi lại form dễ gây hiểu nhầm
- [ ] Xem lại Branding Google trước khi Publish app (Phase 6)
