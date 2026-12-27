/** Kiểm và làm sạch chữ người dùng nhập, dùng ở cả form trên web lẫn schema của API. */

/** Ngày dạng YYYY-MM-DD và có thật trên lịch (2025-02-29 bị từ chối) */
export function isCalendarDate(value: string): boolean {
    if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** Bỏ dấu # đầu và khoảng trắng thừa */
export const cleanTag = (value: string) =>
    value
        .replace(/^[\s#]+/, "")
        .replace(/\s+/g, " ")
        .trim();
