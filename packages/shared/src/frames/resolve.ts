import type { FrameBorder, FrameConfig } from "./config";
import { DEFAULT_FRAME_PRESET, FRAME_DEFAULTS, FRAME_PRESETS, type FrameLook, type FramePresetId } from "./presets";

/** Khung đã đủ mọi phần, sẵn sàng để vẽ */
export type ResolvedFrame = FrameLook & {
    preset: FramePresetId;
    /** "preset" = viền của chính mẫu */
    border: FrameBorder | { kind: "preset" };
};

export const DEFAULT_FRAME: FrameConfig = { v: 1, preset: DEFAULT_FRAME_PRESET };

/** Mẫu + phần người dùng chỉnh. Kỷ niệm chưa có khung (null) dùng khung mặc định. */
export function resolveFrame(config: FrameConfig | null | undefined): ResolvedFrame {
    const { preset, border, corner, mat, glow, photoFilter, effects, stickers, caption } = config ?? DEFAULT_FRAME;
    const look: FrameLook = { ...FRAME_DEFAULTS, ...FRAME_PRESETS[preset] };
    return {
        preset,
        border: border ?? { kind: "preset" },
        corner: corner ?? look.corner,
        mat: mat ?? look.mat,
        glow: glow ?? look.glow,
        photoFilter: photoFilter ?? look.photoFilter,
        effects: effects ?? look.effects,
        stickers: stickers ?? look.stickers,
        caption: caption ?? look.caption,
    };
}

/** Hoa văn mà khung đang dùng, null nếu không dùng */
export const frameTextureId = (frame: FrameConfig | null | undefined) => (frame?.border?.kind === "texture" ? frame.border.mediaId : null);
