import { fileURLToPath } from "node:url";
import { config as loadDotenv } from "dotenv";

export const REQUIRED_COLLATION = "utf8mb4_0900_as_ci";

/** Nạp apps/api/.env (nếu có) để lấy TEST_DATABASE_URL. CI đặt biến trực tiếp, không có file. */
export function loadTestEnv() {
    loadDotenv({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });
}

/**
 * Chặn chạy test vào DB thật: tên DB phải chứa "test" (test xoá sạch dữ liệu trước mỗi ca).
 * Trả về URL đã kiểm. Thông báo lỗi chỉ nêu tên DB, không in mật khẩu.
 */
export function assertTestDatabaseUrl(url: string | undefined): string {
    if (!url) {
        throw new Error("TEST_DATABASE_URL is not set (apps/api/.env or CI env). See docs/guides/local-setup.md");
    }
    let parsed: URL;
    try {
        parsed = new URL(url);
    } catch {
        throw new Error("TEST_DATABASE_URL is not a valid URL");
    }
    if (parsed.protocol !== "mysql:") throw new Error("TEST_DATABASE_URL must start with mysql://");
    const database = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
    if (!/test/i.test(database)) {
        throw new Error(`Refusing to run tests against database "${database}": its name must contain "test"`);
    }
    return url;
}
