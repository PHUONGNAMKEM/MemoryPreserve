import { describe, expect, it } from "vitest";
import en from "./locales/en/common.json";
import vi from "./locales/vi/common.json";

/** Trải phẳng object dịch thành cặp [khoá "a.b.c", giá trị] */
function flatten(value: unknown, prefix = ""): [string, unknown][] {
    if (typeof value !== "object" || value === null) return [[prefix, value]];
    return Object.entries(value).flatMap(([key, child]) => flatten(child, prefix ? `${prefix}.${key}` : key));
}

describe("bản dịch", () => {
    it("vi và en có cùng bộ khoá", () => {
        const viKeys = flatten(vi).map(([key]) => key);
        const enKeys = flatten(en).map(([key]) => key);
        expect(enKeys.sort()).toEqual(viKeys.sort());
    });

    it("không có chuỗi rỗng", () => {
        for (const [key, value] of [...flatten(vi), ...flatten(en)]) {
            expect(typeof value === "string" && value.trim().length > 0, key).toBe(true);
        }
    });

    it("biến nội suy giống nhau ở hai ngôn ngữ", () => {
        const variables = (text: unknown) => (typeof text === "string" ? (text.match(/{{\s*\w+\s*}}/g) ?? []).sort() : []);
        const enMap = new Map(flatten(en));
        for (const [key, value] of flatten(vi)) {
            expect(variables(enMap.get(key)), key).toEqual(variables(value));
        }
    });
});
