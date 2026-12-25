# MemoryPreserve

**Memory** là web app miễn phí để lưu giữ kỷ niệm: món đồ công nghệ, bài học, chia sẻ, chuyến đi.
Mỗi kỷ niệm là một tấm ảnh trong khung trang trí của riêng bạn. Kỷ niệm riêng tư theo mặc định;
khi muốn, bạn ĐĂNG lên cộng đồng (có kiểm duyệt), nơi chỉ có thả tim, lưu và chia sẻ.

> Đang phát triển: **Phase 0 (nền móng)**. Dự kiến chạy tại https://memory.ifanit.io.vn.

## Tính năng dự kiến

- Tường ảnh lưới đều, thumbnail 4:5; tìm kiếm không dấu, lọc theo danh mục, album, "Ngày này năm xưa".
- Trình soạn thảo kiểu Word: phông chữ, cỡ chữ, căn lề, màu chữ, chèn ảnh.
- Hệ thống khung: hơn 24 mẫu (gradient, vintage, tối giản, công nghệ, lễ hội), tuỳ biến màu, hiệu ứng lấp lánh, ảnh hoa văn.
  Độ dày viền cố định để mọi thẻ đều nhau.
- Xuất ảnh kỷ niệm kèm khung (PNG). Tải toàn bộ dữ liệu, xoá tài khoản bất cứ lúc nào.
- Giao diện bầu trời đêm (mặc định) và sổ lưu niệm (sáng). Tiếng Việt và English.
- Đăng nhập bằng Google hoặc GitHub.

## Chạy trên máy

Cần Node 22.13 trở lên.

```bash
npm install
npm run dev        # web http://localhost:5173 · api http://localhost:3003
```

Kiểm tra: `npm run lint` · `npm run typecheck` · `npm test` · `npm run build`. Chi tiết: [docs/guides/local-setup.md](docs/guides/local-setup.md).

## Cấu trúc

| Thư mục           | Nội dung                                             |
| ----------------- | ---------------------------------------------------- |
| `apps/web`        | React 19 + Vite + Tailwind CSS 4 (giao diện)         |
| `apps/api`        | Express 5 + zod (API, chạy sau nginx)                |
| `packages/shared` | Mã dùng chung: hằng số, schema, xử lý chữ tiếng Việt |
| `docs`            | Kiến trúc, quyết định, lộ trình, hướng dẫn thiết lập |

## Tài liệu

- [Kiến trúc](docs/ARCHITECTURE.md)
- [Lộ trình và cổng kiểm thử](docs/ROADMAP.md)
- [Nhật ký quyết định](docs/DECISIONS.md)
- Hướng dẫn: [OAuth Google/GitHub](docs/guides/oauth-google-github.md) · [Cloudinary](docs/guides/cloudinary.md) ·
  [DNS Cloudflare](docs/guides/dns-cloudflare.md)
