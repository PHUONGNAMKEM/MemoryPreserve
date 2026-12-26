import { defineConfig, devices } from "@playwright/test";

/**
 * E2E chạy trên `npm run dev` (web 5173 + api 3003, DB `memory` ở máy, NODE_ENV=development để có dev-login).
 * Ở máy: dùng lại dev server đang chạy nếu có. CI: tự khởi động.
 */
export default defineConfig({
    testDir: "./e2e",
    fullyParallel: false,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
    use: {
        baseURL: "http://localhost:5173",
        trace: "retain-on-failure",
        screenshot: "only-on-failure",
    },
    projects: [
        { name: "chromium", use: { ...devices["Desktop Chrome"] } },
        { name: "mobile", use: { ...devices["Pixel 7"] } },
    ],
    webServer: {
        command: "npm run dev",
        url: "http://localhost:5173/api/health",
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
    },
});
