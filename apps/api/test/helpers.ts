import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { OAuthProvider } from "@memory/shared";
import type { User } from "@prisma/client";
import { createApp, type AppDeps } from "../src/app";
import { loadEnv } from "../src/config/env";
import { createDb } from "../src/lib/db";
import { createLogger } from "../src/lib/logger";
import type { OAuthProfile, OAuthProviderClient, OAuthProviders } from "../src/modules/auth/auth.providers";
import { createSession } from "../src/modules/session/session.service";
import { assertTestDatabaseUrl, loadTestEnv } from "./db.guard";
import { fakeStorage } from "./media.helpers";

/** Cấu hình Cloudinary giả: production bắt buộc có, nhưng test luôn tiêm storage giả nên không gọi mạng */
export const FAKE_CLOUDINARY = { CLOUDINARY_CLOUD_NAME: "test", CLOUDINARY_API_KEY: "123456", CLOUDINARY_API_SECRET: "secret" };

loadTestEnv();
export const TEST_DATABASE_URL = assertTestDatabaseUrl(process.env.TEST_DATABASE_URL);
export const TEST_ORIGIN = "http://localhost:5173";

/** Một kết nối Prisma dùng chung cho cả file test */
export const testDb = createDb(TEST_DATABASE_URL);

/** Xoá sạch dữ liệu (chỉ chạy được trên DB có chữ "test", đã kiểm ở trên) */
export async function resetDb() {
    await testDb.$transaction([
        testDb.auditLog.deleteMany(),
        testDb.session.deleteMany(),
        testDb.account.deleteMany(),
        testDb.album.deleteMany(),
        testDb.media.deleteMany(),
        testDb.memory.deleteMany(),
        testDb.frameTemplate.deleteMany(),
        testDb.storageDeletion.deleteMany(),
        testDb.setting.deleteMany(),
        testDb.user.deleteMany(),
    ]);
}

type CallOptions = {
    /** Gửi dạng JSON */
    body?: unknown;
    /** Gửi nguyên chuỗi (để thử JSON hỏng) */
    rawBody?: string;
    /** Gửi multipart (tải ảnh) */
    form?: FormData;
    /** Mặc định là TEST_ORIGIN; null = không gửi header Origin */
    origin?: string | null;
    cookie?: string;
    headers?: Record<string, string>;
};

export type CallResult = {
    status: number;
    headers: Headers;
    body: unknown;
};

export type TestServer = Awaited<ReturnType<typeof startTestServer>>;

/** Provider OAuth giả: trả hồ sơ đã đăng ký theo `code`, không gọi mạng */
export function fakeProvider(id: OAuthProvider) {
    const profiles = new Map<string, Omit<OAuthProfile, "provider"> | "error">();
    const client: OAuthProviderClient = {
        createAuthorizationURL(state, codeVerifier) {
            const url = new URL(`https://${id}.provider.test/authorize`);
            url.searchParams.set("state", state);
            url.searchParams.set("code_verifier", codeVerifier);
            return url;
        },
        async fetchProfile(code, codeVerifier) {
            const profile = profiles.get(code);
            if (!profile || profile === "error" || codeVerifier.length < 16) throw new Error("fake provider rejected the code");
            return { provider: id, ...profile };
        },
    };
    return {
        client,
        /** Đăng ký hồ sơ trả về cho `code`; "error" = nhà cung cấp báo lỗi */
        setProfile(code: string, profile: Omit<OAuthProfile, "provider"> | "error") {
            profiles.set(code, profile);
        },
    };
}

/** Dựng app thật trên cổng ngẫu nhiên và gọi HTTP thật vào nó (port từ harness của PortfolioAPI) */
export async function startTestServer(
    envOverrides: Record<string, string> = {},
    providers: OAuthProviders = {},
    deps: Partial<Pick<AppDeps, "storage" | "fetchImpl" | "logger">> = {},
) {
    const env = loadEnv({ NODE_ENV: "test", APP_URL: TEST_ORIGIN, DATABASE_URL: TEST_DATABASE_URL, LOG_LEVEL: "silent", ...envOverrides });
    const app = createApp({ env, logger: createLogger(env.logLevel), db: testDb, providers, storage: fakeStorage().driver, ...deps });

    const server = await new Promise<Server>(resolve => {
        const listening = app.listen(0, "127.0.0.1", () => resolve(listening));
    });
    const { port } = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;

    async function call(method: string, path: string, options: CallOptions = {}): Promise<CallResult> {
        const headers: Record<string, string> = { ...options.headers };
        const origin = options.origin === undefined ? env.appOrigin : options.origin;
        if (origin !== null) headers.origin = origin;
        if (options.cookie) headers.cookie = options.cookie;

        let body: string | FormData | undefined = options.form;
        if (options.rawBody !== undefined) {
            body = options.rawBody;
            headers["content-type"] ??= "application/json";
        } else if (options.body !== undefined) {
            body = JSON.stringify(options.body);
            headers["content-type"] = "application/json";
        }

        const response = await fetch(baseUrl + path, { method, headers, body, redirect: "manual" });
        const text = await response.text();
        const isJson = (response.headers.get("content-type") ?? "").includes("application/json");
        return { status: response.status, headers: response.headers, body: isJson ? (JSON.parse(text) as unknown) : text };
    }

    function close() {
        return new Promise<void>((resolve, reject) => {
            server.close(error => (error ? reject(error) : resolve()));
        });
    }

    return { env, baseUrl, call, close };
}

/** Lấy cặp `tên=giá trị` của một cookie trong Set-Cookie (để gửi lại ở request sau) */
export function cookiePair(headers: Headers, name: string): string | undefined {
    const line = headers.getSetCookie().find(entry => entry.startsWith(`${name}=`));
    return line?.split(";")[0];
}

/** Dòng Set-Cookie đầy đủ (để kiểm thuộc tính HttpOnly, Secure...) */
export function setCookieLine(headers: Headers, name: string): string | undefined {
    return headers.getSetCookie().find(entry => entry.startsWith(`${name}=`));
}

let userCounter = 0;

export async function createUser(
    data: Partial<Pick<User, "displayName" | "email" | "role" | "status" | "storageQuotaMB" | "storageUsed">> = {},
) {
    userCounter += 1;
    return testDb.user.create({ data: { displayName: `User ${userCounter}`, ...data } });
}

/** Tạo phiên trực tiếp trong DB, trả về header Cookie cho môi trường test (tên cookie dev/test) */
export async function loginAs(user: Pick<User, "id">) {
    const token = await createSession(testDb, user.id);
    return `memory_session=${token}`;
}

/**
 * Đi trọn luồng OAuth với provider giả: start → (nhà cung cấp) → callback.
 * Trả về phản hồi của callback và cookie phiên (nếu đăng nhập thành công).
 */
export async function oauthLogin(
    server: TestServer,
    provider: ReturnType<typeof fakeProvider>,
    id: OAuthProvider,
    profile: Omit<OAuthProfile, "provider"> | "error",
    options: { redirect?: string; sessionCookieName?: string } = {},
) {
    const query = options.redirect === undefined ? "" : `?redirect=${encodeURIComponent(options.redirect)}`;
    const start = await server.call("GET", `/api/auth/${id}/start${query}`);
    const location = new URL(start.headers.get("location") ?? "");
    const state = location.searchParams.get("state") ?? "";
    const oauthCookie = cookiePair(start.headers, "memory_oauth") ?? "";

    const code = `code-${Math.random().toString(36).slice(2)}`;
    provider.setProfile(code, profile);
    const callback = await server.call("GET", `/api/auth/${id}/callback?code=${code}&state=${state}`, { cookie: oauthCookie });
    const session = cookiePair(callback.headers, options.sessionCookieName ?? "memory_session");
    return { start, callback, session };
}
