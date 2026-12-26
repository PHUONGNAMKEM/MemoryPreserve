import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "../i18n";
import { ApiError, apiFetch } from "./api";
import { errorText } from "./error.text";

const text = (error: unknown) => errorText(error, i18n.t);

beforeEach(async () => {
    await i18n.changeLanguage("vi");
});
afterEach(() => vi.unstubAllGlobals());

describe("câu báo lỗi", () => {
    it("mất mạng, server lỗi, kho ảnh lỗi, hết phiên: mỗi thứ một câu riêng", () => {
        const texts = [
            new ApiError(0, "NETWORK", ""),
            new ApiError(500, "INTERNAL", ""),
            new ApiError(502, "STORAGE_UNAVAILABLE", ""),
            new ApiError(401, "UNAUTHORIZED", ""),
            new ApiError(400, "BAD_INPUT", ""),
        ].map(text);
        expect(new Set(texts).size).toBe(texts.length);
        expect(texts).not.toContain(i18n.t("common.genericError"));
        expect(texts[2]).toContain("kho ảnh");
    });

    it("server không trả JSON (proxy báo 502) vẫn nói là do máy chủ", () => {
        expect(text(new ApiError(502, "UNKNOWN", "Bad Gateway"))).toBe(text(new ApiError(500, "INTERNAL", "")));
    });

    it("lỗi không rõ dùng câu chung", () => {
        expect(text(new Error("boom"))).toBe(i18n.t("common.genericError"));
        expect(text(new ApiError(404, "NOT_FOUND", ""))).toBe(i18n.t("common.genericError"));
    });
});

describe("apiFetch", () => {
    it("không gửi được request → ApiError NETWORK", async () => {
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
        await expect(apiFetch("/api/me")).rejects.toMatchObject({ status: 0, code: "NETWORK" });
    });
});
