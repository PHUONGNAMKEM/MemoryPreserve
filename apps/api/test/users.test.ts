import { POLICY } from "@memory/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sweepAuditLogs } from "../src/jobs/cleanup";
import { createUser, loginAs, startTestServer, testDb, type TestServer } from "./helpers";

let server: TestServer;

beforeAll(async () => {
    server = await startTestServer();
});

afterAll(async () => {
    await server.close();
});

/** User có sẵn một hoặc nhiều tài khoản liên kết */
async function userWith(providers: ("GOOGLE" | "GITHUB")[], email: string | null = null) {
    const user = await createUser({ email });
    for (const provider of providers) {
        await testDb.account.create({ data: { userId: user.id, provider, providerAccountId: `${provider}-${user.id}` } });
    }
    return { user, cookie: await loginAs(user) };
}

describe("/api/me", () => {
    it("chưa đăng nhập → 401 UNAUTHORIZED", async () => {
        const res = await server.call("GET", "/api/me");
        expect(res.status).toBe(401);
        expect(res.body).toMatchObject({ code: "UNAUTHORIZED" });
        expect((await server.call("GET", "/api/me", { cookie: "memory_session=bogus" })).status).toBe(401);
    });

    it("GET trả hồ sơ, không lộ trường nội bộ", async () => {
        const { cookie } = await userWith(["GOOGLE"], "me@example.com");
        const res = await server.call("GET", "/api/me", { cookie });
        expect(res.status).toBe(200);
        expect(Object.keys(res.body as object).sort()).toEqual(
            [
                "accounts",
                "avatarUrl",
                "createdAt",
                "defaultFrame",
                "displayName",
                "email",
                "id",
                "locale",
                "reduceMotion",
                "role",
                "storage",
                "theme",
            ].sort(),
        );
    });

    it("PATCH sửa tên, ngôn ngữ, theme, giảm hiệu ứng", async () => {
        const { cookie } = await userWith(["GOOGLE"]);
        const res = await server.call("PATCH", "/api/me", {
            cookie,
            body: { displayName: "  Nam  ", locale: "en", theme: "light", reduceMotion: true },
        });
        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({ displayName: "Nam", locale: "en", theme: "light", reduceMotion: true });
    });

    it.each([
        ["tên rỗng", { displayName: "   " }],
        ["tên dài hơn 50 ký tự", { displayName: "a".repeat(51) }],
        ["tên có ký tự xuống dòng", { displayName: "a\nb" }],
        ["ngôn ngữ lạ", { locale: "fr" }],
        ["theme lạ", { theme: "blue" }],
        ["tự nâng quyền", { role: "ADMIN" }],
    ])("PATCH từ chối %s → 400 BAD_INPUT", async (_name, body) => {
        const { user, cookie } = await userWith(["GOOGLE"]);
        const res = await server.call("PATCH", "/api/me", { cookie, body });
        expect(res.status).toBe(400);
        expect(res.body).toMatchObject({ code: "BAD_INPUT" });
        expect((await testDb.user.findUniqueOrThrow({ where: { id: user.id } })).role).toBe("USER");
    });

    it("request ghi thiếu Origin đúng → 403", async () => {
        const { cookie } = await userWith(["GOOGLE"]);
        expect((await server.call("PATCH", "/api/me", { cookie, origin: null, body: { theme: "light" } })).status).toBe(403);
        expect(
            (await server.call("DELETE", "/api/me", { cookie, origin: "https://evil.example", body: { confirm: "DELETE" } })).status,
        ).toBe(403);
    });
});

describe("gỡ liên kết tài khoản", () => {
    it("còn một tài khoản → 409 LAST_ACCOUNT", async () => {
        const { cookie } = await userWith(["GOOGLE"]);
        const res = await server.call("DELETE", "/api/me/accounts/google", { cookie });
        expect(res.status).toBe(409);
        expect(res.body).toMatchObject({ code: "LAST_ACCOUNT" });
    });

    it("có hai tài khoản → gỡ được một", async () => {
        const { cookie } = await userWith(["GOOGLE", "GITHUB"]);
        const res = await server.call("DELETE", "/api/me/accounts/github", { cookie });
        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({ accounts: [{ provider: "google" }] });
    });

    it("provider chưa liên kết → 404; provider lạ → 400", async () => {
        const { cookie } = await userWith(["GOOGLE", "GITHUB"]);
        await testDb.account.deleteMany({ where: { provider: "GITHUB" } });
        expect((await server.call("DELETE", "/api/me/accounts/github", { cookie })).status).toBe(404);
        expect((await server.call("DELETE", "/api/me/accounts/facebook", { cookie })).status).toBe(400);
    });
});

describe("IDOR: user B không đụng được dữ liệu của A", () => {
    it("B sửa, gỡ liên kết, xoá tài khoản chỉ ảnh hưởng chính B", async () => {
        const a = await userWith(["GOOGLE", "GITHUB"], "a@example.com");
        const b = await userWith(["GOOGLE"], "b@example.com");

        await server.call("PATCH", "/api/me", { cookie: b.cookie, body: { displayName: "B mới" } });
        expect((await testDb.user.findUniqueOrThrow({ where: { id: a.user.id } })).displayName).toBe(a.user.displayName);

        // GitHub chỉ A có: B gỡ thì 404, tài khoản của A còn nguyên
        expect((await server.call("DELETE", "/api/me/accounts/github", { cookie: b.cookie })).status).toBe(404);
        expect(await testDb.account.count({ where: { userId: a.user.id } })).toBe(2);

        // Thử nhét id của A vào body cũng không có tác dụng
        await server.call("PATCH", "/api/me", { cookie: b.cookie, body: { id: a.user.id, displayName: "hack" } });
        expect((await testDb.user.findUniqueOrThrow({ where: { id: a.user.id } })).displayName).toBe(a.user.displayName);

        expect((await server.call("DELETE", "/api/me", { cookie: b.cookie, body: { confirm: "DELETE" } })).status).toBe(204);
        expect(await testDb.user.findUnique({ where: { id: a.user.id } })).not.toBeNull();
        expect((await server.call("GET", "/api/me", { cookie: a.cookie })).status).toBe(200);
    });
});

describe("xoá tài khoản", () => {
    it("thiếu xác nhận → 400, không xoá gì", async () => {
        const { user, cookie } = await userWith(["GOOGLE"]);
        expect((await server.call("DELETE", "/api/me", { cookie })).status).toBe(400);
        expect((await server.call("DELETE", "/api/me", { cookie, body: { confirm: "yes" } })).status).toBe(400);
        expect(await testDb.user.findUnique({ where: { id: user.id } })).not.toBeNull();
    });

    it("xoá User, Account, Session; phiên cũ → 401; audit không giữ email", async () => {
        const { user, cookie } = await userWith(["GOOGLE", "GITHUB"], "gone@example.com");
        const res = await server.call("DELETE", "/api/me", { cookie, body: { confirm: "DELETE" } });
        expect(res.status).toBe(204);
        expect(await testDb.user.count()).toBe(0);
        expect(await testDb.account.count()).toBe(0);
        expect(await testDb.session.count()).toBe(0);
        expect((await server.call("GET", "/api/me", { cookie })).status).toBe(401);

        const log = await testDb.auditLog.findFirstOrThrow({ where: { action: "user.delete" } });
        expect(log.targetId).toBe(user.id);
        expect(JSON.stringify(log)).not.toContain("gone@example.com");
    });
});

describe("nhật ký thao tác", () => {
    it("tự xoá sau đúng số ngày đã hứa trong trang Quyền riêng tư", async () => {
        const now = new Date("2030-06-01T00:00:00Z"); // xa các dòng do test khác ghi, để dòng "còn hạn" không bị lẫn
        const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
        const log = (targetId: string, createdAt: Date) =>
            testDb.auditLog.create({ data: { action: "test.sweep", targetType: "user", targetId, createdAt } });
        await log("too-old", daysAgo(POLICY.auditDays + 1));
        await log("still-kept", daysAgo(POLICY.auditDays - 1));

        await sweepAuditLogs(testDb, now);

        const left = await testDb.auditLog.findMany({ where: { action: "test.sweep" } });
        expect(left.map(({ targetId }) => targetId)).toEqual(["still-kept"]);
    });
});
