import { describe, expect, it } from "vitest";
import { loadEnv } from "../src/config/env";

const DB = { DATABASE_URL: "mysql://user:pass@127.0.0.1:3306/memory" };
const PROD = { ...DB, NODE_ENV: "production", APP_URL: "https://memory.ifanit.io.vn" };

describe("loadEnv", () => {
    it("development: dùng giá trị mặc định (127.0.0.1:3003, web ở localhost:5173)", () => {
        const env = loadEnv({ ...DB, NODE_ENV: "development" });
        expect(env).toEqual({
            nodeEnv: "development",
            isProduction: false,
            host: "127.0.0.1",
            port: 3003,
            appOrigin: "http://localhost:5173",
            logLevel: "info",
            databaseUrl: DB.DATABASE_URL,
            oauth: {},
            adminEmails: [],
        });
    });

    it("thiếu NODE_ENV thì coi là production và bắt buộc APP_URL", () => {
        expect(() => loadEnv({ ...DB })).toThrow(/APP_URL is required/);
    });

    it("production bắt buộc APP_URL dùng https", () => {
        expect(() => loadEnv({ ...PROD, APP_URL: "http://memory.ifanit.io.vn" })).toThrow(/https/);
    });

    it("production hợp lệ: origin bỏ đường dẫn và dấu / cuối", () => {
        const env = loadEnv({ ...PROD, APP_URL: "https://memory.ifanit.io.vn/some/path/" });
        expect(env.isProduction).toBe(true);
        expect(env.appOrigin).toBe("https://memory.ifanit.io.vn");
    });

    it("biến rỗng coi như chưa đặt", () => {
        const env = loadEnv({ ...DB, NODE_ENV: "development", PORT: "", HOST: "  ", APP_URL: "", GOOGLE_CLIENT_ID: " " });
        expect(env.port).toBe(3003);
        expect(env.host).toBe("127.0.0.1");
        expect(env.appOrigin).toBe("http://localhost:5173");
        expect(env.oauth).toEqual({});
    });

    it.each(["abc", "0", "70000", "3.5"])("PORT=%s không hợp lệ", port => {
        expect(() => loadEnv({ ...DB, NODE_ENV: "development", PORT: port })).toThrow(/Invalid environment/);
    });

    it("từ chối NODE_ENV và LOG_LEVEL lạ", () => {
        expect(() => loadEnv({ ...DB, NODE_ENV: "staging" })).toThrow(/Invalid environment/);
        expect(() => loadEnv({ ...DB, NODE_ENV: "development", LOG_LEVEL: "loud" })).toThrow(/Invalid environment/);
    });

    it("từ chối APP_URL không phải http(s)", () => {
        expect(() => loadEnv({ ...DB, NODE_ENV: "development", APP_URL: "ftp://example.com" })).toThrow();
    });

    it("môi trường test mặc định không ghi log", () => {
        expect(loadEnv({ ...DB, NODE_ENV: "test" }).logLevel).toBe("silent");
    });

    it("bắt buộc DATABASE_URL dạng mysql://, báo lỗi theo tên biến mà không in giá trị", () => {
        expect(() => loadEnv({ NODE_ENV: "development" })).toThrow(/DATABASE_URL/);
        try {
            loadEnv({ NODE_ENV: "development", DATABASE_URL: "postgres://secret-password@host/db" });
            expect.unreachable();
        } catch (error) {
            expect(String(error)).toMatch(/DATABASE_URL/);
            expect(String(error)).not.toContain("secret-password");
        }
    });

    it("provider OAuth chỉ bật khi có đủ cả client id và secret", () => {
        const env = loadEnv({ ...DB, NODE_ENV: "development", GOOGLE_CLIENT_ID: "gid", GOOGLE_CLIENT_SECRET: "gsecret" });
        expect(env.oauth).toEqual({ google: { clientId: "gid", clientSecret: "gsecret" } });
        expect(() => loadEnv({ ...DB, NODE_ENV: "development", GITHUB_CLIENT_ID: "only-id" })).toThrow(/GITHUB_CLIENT_SECRET/);
    });

    it("ADMIN_EMAILS: tách dấu phẩy, bỏ khoảng trắng, chuyển chữ thường", () => {
        const env = loadEnv({ ...DB, NODE_ENV: "development", ADMIN_EMAILS: " Admin@Example.com, ,second@example.com " });
        expect(env.adminEmails).toEqual(["admin@example.com", "second@example.com"]);
    });
});
