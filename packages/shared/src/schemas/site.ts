import { z } from "zod";
import { LIMITS } from "../constants";
import type { MediaInfo } from "./media";

const oneLine = (max: number) =>
    z
        .string()
        .trim()
        .max(max)
        .regex(/^[^\p{Cc}\p{Cs}]*$/u);

/** Được xuống dòng, không có ký tự điều khiển khác */
const paragraph = (max: number) =>
    z
        .string()
        .trim()
        .max(max)
        .regex(/^(?:[^\p{Cc}\p{Cs}]|[\r\n])*$/u);

/** Kênh liên hệ thành link bấm được: email, hoặc địa chỉ https (Facebook, Zalo...). Không hợp lệ thì null. */
export function contactHref(contact: string): string | null {
    if (z.email().safeParse(contact).success) return `mailto:${contact}`;
    return z.url({ protocol: /^https$/, hostname: z.regexes.domain }).safeParse(contact).success ? contact : null;
}

/** Phần trang mà admin tự sửa được. Bỏ trống = không hiện. Giá trị thật chỉ nằm trong database (repo public). */
export const siteSettingsSchema = z.strictObject({
    donate: z.strictObject({
        bank: oneLine(80),
        accountNo: z
            .string()
            .trim()
            .max(34)
            .regex(/^[0-9A-Za-z .-]*$/),
        holder: oneLine(80),
        message: z.strictObject({ vi: paragraph(LIMITS.donateMessageMax), en: paragraph(LIMITS.donateMessageMax) }),
    }),
    contact: oneLine(200).refine(value => value === "" || contactHref(value) !== null, "Must be an email or an https link"),
    /** Hạn mức của người dùng chưa được đặt riêng */
    defaultQuotaMB: z.int().min(LIMITS.quotaMinMB).max(LIMITS.quotaMaxMB),
    announcement: z
        .strictObject({ enabled: z.boolean(), vi: paragraph(LIMITS.announcementMax), en: paragraph(LIMITS.announcementMax) })
        .refine(({ enabled, vi }) => !enabled || vi !== "", "Vietnamese text is required"),
});
export type SiteSettings = z.output<typeof siteSettingsSchema>;

/** PATCH /api/admin/settings: gửi phần nào sửa phần đó, mỗi phần gửi trọn vẹn */
export const updateSiteSettingsSchema = siteSettingsSchema.partial();
export type UpdateSiteSettingsInput = z.input<typeof updateSiteSettingsSchema>;

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
    donate: { bank: "", accountNo: "", holder: "", message: { vi: "", en: "" } },
    contact: "",
    defaultQuotaMB: LIMITS.defaultQuotaMB,
    announcement: { enabled: false, vi: "", en: "" },
};

/** GET /api/admin/settings */
export type AdminSettings = SiteSettings & { donateQr: MediaInfo | null };

/** GET /api/site: phần ai cũng xem được */
export type SiteInfo = {
    /** null = chưa đặt mã QR lẫn số tài khoản */
    donate: (SiteSettings["donate"] & { qr: MediaInfo | null }) | null;
    /** Link bấm được (mailto: hoặc https:) */
    contact: string | null;
    announcement: { vi: string; en: string } | null;
};
