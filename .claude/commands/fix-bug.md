---
description: Sửa lỗi theo quy trình có test chống tái phát
argument-hint: <mô tả lỗi>
---

Lỗi: $ARGUMENTS

1. **Tra cứu:** tìm trong docs/LESSONS.md (triệu chứng, tên file, từ khoá). Đã gặp rồi thì đọc kỹ
   và cho tôi biết vì sao nó tái phát.
2. **Tái hiện:** viết một test (hoặc bước tái hiện cụ thể) cho thấy lỗi. Chạy để xác nhận nó FAIL.
3. **Nguyên nhân gốc:** giải thích vì sao lỗi xảy ra. Không sửa triệu chứng.
   Tìm xem chỗ khác trong code có cùng pattern lỗi không.
4. **Sửa:** thay đổi nhỏ nhất đúng chỗ. Không refactor lan man.
5. **Xác nhận:** test tái hiện giờ PASS; toàn bộ test, typecheck, lint vẫn pass.
6. **Ghi nhớ:** thêm mục vào docs/LESSONS.md (triệu chứng, nguyên nhân gốc, test chống tái phát).
   Nếu rút ra được quy tắc chung thì đề xuất một dòng cho mục "Bẫy đã biết" trong CLAUDE.md.
7. Đề xuất commit message dạng `fix: ...`, nhắc mã L-xxx. Hỏi trước khi commit.
