/** Nền của tờ ảnh tải về: trời đêm, giấy, trong suốt */
export const EXPORT_BACKGROUNDS = ["night", "paper", "none"] as const;
export type ExportBackground = (typeof EXPORT_BACKGROUNDS)[number];
