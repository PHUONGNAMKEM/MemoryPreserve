/** Hằng số dùng chung cho web và api. Đổi ở đây là đổi cả hai phía. */

export const APP_NAME = "Memory";

export const MEMORY_CATEGORIES = ["TECH", "LESSON", "SHARING", "TRAVEL", "MOMENT", "OTHER"] as const;
export type MemoryCategory = (typeof MEMORY_CATEGORIES)[number];
export const DEFAULT_CATEGORY: MemoryCategory = "OTHER";

export const LOCALES = ["vi", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "vi";

export const THEMES = ["night", "light"] as const;
export type Theme = (typeof THEMES)[number];
export const DEFAULT_THEME: Theme = "night";

/** Thumbnail trên tường ảnh cắt theo tỉ lệ 4:5 (rộng / cao) */
export const THUMBNAIL_ASPECT = 4 / 5;

export const LIMITS = {
    /** Tiêu đề không bắt buộc với kỷ niệm riêng tư */
    titleMax: 120,
    /** Tiêu đề bắt buộc khi ĐĂNG lên cộng đồng */
    publishTitleMin: 3,
    tagsMax: 10,
    defaultQuotaMB: 100,
    uploadMaxMB: 10,
    trashRetentionDays: 30,
    publishDailyLimit: 5,
    frameEffectsMax: 2,
    frameStickersMax: 2,
} as const;
