/** Các lựa chọn của khung. Để riêng với `config.ts` (có zod) vì trình chỉnh khung trên web chỉ cần danh sách này. */

export const FRAME_BORDERS = ["solid", "double", "dashed", "gradient", "texture"] as const;
export type FrameBorderKind = (typeof FRAME_BORDERS)[number];

export const FRAME_CORNERS = ["square", "rounded", "soft"] as const;
export type FrameCorner = (typeof FRAME_CORNERS)[number];

/** Lớp lót người dùng chọn được. Nhiều mẫu có lớp lót riêng, không nằm ở đây. */
export const FRAME_MATS = ["none", "white", "cream", "black", "polaroid"] as const;
export type FrameMat = (typeof FRAME_MATS)[number];

export const FRAME_GLOWS = ["none", "soft", "strong"] as const;
export type FrameGlow = (typeof FRAME_GLOWS)[number];

export const PHOTO_FILTERS = ["none", "vintage", "sepia", "mono", "warm", "cool", "fade"] as const;
export type PhotoFilter = (typeof PHOTO_FILTERS)[number];

export const FRAME_EFFECTS = ["snow", "petals", "leaves", "hearts", "confetti", "fireflies", "stars", "bubbles"] as const;
export type FrameEffect = (typeof FRAME_EFFECTS)[number];

export const FRAME_STICKERS = ["mai", "lantern", "holly", "balloon", "heart", "plane", "camera", "clover", "tape", "postmark"] as const;
export type FrameStickerId = (typeof FRAME_STICKERS)[number];

export const STICKER_CORNERS = ["tl", "tr", "bl", "br"] as const;
export type StickerCorner = (typeof STICKER_CORNERS)[number];

export const CAPTION_SOURCES = ["none", "title", "date"] as const;
export type CaptionSource = (typeof CAPTION_SOURCES)[number];
export const CAPTION_FONTS = ["hand", "serif", "sans", "mono"] as const;
export type CaptionFont = (typeof CAPTION_FONTS)[number];
