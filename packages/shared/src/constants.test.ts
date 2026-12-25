import { describe, expect, it } from "vitest";
import { DEFAULT_CATEGORY, DEFAULT_LOCALE, DEFAULT_THEME, LIMITS, LOCALES, MEMORY_CATEGORIES, THEMES, THUMBNAIL_ASPECT } from "./constants";

describe("constants", () => {
    it("giá trị mặc định nằm trong danh sách hợp lệ", () => {
        expect(MEMORY_CATEGORIES).toContain(DEFAULT_CATEGORY);
        expect(LOCALES).toContain(DEFAULT_LOCALE);
        expect(THEMES).toContain(DEFAULT_THEME);
    });

    it("mặc định: danh mục Khác, tiếng Việt, bầu trời đêm", () => {
        expect(DEFAULT_CATEGORY).toBe("OTHER");
        expect(DEFAULT_LOCALE).toBe("vi");
        expect(DEFAULT_THEME).toBe("night");
    });

    it("thumbnail tỉ lệ 4:5 và hạn mức theo quyết định D-013", () => {
        expect(THUMBNAIL_ASPECT).toBe(0.8);
        expect(LIMITS.defaultQuotaMB).toBe(100);
        expect(LIMITS.publishTitleMin).toBeLessThan(LIMITS.titleMax);
    });
});
