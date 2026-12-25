import { z } from "zod";

const LOG_LEVELS = ["fatal", "error", "warn", "info", "debug", "trace", "silent"] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];
export type NodeEnv = "development" | "test" | "production";

const envSchema = z.object({
    // Thiếu NODE_ENV = production: quên đặt biến trên server thì vẫn an toàn (cookie Secure, không có route dev)
    NODE_ENV: z.enum(["development", "test", "production"]).default("production"),
    HOST: z.string().default("127.0.0.1"),
    PORT: z.coerce.number().int().min(1).max(65_535).default(3003),
    APP_URL: z.url().optional(),
    LOG_LEVEL: z.enum(LOG_LEVELS).optional(),
});

export type Env = {
    nodeEnv: NodeEnv;
    isProduction: boolean;
    host: string;
    port: number;
    /** Origin của web app, không có dấu "/" cuối. Dùng cho checkOrigin và link tuyệt đối. */
    appOrigin: string;
    logLevel: LogLevel;
};

type EnvSource = Record<string, string | undefined>;

/** `KEY=` (rỗng) coi như chưa đặt, để dùng giá trị mặc định thay vì báo lỗi khó hiểu */
function withoutEmpty(source: EnvSource): EnvSource {
    return Object.fromEntries(Object.entries(source).filter(([, value]) => value !== undefined && value.trim() !== ""));
}

/** Đọc và kiểm biến môi trường. Sai thì ném lỗi ngay lúc khởi động, không chạy nửa vời. */
export function loadEnv(source: EnvSource = process.env): Env {
    const parsed = envSchema.safeParse(withoutEmpty(source));
    if (!parsed.success) {
        throw new Error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`);
    }

    const { NODE_ENV, HOST, PORT, APP_URL, LOG_LEVEL } = parsed.data;
    const isProduction = NODE_ENV === "production";

    if (isProduction && !APP_URL) {
        throw new Error("APP_URL is required when NODE_ENV=production (e.g. https://memory.ifanit.io.vn)");
    }
    const appUrl = new URL(APP_URL ?? "http://localhost:5173");
    if (appUrl.protocol !== "https:" && appUrl.protocol !== "http:") {
        throw new Error("APP_URL must be an http(s) URL");
    }
    if (isProduction && appUrl.protocol !== "https:") {
        throw new Error("APP_URL must use https when NODE_ENV=production");
    }

    return {
        nodeEnv: NODE_ENV,
        isProduction,
        host: HOST,
        port: PORT,
        appOrigin: appUrl.origin,
        logLevel: LOG_LEVEL ?? (NODE_ENV === "test" ? "silent" : "info"),
    };
}
