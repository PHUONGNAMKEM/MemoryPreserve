import { defineConfig, devices } from "@playwright/test";

/**
 * E2E chạy trên `npm run dev` (web 5173 + api 3003, DB `memory` ở máy, NODE_ENV=development để có dev-login).
 * Ở máy: dùng lại dev server đang chạy nếu có. CI: tự khởi động.
 * Đặt E2E_BASE_URL để chạy vào một server khác đã bật sẵn.
 * `npm run test:e2e:build`: build rồi chạy trên bản build (web 4173 có CSP như production, api 3103).
 * API vẫn đặt NODE_ENV=development vì production không có dev-login.
 */
const onBuild = Boolean(process.env.E2E_BUILD);
const baseURL = process.env.E2E_BASE_URL ?? (onBuild ? "http://localhost:4173" : "http://localhost:5173");
const API_PORT = "3103";

const buildServers: { command: string; url: string; env: Record<string, string>; timeout: number }[] = [
    {
        command: "npm run build -w @memory/api && npm start -w @memory/api",
        url: `http://127.0.0.1:${API_PORT}/health`,
        // Bỏ trống Cloudinary (biến có sẵn thắng file .env): ảnh thử nằm trên đĩa máy, không lên kho thật
        env: {
            NODE_ENV: "development",
            PORT: API_PORT,
            APP_URL: baseURL,
            CLOUDINARY_CLOUD_NAME: "",
            CLOUDINARY_API_KEY: "",
            CLOUDINARY_API_SECRET: "",
        },
        timeout: 120_000,
    },
    {
        command: "npm run build -w @memory/web && npm run preview -w @memory/web",
        url: baseURL,
        env: { MEMORY_API_URL: `http://127.0.0.1:${API_PORT}` },
        timeout: 120_000,
    },
];

export default defineConfig({
    testDir: "./e2e",
    // Dev server vừa bật còn đang biên dịch: lần mở trang đầu có thể mất hơn 30 giây
    timeout: 60_000,
    // Trình duyệt test vẽ bằng CPU: chạy nhiều quá thì cả API cũng chờ, một lần đăng nhập mất 8 giây thay vì 0,15
    workers: process.env.CI ? 1 : 2,
    expect: { timeout: 10_000 },
    fullyParallel: false,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
    use: {
        baseURL,
        trace: "retain-on-failure",
        screenshot: "only-on-failure",
    },
    projects: [
        { name: "chromium", use: { ...devices["Desktop Chrome"] } },
        { name: "mobile", use: { ...devices["Pixel 7"] } },
    ],
    webServer: process.env.E2E_BASE_URL
        ? undefined
        : onBuild
          ? buildServers
          : {
                command: "npm run dev",
                url: `${baseURL}/api/health`,
                reuseExistingServer: !process.env.CI,
                timeout: 120_000,
            },
});
