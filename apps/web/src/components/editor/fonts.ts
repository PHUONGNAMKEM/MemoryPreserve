import fontList from "./font.list.json";

export const FONT_GROUP_IDS = ["sans", "serif", "handwriting", "display", "mono"] as const;
export type FontGroupId = (typeof FONT_GROUP_IDS)[number];

/** Tên phông luôn nằm trong nháy: tên có số đứng riêng ("Source Sans 3", "Baloo 2") mà không có nháy là CSS sai */
export const FONTS = fontList.map(({ name, group, fallback }) => ({
    name,
    group: group as FontGroupId,
    value: `"${name}", ${fallback}`,
}));

export const FONT_GROUPS = FONT_GROUP_IDS.map(id => ({ id, fonts: FONTS.filter(font => font.group === id) }));

/** Tên phông đầu tiên trong giá trị font-family */
export const fontNameOf = (value: string | null | undefined) => (value ?? "").split(",")[0]?.replace(/["']/g, "").trim() ?? "";
