import type { FrameSticker } from "./config";
import type { CaptionFont, CaptionSource, FrameCorner, FrameEffect, FrameGlow, FrameMat, PhotoFilter } from "./options";

export const FRAME_GROUPS = ["minimal", "light", "material", "nostalgia", "tech", "season"] as const;
export type FrameGroup = (typeof FRAME_GROUPS)[number];

/** Phần của mẫu mà người dùng có thể đổi riêng */
export type FrameLook = {
    corner: FrameCorner;
    /** "preset" = lớp lót vẽ riêng cho mẫu này trong frames.css */
    mat: FrameMat | "preset";
    glow: FrameGlow;
    photoFilter: PhotoFilter;
    effects: FrameEffect[];
    stickers: FrameSticker[];
    caption: { source: CaptionSource; font: CaptionFont };
};

type PresetDef = { group: FrameGroup; animated?: true } & Partial<FrameLook>;

/** Phần mẫu không nói tới thì lấy ở đây */
export const FRAME_DEFAULTS: FrameLook = {
    corner: "rounded",
    mat: "none",
    glow: "none",
    photoFilter: "none",
    effects: [],
    stickers: [],
    caption: { source: "none", font: "sans" },
};

/**
 * Các mẫu có sẵn. Hình viền và lớp lót nằm ở `[data-border]`, `[data-mat]` trong frames.css (web).
 * Đã có người dùng thì KHÔNG đổi id và không xoá mẫu: id nằm trong DB.
 */
const presets = {
    // Tối giản
    thin: { group: "minimal" },
    gallery: { group: "minimal", corner: "square", mat: "preset" },
    ink: { group: "minimal", corner: "square", mat: "preset" },
    double: { group: "minimal", corner: "square", mat: "preset" },
    shadow: { group: "minimal", corner: "rounded" },
    stitch: { group: "minimal", corner: "rounded" },
    tilt: { group: "minimal" },
    // Ánh sáng: gradient và quầng sáng
    sunset: { group: "light", corner: "soft", glow: "strong" },
    neon: { group: "light", corner: "soft", glow: "strong" },
    lagoon: { group: "light", corner: "soft", glow: "soft" },
    spectrum: { group: "light", animated: true, glow: "soft" },
    comet: { group: "light", animated: true },
    corners: { group: "light", corner: "soft", glow: "soft" },
    beam: { group: "light", animated: true, corner: "square" },
    eclipse: { group: "light", corner: "soft", glow: "soft" },
    ember: { group: "light", mat: "preset" },
    // Chất liệu
    silver: { group: "material", animated: true },
    brass: { group: "material", animated: true, corner: "square", mat: "preset" },
    walnut: { group: "material", corner: "square", mat: "preset" },
    oak: { group: "material", corner: "square" },
    lacquer: { group: "material", corner: "square", mat: "preset" },
    marble: { group: "material", corner: "square", mat: "preset" },
    // Hoài niệm
    polaroid: { group: "nostalgia", corner: "square", mat: "polaroid", caption: { source: "title", font: "hand" } },
    film: { group: "nostalgia", corner: "square", mat: "preset" },
    airmail: { group: "nostalgia", corner: "square", mat: "preset", stickers: [{ id: "postmark", corner: "br" }] },
    stamp: { group: "nostalgia", corner: "square", mat: "preset" },
    scrap: {
        group: "nostalgia",
        corner: "square",
        mat: "preset",
        stickers: [
            { id: "tape", corner: "tl" },
            { id: "tape", corner: "br" },
        ],
        caption: { source: "title", font: "hand" },
    },
    print98: { group: "nostalgia", corner: "square", photoFilter: "vintage", caption: { source: "date", font: "mono" } },
    // Công nghệ
    circuit: { group: "tech", mat: "preset" },
    terminal: { group: "tech", animated: true, mat: "preset", caption: { source: "date", font: "mono" } },
    pixel: { group: "tech", corner: "square", mat: "preset" },
    blueprint: { group: "tech", corner: "square", mat: "preset", caption: { source: "date", font: "mono" } },
    keys: { group: "tech", animated: true },
    // Mùa lễ
    tet: { group: "season", animated: true, effects: ["petals"], stickers: [{ id: "mai", corner: "tr" }] },
    midautumn: { group: "season", animated: true, effects: ["fireflies"], stickers: [{ id: "lantern", corner: "tl" }] },
    christmas: { group: "season", animated: true, effects: ["snow"], stickers: [{ id: "holly", corner: "tr" }] },
    valentine: { group: "season", animated: true, corner: "soft", mat: "preset", effects: ["hearts"] },
    birthday: { group: "season", animated: true, effects: ["confetti"], stickers: [{ id: "balloon", corner: "br" }] },
} as const satisfies Record<string, PresetDef>;

export type FramePresetId = keyof typeof presets;

export const FRAME_PRESETS: Readonly<Record<FramePresetId, PresetDef>> = presets;
export const FRAME_PRESET_IDS = Object.keys(presets) as [FramePresetId, ...FramePresetId[]];
export const DEFAULT_FRAME_PRESET: FramePresetId = "thin";
