import { afterEach, describe, expect, it } from "vitest";
import {
    FAKE_CLOUDINARY,
    cookiePair,
    createUser,
    fakeProvider,
    loginAs,
    oauthLogin,
    setCookieLine,
    startTestServer,
    testDb,
    type TestServer,
} from "./helpers";

const ALICE = { providerAccountId: "g-alice", email: "alice@example.com", emailVerified: true, displayName: "Alice" };

const servers: TestServer[] = [];
afterEach(async () => {
    await Promise.all(servers.splice(0).map(server => server.close()));
});

async function setup(envOverrides: Record<string, string> = {}) {
    const google = fakeProvider("google");
    const github = fakeProvider("github");
    const server = await startTestServer(envOverrides, { google: google.client, github: github.client });
    servers.push(server);
    return { server, google, github };
}

describe("danh sách provider", () => {
    it("chỉ liệt kê provider đang bật; dev-login tắt ngoài môi trường development", async () => {
        const google = fakeProvider("google");
        const server = await startTestServer({}, { google: google.client });
        servers.push(server);
        const res = await server.call("GET", "/api/auth/providers");
        expect(res.body).toEqual({ providers: ["google"], devLogin: false });
        expect((await server.call("GET", "/api/auth/github/start")).status).toBe(404);
        expect((await server.call("GET", "/api/auth/facebook/start")).body).toMatchObject({ code: "PROVIDER_NOT_FOUND" });
    });
});

describe("luồng OAuth", () => {
    it("lần đầu tạo User + Account, đặt cookie phiên và quay về đúng trang", async () => {
        const { server, google } = await setup();
        const { start, callback, session } = await oauthLogin(server, google, "google", ALICE, { redirect: "/settings?tab=1" });

        expect(start.status).toBe(302);
        expect(setCookieLine(start.headers, "memory_oauth")).toMatch(/HttpOnly/i);
        expect(callback.status).toBe(302);
        expect(callback.headers.get("location")).toBe("/settings?tab=1");
        expect(session).toBeDefined();

        const me = await server.call("GET", "/api/me", { cookie: session });
        expect(me.status).toBe(200);
        expect(me.body).toMatchObject({
            displayName: "Alice",
            email: "alice@example.com",
            role: "USER",
            accounts: [{ provider: "google" }],
        });
        expect(await testDb.user.count()).toBe(1);
        expect(await testDb.auditLog.count({ where: { action: "auth.signup" } })).toBe(1);
    });

    it("đăng nhập lại dùng đúng user cũ, không tạo thêm", async () => {
        const { server, google } = await setup();
        const first = await oauthLogin(server, google, "google", ALICE);
        const second = await oauthLogin(server, google, "google", { ...ALICE, displayName: "Alice đổi tên" });
        const a = (await server.call("GET", "/api/me", { cookie: first.session })).body as { id: string };
        const b = (await server.call("GET", "/api/me", { cookie: second.session })).body as { id: string; displayName: string };
        expect(b.id).toBe(a.id);
        // Tên trong app do người dùng tự đặt, không bị ghi đè bởi nhà cung cấp
        expect(b.displayName).toBe("Alice");
        expect(await testDb.user.count()).toBe(1);
    });

    it("sai state, thiếu cookie, hoặc cookie của provider khác → 400 BAD_OAUTH_STATE", async () => {
        const { server, google } = await setup();
        const start = await server.call("GET", "/api/auth/google/start");
        const cookie = cookiePair(start.headers, "memory_oauth");
        const state = new URL(start.headers.get("location") ?? "").searchParams.get("state");
        google.setProfile("c1", ALICE);

        const wrongState = await server.call("GET", "/api/auth/google/callback?code=c1&state=nope-nope-nope-nope", { cookie });
        expect(wrongState.status).toBe(400);
        expect(wrongState.body).toMatchObject({ code: "BAD_OAUTH_STATE" });

        const noCookie = await server.call("GET", `/api/auth/google/callback?code=c1&state=${state}`);
        expect(noCookie.status).toBe(400);

        const otherProvider = await server.call("GET", `/api/auth/github/callback?code=c1&state=${state}`, { cookie });
        expect(otherProvider.status).toBe(400);

        const garbage = await server.call("GET", `/api/auth/google/callback?code=c1&state=${state}`, { cookie: "memory_oauth=%%%" });
        expect(garbage.status).toBe(400);
        expect(await testDb.user.count()).toBe(0);
    });

    it.each(["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "settings"])(
        "redirect=%s bị chặn, quay về /",
        async redirect => {
            const { server, google } = await setup();
            const { callback } = await oauthLogin(server, google, "google", ALICE, { redirect });
            expect(callback.headers.get("location")).toBe("/");
        },
    );

    it("người dùng bấm huỷ hoặc nhà cung cấp lỗi → về /login kèm mã lỗi, không tạo phiên", async () => {
        const { server, google } = await setup();
        const failed = await oauthLogin(server, google, "google", "error");
        expect(failed.callback.headers.get("location")).toBe("/login?error=provider");
        expect(failed.session).toBeUndefined();

        const cancelled = await server.call("GET", "/api/auth/google/callback?error=access_denied");
        expect(cancelled.headers.get("location")).toBe("/login?error=cancelled");
        expect(await testDb.session.count()).toBe(0);
    });
});

describe("liên kết tài khoản theo email", () => {
    it("email đã xác minh trùng user có sẵn → gộp vào user đó", async () => {
        const { server, google, github } = await setup();
        await oauthLogin(server, google, "google", ALICE);
        const viaGithub = await oauthLogin(server, github, "github", { ...ALICE, providerAccountId: "gh-1", email: "Alice@Example.com" });
        const me = (await server.call("GET", "/api/me", { cookie: viaGithub.session })).body as { accounts: { provider: string }[] };
        expect(me.accounts.map(account => account.provider)).toEqual(["google", "github"]);
        expect(await testDb.user.count()).toBe(1);
    });

    it("email chưa xác minh → tạo user mới, không liên kết, không lưu email", async () => {
        const { server, google, github } = await setup();
        await oauthLogin(server, google, "google", ALICE);
        const attacker = await oauthLogin(server, github, "github", { ...ALICE, providerAccountId: "gh-evil", emailVerified: false });
        const me = (await server.call("GET", "/api/me", { cookie: attacker.session })).body as {
            email: string | null;
            accounts: unknown[];
        };
        expect(me.email).toBeNull();
        expect(me.accounts).toHaveLength(1);
        expect(await testDb.user.count()).toBe(2);
    });
});

describe("cookie và phiên", () => {
    it("production: cookie __Host-memory có HttpOnly, Secure, SameSite=Lax, Path=/, không có Domain", async () => {
        const { server, google } = await setup({ ...FAKE_CLOUDINARY, NODE_ENV: "production", APP_URL: "https://memory.ifanit.io.vn" });
        const { start, callback } = await oauthLogin(server, google, "google", ALICE, { sessionCookieName: "__Host-memory" });
        const line = setCookieLine(callback.headers, "__Host-memory") ?? "";
        expect(line).toMatch(/HttpOnly/i);
        expect(line).toMatch(/Secure/i);
        expect(line).toMatch(/SameSite=Lax/i);
        expect(line).toMatch(/Path=\//i);
        expect(line).not.toMatch(/Domain=/i);
        expect(setCookieLine(start.headers, "memory_oauth")).toMatch(/Secure/i);
    });

    it("DB chỉ lưu sha256 của token, không lưu token gốc", async () => {
        const user = await createUser();
        const cookie = await loginAs(user);
        const token = cookie.split("=")[1] ?? "";
        const session = await testDb.session.findFirstOrThrow();
        expect(session.id).toMatch(/^[0-9a-f]{64}$/);
        expect(session.id).not.toBe(token);
    });

    it("logout xoá phiên trong DB và cookie cũ không dùng được nữa", async () => {
        const { server } = await setup();
        const cookie = await loginAs(await createUser());
        const res = await server.call("POST", "/api/auth/logout", { cookie });
        expect(res.status).toBe(204);
        expect(setCookieLine(res.headers, "memory_session")).toMatch(/Expires=Thu, 01 Jan 1970/);
        expect(await testDb.session.count()).toBe(0);
        expect((await server.call("GET", "/api/me", { cookie })).status).toBe(401);
    });

    it("đăng nhập lại khi đang có phiên thì phiên cũ bị thay (chống session fixation)", async () => {
        const { server, google } = await setup();
        const first = await oauthLogin(server, google, "google", ALICE);
        const start = await server.call("GET", "/api/auth/google/start", { cookie: first.session });
        const state = new URL(start.headers.get("location") ?? "").searchParams.get("state");
        google.setProfile("again", ALICE);
        const oauthCookie = cookiePair(start.headers, "memory_oauth");
        await server.call("GET", `/api/auth/google/callback?code=again&state=${state}`, { cookie: `${oauthCookie}; ${first.session}` });
        expect((await server.call("GET", "/api/me", { cookie: first.session })).status).toBe(401);
        expect(await testDb.session.count()).toBe(1);
    });

    it("phiên hết hạn → 401 và bị xoá", async () => {
        const { server } = await setup();
        const cookie = await loginAs(await createUser());
        await testDb.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
        expect((await server.call("GET", "/api/me", { cookie })).status).toBe(401);
        expect(await testDb.session.count()).toBe(0);
    });

    it("gia hạn trượt: dùng phiên sau hơn 1 giờ thì hạn được đẩy lên 30 ngày", async () => {
        const { server } = await setup();
        const cookie = await loginAs(await createUser());
        const soon = new Date(Date.now() + 60_000);
        await testDb.session.updateMany({ data: { lastSeenAt: new Date(Date.now() - 2 * 60 * 60 * 1000), expiresAt: soon } });
        const renewed = await server.call("GET", "/api/me", { cookie });
        expect(renewed.status).toBe(200);
        const session = await testDb.session.findFirstOrThrow();
        expect(session.expiresAt.getTime()).toBeGreaterThan(Date.now() + 29 * 24 * 60 * 60 * 1000);

        // Trình duyệt cũng phải được gia hạn, không thì cookie vẫn mất đúng 30 ngày sau lúc đăng nhập
        expect(cookiePair(renewed.headers, "memory_session")).toBe(cookie);
        expect(setCookieLine(renewed.headers, "memory_session")).toContain("Max-Age=2592000");
        expect((await server.call("GET", "/api/me", { cookie })).headers.getSetCookie()).toEqual([]);
    });

    it("tải ảnh không gia hạn phiên và không gửi cookie, vì ảnh của trang được cache công khai", async () => {
        const { server } = await setup();
        const cookie = await loginAs(await createUser());
        const lastSeenAt = new Date(Date.now() - 2 * 60 * 60 * 1000);
        await testDb.session.updateMany({ data: { lastSeenAt } });
        const res = await server.call("GET", "/media/khong-co/md", { cookie });
        expect(res.status).toBe(404);
        expect(res.headers.getSetCookie()).toEqual([]);
        expect((await server.call("GET", "/media/khong-co/md", { cookie: "memory_session=sai" })).headers.getSetCookie()).toEqual([]);
        const session = await testDb.session.findFirstOrThrow();
        expect(Math.abs(session.lastSeenAt.getTime() - lastSeenAt.getTime())).toBeLessThan(1000);
    });

    it("user bị khoá: phiên bị từ chối và xoá; đăng nhập lại về /login?error=banned", async () => {
        const { server, google } = await setup();
        const { session } = await oauthLogin(server, google, "google", ALICE);
        await testDb.user.updateMany({ data: { status: "BANNED" } });
        expect((await server.call("GET", "/api/me", { cookie: session })).status).toBe(401);
        expect(await testDb.session.count()).toBe(0);

        const again = await oauthLogin(server, google, "google", ALICE);
        expect(again.callback.headers.get("location")).toBe("/login?error=banned");
        expect(again.session).toBeUndefined();
    });
});

describe("quyền ADMIN theo ADMIN_EMAILS", () => {
    it("email trong danh sách nhận ADMIN; bị bỏ khỏi danh sách thì về USER ở lần đăng nhập sau", async () => {
        const asAdmin = await setup({ ADMIN_EMAILS: "ALICE@example.com" });
        const first = await oauthLogin(asAdmin.server, asAdmin.google, "google", ALICE);
        expect((await asAdmin.server.call("GET", "/api/me", { cookie: first.session })).body).toMatchObject({ role: "ADMIN" });

        const withoutList = await setup();
        const second = await oauthLogin(withoutList.server, withoutList.google, "google", ALICE);
        expect((await withoutList.server.call("GET", "/api/me", { cookie: second.session })).body).toMatchObject({ role: "USER" });
    });

    it("email chưa xác minh không bao giờ được ADMIN", async () => {
        const { server, google } = await setup({ ADMIN_EMAILS: "alice@example.com" });
        const { session } = await oauthLogin(server, google, "google", { ...ALICE, emailVerified: false });
        expect((await server.call("GET", "/api/me", { cookie: session })).body).toMatchObject({ role: "USER" });
    });
});

describe("dev-login", () => {
    it("chỉ tồn tại khi NODE_ENV=development", async () => {
        const body = { email: "dev@example.com" };
        const test = await setup();
        expect((await test.server.call("POST", "/api/auth/dev-login", { body })).status).toBe(404);

        const prod = await setup({ ...FAKE_CLOUDINARY, NODE_ENV: "production", APP_URL: "https://memory.ifanit.io.vn" });
        expect((await prod.server.call("POST", "/api/auth/dev-login", { body })).status).toBe(404);

        const dev = await setup({ NODE_ENV: "development" });
        const res = await dev.server.call("POST", "/api/auth/dev-login", { body });
        expect(res.status).toBe(204);
        const me = await dev.server.call("GET", "/api/me", { cookie: cookiePair(res.headers, "memory_session") });
        expect(me.body).toMatchObject({ email: "dev@example.com" });
    });

    it("vẫn phải qua checkOrigin", async () => {
        const dev = await setup({ NODE_ENV: "development" });
        const res = await dev.server.call("POST", "/api/auth/dev-login", {
            body: { email: "dev@example.com" },
            origin: "https://evil.example",
        });
        expect(res.status).toBe(403);
    });
});

describe("liên kết thêm nhà cung cấp từ trang Cài đặt", () => {
    /** Bấm "Liên kết" khi đang đăng nhập bằng `session` */
    async function link(
        server: TestServer,
        provider: ReturnType<typeof fakeProvider>,
        id: "google" | "github",
        session: string | undefined,
        profile: Parameters<typeof oauthLogin>[3],
    ) {
        const start = await server.call("GET", `/api/auth/${id}/start?mode=link`, { cookie: session });
        const state = new URL(start.headers.get("location") ?? "").searchParams.get("state");
        provider.setProfile("link-code", profile);
        const oauthCookie = cookiePair(start.headers, "memory_oauth");
        return server.call("GET", `/api/auth/${id}/callback?code=link-code&state=${state}`, { cookie: `${oauthCookie}; ${session}` });
    }

    it("gắn GitHub vào đúng user đang đăng nhập dù email khác, không tạo user mới", async () => {
        const { server, google, github } = await setup();
        const { session } = await oauthLogin(server, google, "google", ALICE);
        const res = await link(server, github, "github", session, { ...ALICE, providerAccountId: "gh-a", email: "other@example.com" });
        expect(res.headers.get("location")).toBe("/settings?linked=github");
        const me = (await server.call("GET", "/api/me", { cookie: session })).body as { accounts: { provider: string }[] };
        expect(me.accounts.map(account => account.provider)).toEqual(["google", "github"]);
        expect(await testDb.user.count()).toBe(1);
    });

    it("tài khoản GitHub đã thuộc user khác → account_in_use, không chuyển sang", async () => {
        const { server, google, github } = await setup();
        await oauthLogin(server, github, "github", { ...ALICE, providerAccountId: "gh-b", email: "bob@example.com", displayName: "Bob" });
        const { session } = await oauthLogin(server, google, "google", ALICE);
        const res = await link(server, github, "github", session, { ...ALICE, providerAccountId: "gh-b", email: "bob@example.com" });
        expect(res.headers.get("location")).toBe("/settings?error=account_in_use");
        const bob = await testDb.account.findFirstOrThrow({ where: { providerAccountId: "gh-b" }, include: { user: true } });
        expect(bob.user.displayName).toBe("Bob");
    });

    it("chưa đăng nhập thì không vào được chế độ liên kết; đổi phiên giữa chừng → 400", async () => {
        const { server, google, github } = await setup();
        expect((await server.call("GET", "/api/auth/github/start?mode=link")).status).toBe(401);

        const a = await oauthLogin(server, google, "google", ALICE);
        const start = await server.call("GET", "/api/auth/github/start?mode=link", { cookie: a.session });
        const state = new URL(start.headers.get("location") ?? "").searchParams.get("state");
        github.setProfile("x", { ...ALICE, providerAccountId: "gh-x" });
        const other = await loginAs(await createUser());
        const res = await server.call("GET", `/api/auth/github/callback?code=x&state=${state}`, {
            cookie: `${cookiePair(start.headers, "memory_oauth")}; ${other}`,
        });
        expect(res.status).toBe(400);
        expect(await testDb.account.count({ where: { provider: "GITHUB" } })).toBe(0);
    });
});
