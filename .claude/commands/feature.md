---
description: Làm tính năng mới theo quy trình explore → plan → implement → verify
argument-hint: <mô tả tính năng>
---

Tính năng: $ARGUMENTS

1. **Explore:** đọc code liên quan, docs/ARCHITECTURE.md, docs/DECISIONS.md, docs/ROADMAP.md (phase hiện tại). Chưa sửa gì.
2. **Hỏi:** nếu yêu cầu mơ hồ, hỏi tối đa 3 câu quan trọng nhất.
3. **Plan:** viết kế hoạch gồm file sẽ đổi, cách làm, tiêu chí chấp nhận (mỗi tiêu chí ứng với 1 test), rủi ro.
   Nếu lớn (> ~5 file hoặc nhiều bước) thì lưu vào docs/specs/<tên>.md theo docs/specs/\_template.md.
   DỪNG và chờ tôi duyệt.
4. **Implement:** làm trên nhánh `feat/p<N>-<tên>`, từng bước nhỏ. Viết test cho tiêu chí chấp nhận trước hoặc song song.
   Route mới đụng tài nguyên của người dùng phải có test IDOR (user B nhận 404 với tài nguyên của A).
   Chữ hiển thị thêm vào cả `vi` và `en`.
5. **Verify:** chạy `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
   Thay đổi UI thì chạy app kiểm tra (`npm run dev` trong PowerShell). Dán kết quả thật.
6. **Review:** dùng agent `reviewer` soát diff, sửa các mục "Phải sửa".
7. **Docs:** cập nhật ARCHITECTURE/DECISIONS/ROADMAP nếu có thay đổi cấu trúc hoặc quyết định.
8. **Commit:** đề xuất commit message rõ ràng (`feat: ...`). Hỏi trước khi commit và push.
