import { describe, expect, it } from "vitest";
import { matchesSearch, stripVietnameseMarks, toSearchText } from "./normalize";

describe("stripVietnameseMarks", () => {
    it("bỏ dấu và giữ hoa/thường", () => {
        expect(stripVietnameseMarks("Đường Phố Hà Nội")).toBe("Duong Pho Ha Noi");
    });

    it("xử lý đủ nguyên âm có mũ, móc, trăng và 5 thanh", () => {
        expect(stripVietnameseMarks("ăâêôơư ẤẦẨẪẬ ỨỪỬỮỰ đĐ")).toBe("aaeoou AAAAA UUUUU dD");
    });
});

describe("toSearchText", () => {
    it.each([
        ["Đà Lạt", "da lat"],
        ["  Chuyến   ĐI\tbiển \n", "chuyen di bien"],
        ["ƯỚC MƠ", "uoc mo"],
        ["React 19 & Vite!", "react 19 & vite!"],
        ["Kỷ niệm", "ky niem"],
        ["", ""],
    ])("%j → %j", (input, expected) => {
        expect(toSearchText(input)).toBe(expected);
    });

    it("cho cùng kết quả với chữ dựng sẵn (NFC) và chữ tổ hợp (NFD)", () => {
        const text = "Tiếng Việt";
        expect(toSearchText(text.normalize("NFD"))).toBe(toSearchText(text.normalize("NFC")));
        expect(toSearchText(text.normalize("NFD"))).toBe("tieng viet");
    });
});

describe("matchesSearch", () => {
    it("tìm không dấu ra kết quả có dấu", () => {
        expect(matchesSearch("Kỷ niệm ở Đà Lạt mộng mơ", "da lat")).toBe(true);
        expect(matchesSearch("Kỷ niệm ở Đà Lạt", "ĐÀ LẠT")).toBe(true);
    });

    it("không khớp khi không chứa", () => {
        expect(matchesSearch("Hội An", "da lat")).toBe(false);
    });

    it("chuỗi tìm rỗng khớp mọi thứ", () => {
        expect(matchesSearch("bất kỳ", "   ")).toBe(true);
    });
});
