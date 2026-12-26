import { defineConfig, devices } from "@playwright/test";

/**
 * E2E chạy trên `npm run dev` (web 5173 + api 3003, DB `memory` ở máy, NODE_ENV=development để có dev-login).
 * Ở máy: dùng lại dev server đang chạy nếu có. CI: tự khởi động.
 * Đặt E2E_BASE_URL để chạy vào một server khác đã bật sẵn.
 */
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:5173";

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
        : {
              command: "npm run dev",
              url: `${baseURL}/api/health`,
              reuseExistingServer: !process.env.CI,
              timeout: 120_000,
          },
});
