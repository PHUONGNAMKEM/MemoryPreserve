import { describe, expect, it } from "vitest";
import en from "./locales/en/common.json";
import enLegal from "./locales/en/legal.json";
import vi from "./locales/vi/common.json";
import viLegal from "./locales/vi/legal.json";

/** Trải phẳng object dịch thành cặp [khoá "a.b.c", giá trị] */
function flatten(value: unknown, prefix = ""): [string, unknown][] {
    if (typeof value !== "object" || value === null) return [[prefix, value]];
    return Object.entries(value).flatMap(([key, child]) => flatten(child, prefix ? `${prefix}.${key}` : key));
}

/** Tiếng Anh có số ít, số nhiều; tiếng Việt chỉ một dạng: "count_one" và "count_other" ứng với "count" */
const baseKey = (key: string) => key.replace(/_(one|other)$/, "");

describe("bản dịch", () => {
    it("vi và en có cùng bộ khoá", () => {
        const viKeys = flatten(vi).map(([key]) => key);
        const enKeys = [...new Set(flatten(en).map(([key]) => baseKey(key)))];
        expect(enKeys.sort()).toEqual(viKeys.sort());
    });

    it("có số ít thì phải có số nhiều", () => {
        const keys = new Set(flatten(en).map(([key]) => key));
        for (const key of keys) {
            if (baseKey(key) !== key) expect(keys.has(`${baseKey(key)}_one`) && keys.has(`${baseKey(key)}_other`), key).toBe(true);
        }
    });

    it("không có chuỗi rỗng", () => {
        for (const [key, value] of [...flatten(vi), ...flatten(en)]) {
            expect(typeof value === "string" && value.trim().length > 0, key).toBe(true);
        }
    });

    it("biến nội suy giống nhau ở hai ngôn ngữ", () => {
        const variables = (text: unknown) => (typeof text === "string" ? (text.match(/{{\s*\w+\s*}}/g) ?? []).sort() : []);
        const viMap = new Map(flatten(vi));
        for (const [key, value] of flatten(en)) {
            expect(variables(value), key).toEqual(variables(viMap.get(baseKey(key))));
        }
    });
});

describe("văn bản pháp lý", () => {
    it("hai ngôn ngữ cùng bố cục, cùng con số, không có đoạn rỗng", () => {
        const variables = (text: string) => (text.match(/{{\w+}}/g) ?? []).sort();
        const [viItems, enItems] = [flatten(viLegal), flatten(enLegal)];
        expect(enItems.map(([key]) => key)).toEqual(viItems.map(([key]) => key));
        enItems.forEach(([key, value], index) => {
            const other = viItems[index]![1];
            expect(typeof value === "string" && value && typeof other === "string" && other, key).toBeTruthy();
            expect(variables(value as string), key).toEqual(variables(other as string));
        });
    });
});
