import { describe, expect, it } from "vitest";
import { loadEnv } from "../src/config/env";

describe("loadEnv", () => {
    it("development: dùng giá trị mặc định (127.0.0.1:3003, web ở localhost:5173)", () => {
        const env = loadEnv({ NODE_ENV: "development" });
        expect(env).toEqual({
            nodeEnv: "development",
            isProduction: false,
            host: "127.0.0.1",
            port: 3003,
            appOrigin: "http://localhost:5173",
            logLevel: "info",
        });
    });

    it("thiếu NODE_ENV thì coi là production và bắt buộc APP_URL", () => {
        expect(() => loadEnv({})).toThrow(/APP_URL is required/);
    });

    it("production bắt buộc APP_URL dùng https", () => {
        expect(() => loadEnv({ NODE_ENV: "production", APP_URL: "http://memory.ifanit.io.vn" })).toThrow(/https/);
    });

    it("production hợp lệ: origin bỏ đường dẫn và dấu / cuối", () => {
        const env = loadEnv({ NODE_ENV: "production", APP_URL: "https://memory.ifanit.io.vn/some/path/" });
        expect(env.isProduction).toBe(true);
        expect(env.appOrigin).toBe("https://memory.ifanit.io.vn");
    });

    it("biến rỗng coi như chưa đặt", () => {
        const env = loadEnv({ NODE_ENV: "development", PORT: "", HOST: "  ", APP_URL: "" });
        expect(env.port).toBe(3003);
        expect(env.host).toBe("127.0.0.1");
        expect(env.appOrigin).toBe("http://localhost:5173");
    });

    it.each(["abc", "0", "70000", "3.5"])("PORT=%s không hợp lệ", port => {
        expect(() => loadEnv({ NODE_ENV: "development", PORT: port })).toThrow(/Invalid environment/);
    });

    it("từ chối NODE_ENV và LOG_LEVEL lạ", () => {
        expect(() => loadEnv({ NODE_ENV: "staging" })).toThrow(/Invalid environment/);
        expect(() => loadEnv({ NODE_ENV: "development", LOG_LEVEL: "loud" })).toThrow(/Invalid environment/);
    });

    it("từ chối APP_URL không phải http(s)", () => {
        expect(() => loadEnv({ NODE_ENV: "development", APP_URL: "ftp://example.com" })).toThrow();
    });

    it("môi trường test mặc định không ghi log", () => {
        expect(loadEnv({ NODE_ENV: "test" }).logLevel).toBe("silent");
    });
});
