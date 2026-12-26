import { z } from "zod";
import { LIMITS } from "../constants";
import { FRAME_PRESET_IDS } from "./presets";

/**
 * Khung của một kỷ niệm. Chỉ lưu mẫu và những phần người dùng đã chỉnh, nên sửa đẹp hơn một mẫu
 * thì mọi kỷ niệm đang dùng mẫu đó được theo. Cố ý không có trường độ dày viền (D-006).
 */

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

/** Màu đi thẳng vào style nên chỉ nhận đúng dạng #rrggbb */
const color = z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .toLowerCase();
const mediaId = z.string().regex(/^[a-z0-9]{20,40}$/);

const unique = <T>(list: T[]) => new Set(list).size === list.length;

export const frameBorderSchema = z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("solid"), color }),
    /** color2: đường chỉ ở giữa (double) hoặc nét đứt (dashed) */
    z.strictObject({ kind: z.enum(["double", "dashed"]), color, color2: color }),
    z.strictObject({
        kind: z.literal("gradient"),
        colors: z.array(color).min(2).max(4),
        angle: z.number().int().min(0).max(359),
        /** Các màu chạy vòng quanh viền */
        spin: z.boolean(),
    }),
    z.strictObject({ kind: z.literal("texture"), mediaId }),
]);
export type FrameBorder = z.infer<typeof frameBorderSchema>;

const stickerSchema = z.strictObject({ id: z.enum(FRAME_STICKERS), corner: z.enum(STICKER_CORNERS) });
export type FrameSticker = z.infer<typeof stickerSchema>;

export const frameConfigSchema = z.strictObject({
    v: z.literal(1),
    preset: z.enum(FRAME_PRESET_IDS),
    border: frameBorderSchema.optional(),
    corner: z.enum(FRAME_CORNERS).optional(),
    mat: z.enum(FRAME_MATS).optional(),
    glow: z.enum(FRAME_GLOWS).optional(),
    photoFilter: z.enum(PHOTO_FILTERS).optional(),
    effects: z.array(z.enum(FRAME_EFFECTS)).max(LIMITS.frameEffectsMax).refine(unique, "Duplicate effect").optional(),
    stickers: z
        .array(stickerSchema)
        .max(LIMITS.frameStickersMax)
        .refine(list => unique(list.map(({ corner }) => corner)), "Two stickers in one corner")
        .optional(),
    caption: z.strictObject({ source: z.enum(CAPTION_SOURCES), font: z.enum(CAPTION_FONTS) }).optional(),
});
export type FrameConfig = z.infer<typeof frameConfigSchema>;

/** Hoa văn mà khung đang dùng, null nếu không dùng */
export const frameTextureId = (frame: FrameConfig | null | undefined) => (frame?.border?.kind === "texture" ? frame.border.mediaId : null);
