import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startTestServer, type TestServer } from "./helpers";

let server: TestServer;

beforeAll(async () => {
    server = await startTestServer();
});

afterAll(async () => {
    await server.close();
});

describe("health", () => {
    it("GET /health trả 200 {status: ok}", async () => {
        const res = await server.call("GET", "/health");
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ status: "ok" });
    });

    it("GET /api/health trả 200 và cấm cache", async () => {
        const res = await server.call("GET", "/api/health");
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ status: "ok" });
        expect(res.headers.get("cache-control")).toBe("no-store");
    });
});

describe("header bảo mật", () => {
    it("có đủ header, không lộ x-powered-by", async () => {
        const res = await server.call("GET", "/health");
        expect(res.headers.get("x-content-type-options")).toBe("nosniff");
        expect(res.headers.get("content-security-policy")).toBe("default-src 'none'; frame-ancestors 'none'");
        expect(res.headers.get("x-frame-options")).toBe("DENY");
        expect(res.headers.get("referrer-policy")).toBe("no-referrer");
        expect(res.headers.has("x-powered-by")).toBe(false);
    });
});

describe("404", () => {
    it.each(["/khong-co", "/api/khong-co"])("GET %s trả JSON 404", async path => {
        const res = await server.call("GET", path);
        expect(res.status).toBe(404);
        expect(res.body).toEqual({ message: "Not found", code: "NOT_FOUND" });
    });
});

describe("checkOrigin (chống CSRF)", () => {
    it("chặn POST không có header Origin", async () => {
        const res = await server.call("POST", "/api/anything", { origin: null, body: {} });
        expect(res.status).toBe(403);
        expect(res.body).toEqual({ message: "Origin not allowed", code: "BAD_ORIGIN" });
    });

    it.each(["https://evil.example", "http://localhost:5174", "http://localhost:5173.evil.example"])(
        "chặn POST từ origin lạ %s",
        async origin => {
            const res = await server.call("POST", "/api/anything", { origin, body: {} });
            expect(res.status).toBe(403);
        },
    );

    it("cho POST đúng origin đi tiếp (route chưa có nên 404)", async () => {
        const res = await server.call("POST", "/api/anything", { body: {} });
        expect(res.status).toBe(404);
        expect(res.body).toMatchObject({ code: "NOT_FOUND" });
    });

    it("không chặn GET dù origin lạ", async () => {
        const res = await server.call("GET", "/api/health", { origin: "https://evil.example" });
        expect(res.status).toBe(200);
    });

    it("phản hồi 403 cũng cấm cache", async () => {
        const res = await server.call("DELETE", "/api/anything", { origin: null });
        expect(res.headers.get("cache-control")).toBe("no-store");
    });
});

describe("body JSON", () => {
    it("JSON hỏng trả 400 BAD_JSON", async () => {
        const res = await server.call("POST", "/api/anything", { rawBody: "{oops" });
        expect(res.status).toBe(400);
        expect(res.body).toEqual({ message: "Malformed JSON body", code: "BAD_JSON" });
    });

    it("body quá 1 MB trả 413 PAYLOAD_TOO_LARGE", async () => {
        const res = await server.call("POST", "/api/anything", { body: { data: "x".repeat(1_100_000) } });
        expect(res.status).toBe(413);
        expect(res.body).toMatchObject({ code: "PAYLOAD_TOO_LARGE" });
    });
});
