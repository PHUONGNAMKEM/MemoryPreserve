import { describe, expect, it } from "vitest";
import { safeRedirectPath } from "../src/lib/redirect";
import { cleanDisplayName } from "../src/modules/auth/auth.service";
import { assertTestDatabaseUrl } from "./db.guard";

describe("safeRedirectPath", () => {
    it.each([
        ["/settings", "/settings"],
        ["/m/abc?x=1#top", "/m/abc?x=1#top"],
        ["/../settings", "/settings"],
    ])("giữ đường dẫn nội bộ %s", (input, expected) => {
        expect(safeRedirectPath(input)).toBe(expected);
    });

    it.each([undefined, "", "settings", "https://evil.example", "//evil.example", "/\\evil.example", "/a\\b", "/a\nb", "javascript:x", 42])(
        "từ chối %s → /",
        input => {
            expect(safeRedirectPath(input)).toBe("/");
        },
    );
});

describe("cleanDisplayName", () => {
    it("bỏ ký tự điều khiển, gộp khoảng trắng, cắt 50 ký tự, rỗng thì dùng tên dự phòng", () => {
        expect(cleanDisplayName("  Nguyễn\n\tVăn   A ", "x")).toBe("Nguyễn Văn A");
        expect([...cleanDisplayName("ạ".repeat(60), "x")]).toHaveLength(50);
        expect(cleanDisplayName("\n", "Memory user")).toBe("Memory user");
    });
});

describe("chặn chạy test vào DB thật", () => {
    it("chỉ nhận DB MySQL có chữ test trong tên", () => {
        expect(() => assertTestDatabaseUrl(undefined)).toThrow(/TEST_DATABASE_URL is not set/);
        expect(() => assertTestDatabaseUrl("mysql://u:p@127.0.0.1:3306/memory")).toThrow(/must contain "test"/);
        expect(() => assertTestDatabaseUrl("postgres://u:p@h/memory_test")).toThrow(/mysql/);
        expect(assertTestDatabaseUrl("mysql://u:p@127.0.0.1:3306/memory_test")).toContain("memory_test");
    });

    it("thông báo lỗi không lộ mật khẩu", () => {
        expect(() => assertTestDatabaseUrl("mysql://root:Sup3rSecret@127.0.0.1:3306/memory")).toThrow(
            expect.objectContaining({ message: expect.not.stringContaining("Sup3rSecret") }),
        );
    });
});
