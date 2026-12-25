import { expect, test } from "@playwright/test";

// Cổng 1 [E2E]: dev-login → Cài đặt → đổi ngôn ngữ (lưu vào tài khoản) → đăng xuất.
// Cuối test tự xoá tài khoản vừa tạo để không để rác trong DB `memory` ở máy.
test("đăng nhập, đổi ngôn ngữ trong Cài đặt, đăng xuất, đăng nhập lại vẫn giữ ngôn ngữ", async ({ page }, testInfo) => {
    const email = `e2e-${testInfo.project.name}-${Date.now()}@example.com`;
    const consoleErrors: string[] = [];
    page.on("console", message => {
        if (message.type() === "error") consoleErrors.push(message.text());
    });

    // Trang cần đăng nhập → chuyển về /login kèm đường quay lại
    await page.goto("/settings");
    await expect(page).toHaveURL(/\/login\?redirect=%2Fsettings$/);
    await expect(page.getByRole("heading", { level: 1, name: "Đăng nhập" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Tiếp tục với Google" })).toBeVisible();

    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByRole("heading", { level: 1, name: "Cài đặt" })).toBeVisible();

    // Đổi ngôn ngữ: giao diện đổi ngay
    await page.getByText("English", { exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();

    // Xoá lựa chọn trên máy rồi tải lại: vẫn tiếng Anh vì đã lưu trong tài khoản
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();

    // Đăng xuất qua menu tài khoản
    await page.getByRole("button", { name: /account$/ }).click();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("banner").getByRole("link", { name: "Sign in" })).toBeVisible();

    // Đăng nhập lại cùng email → về Cài đặt, xoá tài khoản test
    await page.goto("/login?redirect=%2Fsettings");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
    await page.getByLabel("Type DELETE to confirm").fill("DELETE");
    await page.getByRole("button", { name: "Delete permanently" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("banner").getByRole("link", { name: "Sign in" })).toBeVisible();

    // Chỉ chấp nhận lỗi 401 của /api/me khi chưa đăng nhập (trình duyệt tự ghi ra console)
    expect(consoleErrors.filter(text => !text.includes("401"))).toEqual([]);
});
