import type { Me } from "@memory/shared";
import { vi } from "vitest";

type Reply = { status: number; body?: unknown };
type Handler = Reply | ((request: { body: unknown; search: URLSearchParams }) => Reply);
export type ApiCall = { method: string; path: string; search: string; body: unknown };

/** Mặc định: chưa đăng nhập, bật Google + GitHub */
export const DEFAULT_ROUTES: Record<string, Handler> = {
    "GET /api/me": { status: 401, body: { code: "UNAUTHORIZED", message: "Sign in required" } },
    "GET /api/site": { status: 200, body: { donate: null, contact: null, announcement: null } },
    "GET /api/auth/providers": { status: 200, body: { providers: ["google", "github"], devLogin: false } },
};

export function makeMe(overrides: Partial<Me> = {}): Me {
    return {
        id: "u1",
        displayName: "Đạt Nguyễn",
        email: "dat@example.com",
        role: "USER",
        locale: "vi",
        theme: "night",
        reduceMotion: false,
        defaultFrame: null,
        accounts: [{ provider: "google", email: "dat@example.com" }],
        avatarUrl: null,
        storage: { usedBytes: 0, quotaBytes: 100 * 1024 * 1024 },
        createdAt: "2026-12-25T00:00:00.000Z",
        ...overrides,
    };
}

/**
 * Thay fetch bằng bản giả theo bảng "METHOD /path". Trả về danh sách request đã gọi để kiểm.
 * Route không khai báo → 404.
 */
export function mockApi(routes: Record<string, Handler> = {}) {
    const table = { ...DEFAULT_ROUTES, ...routes };
    const calls: ApiCall[] = [];
    vi.stubGlobal(
        "fetch",
        vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
            const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
            const method = init?.method ?? "GET";
            const [path = url, search = ""] = url.split("?");
            const body: unknown = typeof init?.body === "string" ? JSON.parse(init.body) : (init?.body ?? undefined);
            calls.push({ method, path, search, body });
            const handler = table[`${method} ${path}`];
            const reply =
                typeof handler === "function"
                    ? handler({ body, search: new URLSearchParams(search) })
                    : (handler ?? { status: 404, body: { code: "NOT_FOUND" } });
            return new Response(reply.status === 204 ? null : JSON.stringify(reply.body ?? {}), {
                status: reply.status,
                headers: { "content-type": "application/json" },
            });
        }),
    );
    return calls;
}
