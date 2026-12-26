# Spec: Hệ thống khung (Phase 3)

Trạng thái: ĐÃ DUYỆT 2026-12-27, đã code · viết 2026-12-26 · Nhánh `feat/p3-frames`

- **Mục tiêu / người dùng:** mỗi kỷ niệm có một khung riêng, chọn từ mẫu có sẵn rồi chỉnh thêm nếu muốn. Tường vẫn đều vì mọi viền dày như nhau và mọi thẻ cao như nhau.
- **Phạm vi:**
  - Làm: 38 mẫu, trình chỉnh khung, hoa văn tự tải, mẫu của tôi, khung mặc định, đổi khung nhiều kỷ niệm một lúc.
  - KHÔNG làm: chỉnh độ dày viền, video, xuất PNG (Phase 4), khung trong album (Phase 4).

## Bộ mẫu

| Nhóm      | Mẫu                                                                                                         |
| --------- | ----------------------------------------------------------------------------------------------------------- |
| Tối giản  | Nét mảnh (mặc định), Phòng tranh, Mực đen, Chỉ đôi, Bóng mềm, Đường khâu, Tấm nghiêng                       |
| Ánh sáng  | Hoàng hôn, Neon, Đầm nước, Bảy màu (động), Sao chổi (động), Sáng góc, Tia chạy (động), Nhật thực, Than hồng |
| Chất liệu | Bạc (động), Đồng thau (động), Gỗ óc chó, Gỗ sồi, Sơn mài, Đá cẩm thạch                                      |
| Hoài niệm | Ảnh lấy liền, Phim 35mm, Thư máy bay, Tem thư, Sổ dán ảnh, Ảnh tráng 1998                                   |
| Công nghệ | Bo mạch, Cửa sổ dòng lệnh (động), Pixel 8-bit, Bản vẽ kỹ thuật, Đèn bàn phím (động)                         |
| Mùa lễ    | Tết, Trung thu, Giáng sinh, Valentine, Sinh nhật (đều động)                                                 |

Mọi hoa văn, sticker tự vẽ bằng SVG hoặc CSS. Tên có đủ vi/en.

## Thay đổi so với kế hoạch gốc (đã duyệt)

1. **Nhóm Ánh sáng** (gradient và quầng sáng) theo ảnh mẫu bạn chọn trên uiverse.io, cùng viền chuyển màu tự chỉnh (2 tới 4 màu, hướng, chạy vòng) và quầng sáng 3 mức. Bản đầu của spec từng bỏ nhóm này vì D-026; bạn chốt lại là gradient trong khung vẫn đẹp. Hình tự vẽ, không chép code.
2. **Hạt hiệu ứng chỉ dùng CSS**, không làm engine canvas: một cách vẽ cho cả Tường và trang chi tiết. Nếu không đạt mục hiệu năng của Cổng 3 thì mới thêm canvas.
3. **Hoa văn tự tải nằm trong thư viện riêng của user** (tối đa 10), dùng lại được cho nhiều kỷ niệm. Ngoại lệ của D-031 (mỗi ảnh thuộc một kỷ niệm). Vẫn tính vào hạn mức.
4. **Khung có lớp lót** (Phòng tranh, Ảnh lấy liền...) cắt bớt một ít rìa ảnh để thẻ không cao hơn thẻ khác. Ảnh gốc không đổi.

## Tiêu chí chấp nhận

- [x] Schema từ chối: mẫu lạ, màu không phải `#rrggbb`, hơn 2 hiệu ứng, hơn 2 sticker, trường lạ (kể cả độ dày viền).
- [x] `resolveFrame()` cùng đầu vào luôn ra cùng kết quả; phần người dùng chỉnh đè lên mẫu, phần không chỉnh lấy theo mẫu.
- [x] Hoa văn của người khác hoặc sai loại ảnh → 400 `BAD_TEXTURE`, không lưu gì.
- [x] IDOR: B nhận 404 với mẫu của A; đổi khung hàng loạt có id của A thì 404 và không kỷ niệm nào bị đổi.
- [x] Kỷ niệm cũ (chưa có khung) hiện Nét mảnh. Kỷ niệm mới lấy khung mặc định của user.
- [x] Xoá hoa văn đang dùng: kỷ niệm vẫn hiện, viền quay về viền của mẫu.
- [x] Job dọn ảnh thừa không xoá hoa văn trong thư viện. Xoá tài khoản thì xoá hết mẫu và hoa văn.
- [x] Độ dày viền đo được như nhau ở cả 38 mẫu, và chiều cao thẻ như nhau (Playwright, desktop + mobile).
- [x] Chọn mẫu thì ảnh xem trước đổi ngay; dùng được bằng bàn phím; khung nằm trong nháp tự lưu.
- [x] Đổi khung cho nhiều kỷ niệm đã chọn trên Tường, tối đa 100 mỗi lần.
- [x] Giảm chuyển động (hệ điều hành hoặc Cài đặt): không có animation nào chạy, hạt nằm yên.
- [x] Tường 60 thẻ khung động, cuộn 10 giây: không có long task trên 100 ms.

## Thiết kế kỹ thuật

- **shared** `src/frames/`: `frameConfigSchema` (zod, strict), `FRAME_PRESETS` (id, nhóm, giá trị gốc), `resolveFrame(config)`.
  `FrameConfig = { v: 1, preset, border?, corner?, mat?, glow?, photoFilter?, effects?, stickers?, caption? }`. Chỉ lưu mẫu + phần đã chỉnh, nên sửa đẹp hơn một mẫu thì kỷ niệm cũ được theo.
  `border`: `solid | double | dashed` + 1 hoặc 2 màu; `gradient` + 2 tới 4 màu, `angle`, `spin`; hoặc `texture` + `mediaId`. `caption`: hiện tiêu đề hoặc ngày, chọn 1 trong vài phông.
- **Database** (một migration): `memories.frame` JSON null, `users.default_frame` JSON null, bảng `frame_templates` (user_id, name, config; tối đa 20 mỗi user), `MediaKind.FRAME_TEXTURE`.
- **API:**
  - `frame` trong `POST/PATCH /api/memories`, trong thẻ và chi tiết. `defaultFrame` trong `PATCH /api/me`.
  - `GET/POST/PATCH/DELETE /api/frame-templates`.
  - `GET /api/frame-textures`, `DELETE /api/frame-textures/:id`; tải lên bằng `POST /api/media` với `kind=FRAME_TEXTURE`.
  - `PATCH /api/memories/frame` `{ ids, frame }`: một transaction, tất cả hoặc không gì cả.
- **web** `features/frames/`: `memory.frame.tsx` (thay `FramedPhoto`), `frames.css`, `particles.ts`, `stickers/`, `textures/`, `frame.editor.tsx` (các tab: `border.tab`, `look.tabs`, `mine.tab`).
  - Chỗ mở: form thêm/sửa, trang chi tiết ("Đổi khung"), Tường ("Chọn nhiều").
  - Năm tab: Mẫu, Viền, Hiệu ứng, Trang trí, Mẫu của tôi. Dùng `<dialog>` và `<input type="color">` có sẵn của trình duyệt, **không thêm thư viện**.
  - Hạt chỉ chuyển động bằng `transform`/`opacity`; thẻ ra khỏi màn hình thì tạm dừng (IntersectionObserver).
  - Nút tim trên thẻ chuyển xuống cạnh tên để không che khung và sticker.
  - Trang chủ dùng mẫu thật thay cho `.frame-demo`.

## Bảo mật / riêng tư

- Mọi truy vấn lọc theo user từ `currentAuth(req)`. Hoa văn đi qua `/media` nên giữ nguyên kiểm quyền và `private, no-cache`.
- Màu và id chỉ nhận đúng định dạng rồi mới đưa vào style, không ghép chuỗi tự do vào CSS.

## Rủi ro / câu hỏi mở

- Ảnh so sánh khung phải tạo trên Linux của CI (chữ và khử răng cưa khác Windows): lần chạy đầu xuất ảnh ra artifact, bạn duyệt rồi mới commit làm ảnh gốc.
- Hiệu năng trên điện thoại yếu chỉ kiểm được bằng tay.

## Kế hoạch các bước (mỗi bước = một commit)

1. shared: schema, 38 mẫu, `resolveFrame`, test.
2. api: migration, khung trong kỷ niệm và tài khoản, mẫu của tôi, hoa văn, đổi hàng loạt, test IDOR.
3. web: `<MemoryFrame>` + CSS 38 mẫu + hạt + sticker; thay ở Tường, chi tiết, thùng rác, trang chủ.
4. web: trình chỉnh khung trong form và trang chi tiết, hoa văn, mẫu của tôi, khung mặc định.
5. web: chọn nhiều trên Tường và đổi khung hàng loạt.
6. E2E, đo độ dày viền, ảnh so sánh, đo hiệu năng; `reviewer`; docs; `/gate 3`.
