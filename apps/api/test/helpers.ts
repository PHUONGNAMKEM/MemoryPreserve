import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createApp } from "../src/app";
import { loadEnv } from "../src/config/env";
import { createLogger } from "../src/lib/logger";

export const TEST_ORIGIN = "http://localhost:5173";

type CallOptions = {
    /** Gửi dạng JSON */
    body?: unknown;
    /** Gửi nguyên chuỗi (để thử JSON hỏng) */
    rawBody?: string;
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

/** Dựng app thật trên cổng ngẫu nhiên và gọi HTTP thật vào nó (port từ harness của PortfolioAPI) */
export async function startTestServer(envOverrides: Record<string, string> = {}) {
    const env = loadEnv({ NODE_ENV: "test", APP_URL: TEST_ORIGIN, ...envOverrides });
    const app = createApp({ env, logger: createLogger(env.logLevel) });

    const server = await new Promise<Server>(resolve => {
        const listening = app.listen(0, "127.0.0.1", () => resolve(listening));
    });
    const { port } = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;

    async function call(method: string, path: string, options: CallOptions = {}): Promise<CallResult> {
        const headers: Record<string, string> = { ...options.headers };
        const origin = options.origin === undefined ? TEST_ORIGIN : options.origin;
        if (origin !== null) headers.origin = origin;
        if (options.cookie) headers.cookie = options.cookie;

        let body: string | undefined;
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
