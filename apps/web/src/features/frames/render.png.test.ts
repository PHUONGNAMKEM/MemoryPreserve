import { describe, expect, it } from "vitest";
import { fileSlug } from "../../lib/download";
import { samePicture } from "./render.png";

const photo = [20, 200, 90, 240, 10, 130, 60, 180];

describe("samePicture", () => {
    it("cùng ảnh, dù bộ lọc làm sáng hoặc nhạt đi, dù có hạt che vài chỗ", () => {
        expect(samePicture(photo, photo)).toBe(true);
        expect(
            samePicture(
                photo,
                photo.map(value => value * 0.6 + 60),
            ),
        ).toBe(true);
        expect(samePicture(photo, [20, 200, 90, 240, 10, 130, 255, 180])).toBe(true);
    });

    it("thiếu ảnh: vùng ảnh trống một màu, hoặc chỉ có vài hạt trên nền trống", () => {
        expect(samePicture(photo, Array<number>(8).fill(11))).toBe(false);
        expect(samePicture(photo, [11, 11, 11, 11, 230, 11, 11, 11])).toBe(false);
    });

    it("ảnh gốc một màu thì không so được, coi như đúng", () => {
        expect(samePicture(Array<number>(8).fill(90), Array<number>(8).fill(11))).toBe(true);
    });
});

describe("fileSlug", () => {
    it.each([
        ["Đà Lạt, mùa mưa!", "da-lat-mua-mua"],
        ["  ../../etc/passwd ", "etc-passwd"],
        ["🎉🎉", "memory"],
        ["", "memory"],
        [`${"a".repeat(59)} b`, "a".repeat(59)],
    ])("%s", (text, slug) => {
        expect(fileSlug(text, "memory")).toBe(slug);
    });
});
