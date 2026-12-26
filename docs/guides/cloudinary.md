# Cloudinary: API key và cấu hình

Ảnh của Memory lưu trên Cloudinary từ Phase 2 (D-015). Bạn tự tạo key và tự dán vào `apps/api/.env`.
**API secret không dán vào chat, không đưa vào frontend, không commit.**

## 1. Tạo API key: chọn role nào?

Trong **Settings → API Keys → Create API Key** của product environment, đặt tên `MemoryPreserve` và chọn role **Master Admin**.

| Role               | Có dùng được cho backend Memory không                                                                                                                                   |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Master Admin**   | **Có.** Toàn quyền với Upload API và Admin API: upload, tạo eager, đổi tên, xoá, ký URL                                                                                 |
| Media Library User | Không. Chỉ có tác dụng khi gắn kèm folder role, mà gắn folder role cho API key chỉ làm được qua Permissions API; role tuỳ chỉnh và Permissions API thuộc gói Enterprise |
| Reports, Viewer    | Không. Chỉ đọc                                                                                                                                                          |

Vì key có quyền cao nên:

1. Dùng **key riêng** cho Memory (như bạn đang làm), không dùng chung với dự án khác.
2. Secret chỉ nằm ở `apps/api/.env` (máy) và `/etc/memory/memory.env` (VPS, quyền 640).
3. Lộ secret: tạo key mới, cập nhật `.env`, rồi tắt hoặc xoá key cũ.
4. Bật **Strict transformations** (Settings → Security) để người ngoài không tự chế biến thể ảnh trên URL công khai, làm hao credit.

## 2. Biến môi trường (`apps/api/.env`)

```
CLOUDINARY_CLOUD_NAME=<cloud name, xem ở Dashboard hoặc mục Product Environment>
CLOUDINARY_API_KEY=<chỉ gồm chữ số>
CLOUDINARY_API_SECRET=<chữ và số lẫn lộn>
CLOUDINARY_FOLDER=memorypreserve/dev
```

Hai giá trị rất dễ dán nhầm chỗ cho nhau. API không khởi động nếu `CLOUDINARY_API_KEY` có ký tự không phải chữ số.

Production dùng `CLOUDINARY_FOLDER=memorypreserve/prod`, để ảnh thử ở máy không lẫn với ảnh thật.

## 3. Cách app dùng Cloudinary (Phase 2)

- Server kiểm ảnh bằng sharp (đúng định dạng, xoá EXIF/GPS, giới hạn kích thước) rồi mới upload.
- Upload kiểu **authenticated** vào `memorypreserve/<env>/u_<userId>/<publicId ngẫu nhiên>`, kèm eager 2 cỡ: thumb (480), md (960). Cỡ lg là bản gốc đã xử lý (D-031).
- **Ảnh riêng tư:** trình duyệt gọi `/media/:id/:variant` → API kiểm phiên đăng nhập → API tải ảnh từ Cloudinary và stream về (`Cache-Control: private, no-cache` + ETag).
  Lý do: URL ký trên gói Free không hết hạn (token có hạn chỉ có từ gói Advanced), nên không đưa thẳng URL Cloudinary cho ảnh riêng.
- **Ảnh cộng đồng:** API trả 302 tới URL ký trên CDN (`public, max-age=3600`). Gỡ bài thì đổi `public_id` để link cũ hết hiệu lực.
- Xoá ảnh dùng `invalidate: true` để CDN xoá bản cache.
- Hạn mức 100 MB mỗi người. Gói Free có 25 credit mỗi tháng, dùng chung cho lưu trữ, băng thông và biến đổi ảnh.
- Test tự động dùng storage giả, không gọi Cloudinary thật. Máy dev hoặc CI không điền ba biến trên thì ảnh nằm ở `apps/api/.media-dev/`.
