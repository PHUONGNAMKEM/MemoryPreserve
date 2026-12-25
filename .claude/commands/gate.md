---
description: Chạy Cổng kiểm thử của một phase và ghi báo cáo PASS/FAIL
argument-hint: <số phase, ví dụ 0>
---

Cổng kiểm thử của Phase $ARGUMENTS

1. Mở docs/ROADMAP.md, tìm mục "Cổng $ARGUMENTS". Liệt kê mọi tiêu chí kèm mã (G$ARGUMENTS-xx).
2. Chạy toàn bộ mục [auto] đúng lệnh ghi trong tiêu chí. Tối thiểu: `npm run format:check`, `npm run lint`,
   `npm run typecheck`, `npm test`, `npm run build`. Dán kết quả thật, không đoán.
3. Mục [tay]: liệt kê từng bước để tôi tự kiểm, chờ tôi báo kết quả. Không tự đánh PASS thay tôi.
4. Ghi docs/test-reports/phase-$ARGUMENTS.md (thư mục này gitignore, KHÔNG commit) gồm:
   ngày giờ, commit (`git rev-parse --short HEAD`), phiên bản Node, và bảng
   `| Mã | Tiêu chí | Cách kiểm | Kết quả | Ghi chú |` với Kết quả là PASS / FAIL / CHỜ KIỂM TAY.
5. Có mục FAIL thì không sang phase sau. Đề xuất cách sửa theo /fix-bug.
6. Báo tóm tắt: số PASS, FAIL, chờ kiểm tay.
