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
    DATABASE_URL: z.string().startsWith("mysql://", "DATABASE_URL must start with mysql://"),
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
    GITHUB_CLIENT_ID: z.string().optional(),
    GITHUB_CLIENT_SECRET: z.string().optional(),
    ADMIN_EMAILS: z.string().optional(),
    CLOUDINARY_CLOUD_NAME: z.string().trim().optional(),
    // Key chỉ gồm chữ số. Kiểm ở đây để bắt lỗi dán nhầm secret vào ô key: Cloudinary sẽ lặp lại giá trị đó trong thông báo lỗi
    CLOUDINARY_API_KEY: z
        .string()
        .trim()
        .regex(/^\d+$/, "CLOUDINARY_API_KEY must contain digits only (swapped with CLOUDINARY_API_SECRET?)")
        .optional(),
    CLOUDINARY_API_SECRET: z.string().trim().optional(),
    CLOUDINARY_FOLDER: z
        .string()
        .trim()
        .regex(/^[\w-]+(\/[\w-]+)*$/, "CLOUDINARY_FOLDER must look like memorypreserve/dev")
        .optional(),
});

export type CloudinaryConfig = { cloudName: string; apiKey: string; apiSecret: string; folder: string };
export type OAuthCredentials = { clientId: string; clientSecret: string };

export type Env = {
    nodeEnv: NodeEnv;
    isProduction: boolean;
    host: string;
    port: number;
    /** Origin của web app, không có dấu "/" cuối. Dùng cho checkOrigin, redirect URI OAuth và link tuyệt đối. */
    appOrigin: string;
    logLevel: LogLevel;
    databaseUrl: string;
    /** Provider thiếu cặp client id/secret thì không có mặt ở đây (tắt) */
    oauth: { google?: OAuthCredentials; github?: OAuthCredentials };
    /** Email (chữ thường) được nhận quyền ADMIN khi đăng nhập */
    adminEmails: string[];
    /** Không có = ảnh lưu trên đĩa máy dev (không xảy ra ở production) */
    cloudinary?: CloudinaryConfig;
};

type EnvSource = Record<string, string | undefined>;

/** `KEY=` (rỗng) coi như chưa đặt, để dùng giá trị mặc định thay vì báo lỗi khó hiểu */
function withoutEmpty(source: EnvSource): EnvSource {
    return Object.fromEntries(Object.entries(source).filter(([, value]) => value !== undefined && value.trim() !== ""));
}

/** Cặp id/secret phải có đủ cả hai hoặc không có cả hai: thiếu một nửa thường là dán nhầm */
function credentials(name: string, clientId: string | undefined, clientSecret: string | undefined): OAuthCredentials | undefined {
    if (!clientId && !clientSecret) return undefined;
    if (!clientId || !clientSecret) {
        throw new Error(`${name}_CLIENT_ID and ${name}_CLIENT_SECRET must be set together`);
    }
    return { clientId: clientId.trim(), clientSecret: clientSecret.trim() };
}

/** Ba biến Cloudinary phải có đủ hoặc bỏ trống cả ba. Production bắt buộc có: đĩa VPS nhỏ, không lưu ảnh ở đó (D-015). */
function cloudinaryConfig(data: z.infer<typeof envSchema>, isProduction: boolean): CloudinaryConfig | undefined {
    const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = data;
    if (cloudName && apiKey && apiSecret) {
        return { cloudName, apiKey, apiSecret, folder: data.CLOUDINARY_FOLDER ?? `memorypreserve/${isProduction ? "prod" : "dev"}` };
    }
    if (cloudName || apiKey || apiSecret) {
        throw new Error("CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET must be set together");
    }
    if (isProduction) throw new Error("CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET are required in production");
    return undefined;
}

/** Đọc và kiểm biến môi trường. Sai thì ném lỗi ngay lúc khởi động (chỉ nêu tên biến, không in giá trị). */
export function loadEnv(source: EnvSource = process.env): Env {
    const parsed = envSchema.safeParse(withoutEmpty(source));
    if (!parsed.success) {
        // Chỉ in đường dẫn và thông báo, không in giá trị (có thể là secret)
        const problems = parsed.error.issues.map(issue => `- ${issue.path.join(".")}: ${issue.message}`).join("\n");
        throw new Error(`Invalid environment variables:\n${problems}`);
    }

    const { NODE_ENV, HOST, PORT, APP_URL, LOG_LEVEL, DATABASE_URL, ADMIN_EMAILS } = parsed.data;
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

    const google = credentials("GOOGLE", parsed.data.GOOGLE_CLIENT_ID, parsed.data.GOOGLE_CLIENT_SECRET);
    const github = credentials("GITHUB", parsed.data.GITHUB_CLIENT_ID, parsed.data.GITHUB_CLIENT_SECRET);

    const cloudinary = cloudinaryConfig(parsed.data, isProduction);

    return {
        nodeEnv: NODE_ENV,
        isProduction,
        host: HOST,
        port: PORT,
        appOrigin: appUrl.origin,
        logLevel: LOG_LEVEL ?? (NODE_ENV === "test" ? "silent" : "info"),
        databaseUrl: DATABASE_URL,
        oauth: { ...(google && { google }), ...(github && { github }) },
        adminEmails: (ADMIN_EMAILS ?? "")
            .split(",")
            .map(email => email.trim().toLowerCase())
            .filter(Boolean),
        ...(cloudinary && { cloudinary }),
    };
}
