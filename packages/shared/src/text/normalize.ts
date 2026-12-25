/**
 * Chuẩn hoá chữ tiếng Việt cho tìm kiếm: "Đà Lạt" → "da lat".
 * Bộ lọc kiểm duyệt (Phase 5) có cách chuẩn hoá riêng và giữ cả bản có dấu,
 * để "đụ" không khớp nhầm với "du lịch". Đừng dùng hàm này cho kiểm duyệt.
 */

// Dấu thanh và dấu mũ/móc/trăng sau khi tách bằng NFD
const COMBINING_MARKS = /[̀-ͯ]/g;
const WHITESPACE = /\s+/g;

/** Bỏ dấu tiếng Việt, giữ nguyên hoa/thường: "Đường Phố" → "Duong Pho". */
export function stripVietnameseMarks(input: string): string {
    return input.normalize("NFD").replace(COMBINING_MARKS, "").replace(/đ/g, "d").replace(/Đ/g, "D").normalize("NFC");
}

/** Chuỗi để lưu và so khớp khi tìm kiếm: chữ thường, bỏ dấu, gộp khoảng trắng. */
export function toSearchText(input: string): string {
    return stripVietnameseMarks(input.toLowerCase()).replace(WHITESPACE, " ").trim();
}

/** `text` có chứa `query` không, bỏ qua dấu và hoa/thường. Chuỗi tìm rỗng khớp mọi thứ. */
export function matchesSearch(text: string, query: string): boolean {
    const needle = toSearchText(query);
    return needle === "" || toSearchText(text).includes(needle);
}
