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

/**
 * Con số đã hứa công khai trong trang Quyền riêng tư và Điều khoản (đơn vị: ngày).
 * Đổi ở đây thì phải đổi cả cấu hình thật: sao lưu và xoay vòng log trên VPS (Phase 6).
 */
export const POLICY = {
    sessionDays: 30,
    logDays: 30,
    backupDays: 14,
    shutdownDays: 30,
} as const;

export const LIMITS = {
    /** Tiêu đề không bắt buộc với kỷ niệm riêng tư */
    titleMax: 120,
    /** Tiêu đề bắt buộc khi ĐĂNG lên cộng đồng */
    publishTitleMin: 3,
    tagsMax: 10,
    /** Độ dài một tag */
    tagMax: 30,
    /** Độ dài HTML của nội dung (ảnh nằm riêng, không tính) */
    contentMax: 200_000,
    /** Hạn mức khi admin chưa đặt mức khác */
    defaultQuotaMB: 100,
    quotaMinMB: 10,
    quotaMaxMB: 10_000,
    uploadMaxMB: 10,
    trashRetentionDays: 30,
    /** Ảnh không thuộc kỷ niệm nào bị xoá sau chừng này giờ */
    orphanMediaHours: 24,
    /** Số ảnh mỗi người được tải lên trong một cửa sổ thời gian */
    uploadBurst: 30,
    uploadWindowMinutes: 10,
    publishDailyLimit: 5,
    frameEffectsMax: 2,
    frameStickersMax: 2,
    /** Số mẫu khung tự lưu và số hoa văn tự tải của mỗi người */
    frameTemplatesMax: 20,
    frameTexturesMax: 10,
    frameTemplateNameMax: 40,
    /** Số kỷ niệm đổi khung được trong một lần */
    bulkFrameMax: 100,
    albumsMax: 100,
    albumTitleMax: 80,
    albumDescriptionMax: 500,
    /** Số kỷ niệm trong một album, và số kỷ niệm thêm/bớt trong một lần */
    albumItemsMax: 300,
    albumBatchMax: 100,
    donateMessageMax: 500,
    announcementMax: 300,
} as const;
