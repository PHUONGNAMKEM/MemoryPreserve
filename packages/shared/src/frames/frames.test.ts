import { describe, expect, it } from "vitest";
import { frameConfigSchema, frameTextureId, type FrameConfig } from "./config";
import { FRAME_GROUPS, FRAME_PRESET_IDS, FRAME_PRESETS } from "./presets";
import { DEFAULT_FRAME, resolveFrame } from "./resolve";

const base = { v: 1, preset: "walnut" };
const ok = (part: object) => frameConfigSchema.safeParse({ ...base, ...part }).success;

describe("frameConfigSchema", () => {
    it("nhận mẫu không kèm gì và mẫu chỉnh đủ mọi phần", () => {
        expect(ok({})).toBe(true);
        const full = {
            v: 1,
            preset: "tet",
            border: { kind: "gradient", colors: ["#FF0000", "#00ff00", "#0000ff"], angle: 90, spin: true },
            corner: "soft",
            mat: "cream",
            glow: "soft",
            photoFilter: "mono",
            effects: ["snow", "stars"],
            stickers: [
                { id: "tape", corner: "tl" },
                { id: "tape", corner: "br" },
            ],
            caption: { source: "title", font: "hand" },
        };
        expect(frameConfigSchema.parse(full)).toEqual({ ...full, border: { ...full.border, colors: ["#ff0000", "#00ff00", "#0000ff"] } });
    });

    it.each([
        ["mẫu lạ", { preset: "khong-co" }],
        ["phiên bản lạ", { v: 2 }],
        ["độ dày viền", { borderWidth: 20 }],
        ["độ dày nằm trong border", { border: { kind: "solid", color: "#112233", width: 20 } }],
        ["màu là chữ CSS", { border: { kind: "solid", color: "red" } }],
        ["màu kèm url()", { border: { kind: "solid", color: "#112233;background:url(//evil.example)" } }],
        ["gradient một màu", { border: { kind: "gradient", colors: ["#112233"], angle: 0, spin: false } }],
        ["gradient năm màu", { border: { kind: "gradient", colors: Array(5).fill("#112233"), angle: 0, spin: false } }],
        ["góc 360", { border: { kind: "gradient", colors: ["#112233", "#445566"], angle: 360, spin: false } }],
        ["hoa văn là đường dẫn", { border: { kind: "texture", mediaId: "../../etc/passwd" } }],
        ["ba hiệu ứng", { effects: ["snow", "stars", "hearts"] }],
        ["hiệu ứng trùng", { effects: ["snow", "snow"] }],
        ["ba sticker", { stickers: ["tl", "tr", "bl"].map(corner => ({ id: "tape", corner })) }],
        [
            "hai sticker một góc",
            {
                stickers: [
                    { id: "tape", corner: "tl" },
                    { id: "mai", corner: "tl" },
                ],
            },
        ],
    ])("từ chối %s", (_name, part) => {
        expect(ok(part)).toBe(false);
    });
});

describe("bộ mẫu", () => {
    it("ít nhất 24 mẫu, nhóm nào cũng có mẫu, mẫu nào cũng hợp lệ", () => {
        expect(FRAME_PRESET_IDS.length).toBeGreaterThanOrEqual(24);
        expect(new Set(FRAME_PRESET_IDS.map(id => FRAME_PRESETS[id].group))).toEqual(new Set(FRAME_GROUPS));
        for (const preset of FRAME_PRESET_IDS) {
            const { effects, stickers } = resolveFrame({ v: 1, preset });
            expect(frameConfigSchema.safeParse({ v: 1, preset, effects, stickers }).success, preset).toBe(true);
        }
    });
});

describe("resolveFrame", () => {
    it("chưa có khung thì là Nét mảnh", () => {
        expect(resolveFrame(null)).toEqual(resolveFrame(DEFAULT_FRAME));
        expect(resolveFrame(undefined)).toMatchObject({ preset: "thin", border: { kind: "preset" }, mat: "none", effects: [] });
    });

    it("phần đã chỉnh đè lên mẫu, phần còn lại theo mẫu; cùng đầu vào cùng kết quả", () => {
        const config: FrameConfig = { v: 1, preset: "tet", effects: [], border: { kind: "solid", color: "#112233" } };
        const frame = resolveFrame(config);
        expect(frame.effects).toEqual([]);
        expect(frame.border).toEqual({ kind: "solid", color: "#112233" });
        expect(frame.stickers).toEqual([{ id: "mai", corner: "tr" }]);
        expect(resolveFrame(JSON.parse(JSON.stringify(config)) as FrameConfig)).toEqual(frame);
    });

    it("frameTextureId chỉ trả id khi viền là hoa văn", () => {
        const mediaId = "c".repeat(25);
        expect(frameTextureId({ v: 1, preset: "thin", border: { kind: "texture", mediaId } })).toBe(mediaId);
        expect(frameTextureId(DEFAULT_FRAME)).toBeNull();
        expect(frameTextureId(null)).toBeNull();
    });
});
