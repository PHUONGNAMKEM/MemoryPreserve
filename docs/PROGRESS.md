# Tiến độ

Cập nhật: 2026-12-27 · Branch: `feat/p4-vault` (chỉ ở máy, CHƯA push) · Phase 1, 2, 3 đã gộp vào `main` (`2452e38`)

## Mục tiêu hiện tại

Phase 4 (hoàn thiện kho cá nhân), spec `docs/specs/vault.md`. Cả 9 bước đã làm xong ở máy, code đã commit. Cổng 4 **chưa đóng**: còn các mục ở "Chờ người dùng".
Deploy để sau khi xong mọi phase (D-035).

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

Số liệu đầy đủ ở `docs/test-reports/phase-4.md`. Lighthouse (bản build, 3 lượt mỗi trang, `--disable-gpu`):

| Trang                  | Performance | Accessibility | Best Practices | SEO  |
| ---------------------- | ----------- | ------------- | -------------- | ---- |
| `/`                    | 91–92       | 100           | 96             | 100  |
| `/rules`               | 92          | 100           | 96             | 100  |
| `/wall` với 50 kỷ niệm | **79**      | 100           | 100            | 100  |
| Chỉ tiêu               | ≥ 85        | ≥ 95          | ≥ 95           | ≥ 90 |

`/wall` thiếu 6 điểm. Phần còn lại là dung lượng phải tải trước tấm ảnh đầu tiên trên mạng 4G chậm mô phỏng. Đã thử cỡ ảnh 360 px: lên 82, vẫn thiếu.

## Chờ người dùng

1. **`/wall` 79 điểm:** chấp nhận mức này cho trang sau đăng nhập, hay làm tiếp (thêm cỡ ảnh nhỏ, bỏ nét chữ 500, tách ngôn ngữ; ước chừng chạm 85 chứ không chắc).
2. **Đọc và duyệt nội dung pháp lý.** Các cam kết: sao lưu xoá sau 14 ngày và có bản trên máy riêng của người vận hành, log máy chủ 30 ngày, nhật ký thao tác 365 ngày (mới thêm, có job tự xoá), báo trước 30 ngày khi đóng trang, từ 16 tuổi, theo luật Việt Nam.
3. **Cho phép push `feat/p4-vault`** để CI chạy (mục "CI xanh"). CI có thể báo ảnh gốc khung khác vì đã sửa lỗi Safari (L-013).
4. Xem lại vài trang ở điện thoại thật (G2-13).
5. Điền kênh liên hệ và thông tin ủng hộ trong trang Quản trị (phải có kênh liên hệ trước khi mở trang).

## Bước tiếp theo

1. Có trả lời cho 1–3 ở trên: push, mở PR, xem CI, đóng Cổng 4.
2. Phase 5 (cộng đồng): `/feature`, viết `docs/specs/community.md`, chờ duyệt.

## Người dùng đã chốt

- Đã duyệt kế hoạch Phase 4, các thư viện trong bảng của spec, và commit từng bước ở máy trên `feat/p4-vault`. **Chưa duyệt push.**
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
