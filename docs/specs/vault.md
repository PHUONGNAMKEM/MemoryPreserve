# Spec: Hoàn thiện kho cá nhân (Phase 4)

Trạng thái: ĐÃ DUYỆT 2026-12-27 · viết 2026-12-27 · Nhánh `feat/p4-vault`

- **Mục tiêu / người dùng:** gom kỷ niệm thành album, tải ảnh kèm khung để khoe ở nơi khác, mang được toàn bộ dữ liệu về máy. Chủ trang tự sửa phần ủng hộ, hạn mức, thông báo mà không cần sửa code.
- **Phạm vi:**
  - Làm: album, xuất PNG kèm khung, tải dữ liệu (ZIP), trang quản trị tối thiểu, nội dung các trang tĩnh, trang chủ thử khung, gia cố.
  - KHÔNG làm: chia sẻ album ra ngoài, cộng đồng (Phase 5), deploy (Phase 6, D-035).

## Tiêu chí chấp nhận

**Album**

- [x] Tạo, đổi tên, sửa mô tả, chọn ảnh bìa, xoá. Xoá album không xoá kỷ niệm.
- [x] Trên Tường "Chọn nhiều" rồi thêm vào album có sẵn hoặc album mới; thêm trùng không tạo bản thứ hai.
- [x] Kéo thả để sắp xếp bằng chuột, chạm và bàn phím; tải lại trang vẫn đúng thứ tự.
- [x] Kỷ niệm vào thùng rác thì ẩn khỏi album, khôi phục thì trở lại đúng chỗ. Ảnh bìa bị xoá thì lấy kỷ niệm đầu tiên.
- [x] IDOR: B nhận 404 với album của A; không thêm được kỷ niệm của A vào album của B.

**Xuất PNG**

- [x] Ảnh 1080×1350, giống khung trên trang ở cả 38 mẫu (so ảnh), chữ Việt đúng phông.
- [x] Chọn nền (đêm, giấy, trong suốt) và có ghi tên kỷ niệm hay không. Không tự chèn logo hay tên trang.
- [x] Trình duyệt không xuất được thì báo rõ, không tải về ảnh trắng.

**Tải dữ liệu**

- [x] ZIP gồm `memories.json`, trang `index.html` mở xem được khi không có mạng, và mọi ảnh (cả thùng rác, album, mẫu khung).
- [x] Có thanh tiến độ, huỷ được. Một ảnh lỗi thì vẫn xong và ghi rõ ảnh nào thiếu.
- [x] Chỉ có dữ liệu của chính mình.

**Quản trị**

- [x] Người thường gọi `/api/admin/*` nhận 404, không thấy mục Quản trị.
- [x] Sửa phần ủng hộ (ảnh QR, ngân hàng, số tài khoản, chủ tài khoản, lời nhắn vi/en), kênh liên hệ, hạn mức mặc định, thông báo chung (vi/en, bật/tắt). Mỗi lần sửa ghi `AuditLog`.
- [x] Không có API hay màn hình nào cho admin xem kỷ niệm riêng tư.

**Trang tĩnh và trang chủ**

- [ ] (đã viết, chờ duyệt chữ) Ủng hộ, Quy tắc, Quyền riêng tư, Điều khoản, Xoá dữ liệu có nội dung thật vi/en, bạn duyệt trước khi đóng cổng.
- [x] Khách ở trang chủ thử đổi khung trên ảnh mẫu, không cần đăng nhập.

**Gia cố**

- [x] Menu điều hướng trên điện thoại, đóng khi bấm ra ngoài (D-034).
- [x] Gói JS chính dưới 500 kB. Có tiêu đề, mô tả, ảnh xem trước cho trang công khai; `robots.txt`; cài được như app.
- [ ] axe không có lỗi nghiêm trọng; Lighthouse đạt chỉ tiêu của Cổng 4; E2E chạy trên bản build production ở máy.
- [ ] Xong các mục còn lại của Cổng 2: URL ảnh không ký (đạt), màn 375 px (đạt), Lighthouse trang Tường (Performance 79, chỉ tiêu 85; D-040).

## Thiết kế kỹ thuật

- **Database** (một migration): `albums` (user_id, title, description, cover_memory_id), `album_items` (album_id, memory_id, position; khoá chính đôi; xoá theo album và kỷ niệm), `MediaKind.SYSTEM` cho ảnh QR. `settings` đã có bảng.
- **API:** `/api/albums` (danh sách, tạo, xem, sửa, xoá), `POST/DELETE /api/albums/:id/items`, `PUT /api/albums/:id/order`; `GET /api/me/export` (JSON); `GET /api/site` (phần công khai của cài đặt); `GET/PATCH /api/admin/settings`.
- **Xuất PNG:** làm trên trình duyệt từ chính `<FrameShell>`, để chỉ có một cách vẽ khung. **Rủi ro lớn nhất của phase**: bước đầu tiên là chạy thử cả 38 mẫu trên Chrome, Firefox và WebKit rồi mới làm giao diện.
- **ZIP:** đóng gói trên trình duyệt. VPS ít RAM nên server chỉ trả JSON và từng ảnh như bình thường.
- **Cài đặt trang:** kiểm bằng zod ở `packages/shared`. Số tài khoản, kênh liên hệ chỉ nằm trong database, không nằm trong repo public.

## Thư viện mới (cần duyệt)

| Gói                                                        | Để làm gì                     | Vì sao                                                                  |
| ---------------------------------------------------------- | ----------------------------- | ----------------------------------------------------------------------- |
| `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` | Kéo thả sắp xếp album         | Dùng được bằng chạm và bàn phím. Đã có trong kế hoạch gốc               |
| `modern-screenshot`                                        | Vẽ khung ra PNG               | Nhỏ, không kéo theo gói nào. Chạy thử không đạt thì đổi `html-to-image` |
| `client-zip`                                               | Đóng gói ZIP trên trình duyệt | Nhỏ, không kéo theo gói nào                                             |
| `@axe-core/playwright` (chỉ dev)                           | Kiểm khả năng tiếp cận        | Cổng 4 yêu cầu                                                          |

Tất cả miễn phí: MIT, riêng axe là MPL-2.0 và không nằm trong bản phát hành.

## Rủi ro / câu hỏi mở

- Safari có thể vẽ thiếu vài hiệu ứng khi xuất PNG. Mẫu nào không đạt thì ghi rõ và vẽ bản tĩnh đơn giản hơn cho lúc xuất.
- Nội dung pháp lý do mình soạn nháp, không phải tư vấn pháp lý.

## Kế hoạch các bước (mỗi bước = một commit)

1. Chạy thử xuất PNG cho 38 mẫu, chốt thư viện.
2. shared + api: album, migration, test IDOR.
3. web: trang Album, thêm từ Tường, kéo thả, ảnh bìa.
4. web: xuất PNG ở trang chi tiết.
5. Tải dữ liệu (ZIP) trong Cài đặt.
6. Quản trị: cài đặt trang, trang Ủng hộ, thông báo chung, hạn mức.
7. Trang tĩnh vi/en, trang chủ thử khung.
8. Gia cố: menu điện thoại, tách gói JS, SEO, cài như app, axe, Lighthouse, `/security-review`.
9. E2E trên bản build, `reviewer`, docs, `/gate 4`.
