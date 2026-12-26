import type { Locale } from "@memory/shared";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Hôm nay theo giờ trên máy người dùng, dạng YYYY-MM-DD */
export function localToday(now = new Date()): string {
    const pad = (value: number) => String(value).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Ngày kỷ niệm không có giờ: định dạng theo UTC để không lệch một ngày ở múi giờ khác */
export function formatDate(date: string, locale: Locale): string {
    return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "vi-VN", {
        day: "numeric",
        month: locale === "en" ? "short" : "numeric",
        year: "numeric",
        timeZone: "UTC",
    }).format(new Date(`${date}T00:00:00Z`));
}

/** Số ngày còn lại trong thùng rác trước khi bị xoá hẳn */
export function daysLeft(deletedAt: string, retentionDays: number, now = Date.now()): number {
    return Math.max(0, Math.ceil((Date.parse(deletedAt) + retentionDays * DAY_MS - now) / DAY_MS));
}
