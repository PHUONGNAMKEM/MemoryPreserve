import { expect, test, type Page } from "@playwright/test";
import { deleteAccount, makePng, signIn } from "./helpers";

// Cổng 3 [E2E]: chỉnh khung với API và kho ảnh thật: khung trong form → hoa văn tự tải → mẫu của tôi, khung mặc định
// → đổi khung hàng loạt trên Tường → xoá hoa văn đang dùng.

const UPLOAD = { timeout: 90_000 };

async function addMemory(page: Page, title: string, color: string) {
    await page.goto("/memories/new");
    await page.getByLabel("Ảnh đại diện").setInputFiles(await makePng(page, 1000, 1250, color));
    await page.getByRole("button", { name: "Dùng ảnh này" }).click();
    await expect(page.getByRole("button", { name: "Đổi ảnh" })).toBeVisible(UPLOAD);
    await page.getByLabel(/^Tên kỷ niệm/).fill(title);
}

test("chỉnh khung từ đầu tới cuối", async ({ page }, testInfo) => {
    test.setTimeout(300_000);
    const problems: string[] = [];
    page.on("console", message => {
        if (message.type() === "error") problems.push(message.text());
    });
    page.on("pageerror", error => problems.push(String(error)));
    page.on("dialog", dialog => void dialog.accept());

    await signIn(page, `e2e-frame-${testInfo.project.name}-${Date.now()}@example.com`);
    const editor = page.getByRole("dialog", { name: "Khung kỷ niệm" });
    const preview = page.getByTestId("frame-preview").locator(".mf");
    const frame = page.locator("article .mf").first();

    // Form: chọn mẫu bằng bàn phím rồi lưu cùng kỷ niệm
    await addMemory(page, "Chuyến tàu đêm", "#2f6f9f");
    await page.getByRole("button", { name: "Đổi khung" }).click();
    await editor.getByRole("radio", { name: "Nét mảnh" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(preview).toHaveAttribute("data-border", "gallery");
    await editor.getByRole("button", { name: "Dùng khung này" }).click();
    await expect(editor).toBeHidden();
    await expect(page.getByRole("button", { name: "Đổi khung" })).toBeFocused();
    await page.getByRole("button", { name: "Lưu kỷ niệm" }).click();
    await expect(page).toHaveURL(/\/m\/[a-z0-9]+$/);
    await expect(frame).toHaveAttribute("data-border", "gallery");

    // Trang chi tiết: tải hoa văn làm viền, thêm hiệu ứng, lưu thành mẫu và đặt mặc định
    await page.getByRole("button", { name: "Đổi khung" }).click();
    await editor.getByRole("tab", { name: "Viền" }).click();
    await editor.locator('input[type="file"]').setInputFiles(await makePng(page, 300, 300, "#9f5f2f"));
    await expect(preview).toHaveAttribute("data-border", "c-texture", UPLOAD);
    await editor.getByRole("tab", { name: "Hiệu ứng" }).click();
    await editor.getByText("Đom đóm", { exact: true }).click();
    await editor.getByRole("tab", { name: "Mẫu của tôi" }).click();
    await editor.getByLabel("Tên mẫu").fill("Đêm hè");
    await editor.getByRole("button", { name: "Lưu thành mẫu" }).click();
    await expect(editor.getByRole("button", { name: "Đêm hè", exact: true })).toBeVisible();
    await editor.getByRole("button", { name: "Đặt khung đang chỉnh làm mặc định" }).click();
    await expect(editor.getByRole("button", { name: "Bỏ khung mặc định" })).toBeVisible();
    await editor.getByRole("button", { name: "Dùng khung này" }).click();
    await expect(editor).toBeHidden();
    await expect(frame).toHaveAttribute("data-border", "c-texture");
    await page.reload();
    await expect(frame).toHaveAttribute("data-border", "c-texture");
    const detailUrl = page.url();

    // Kỷ niệm mới mở sẵn khung mặc định
    await addMemory(page, "Sân ga", "#5f2f9f");
    await expect(page.locator("form .mf").first()).toHaveAttribute("data-border", "c-texture");
    await page.getByRole("button", { name: "Lưu kỷ niệm" }).click();
    await expect(page).toHaveURL(/\/m\/[a-z0-9]+$/);

    // Tường: đổi khung cả hai kỷ niệm cùng lúc
    await page.goto("/wall");
    await page.getByRole("button", { name: "Chọn nhiều" }).click();
    await page.getByRole("checkbox", { name: "Chọn Sân ga" }).check();
    await page.getByRole("button", { name: "Chọn hết đang hiện" }).click();
    await page.getByRole("button", { name: "Đổi khung" }).click();
    await editor.getByText("Hoàng hôn", { exact: true }).click();
    await editor.getByRole("button", { name: "Đổi khung 2 kỷ niệm" }).click();
    await expect(page.getByText("Đã đổi khung cho 2 kỷ niệm.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Chọn nhiều" })).toBeFocused();
    await expect(page.locator('.mf[data-border="sunset"]')).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

    // Dùng lại mẫu đã lưu, rồi xoá hoa văn của nó: khung còn nguyên, viền về theo mẫu gốc
    await page.goto(detailUrl);
    await page.getByRole("button", { name: "Đổi khung" }).click();
    await editor.getByRole("tab", { name: "Mẫu của tôi" }).click();
    await editor.getByRole("button", { name: "Đêm hè", exact: true }).click();
    await editor.getByRole("button", { name: "Dùng khung này" }).click();
    await expect(frame).toHaveAttribute("data-border", "c-texture");
    await page.getByRole("button", { name: "Đổi khung" }).click();
    await editor.getByRole("tab", { name: "Viền" }).click();
    await editor.getByRole("button", { name: "Xoá hoa văn 1" }).click();
    await expect(preview).toHaveAttribute("data-border", "gallery");
    await page.keyboard.press("Escape");
    await expect(editor).toBeHidden();
    await expect(page.getByRole("button", { name: "Đổi khung" })).toBeFocused();
    await expect(frame).toHaveAttribute("data-border", "gallery");
    await expect(frame.locator('.mf-p[data-kind="fireflies"]').first()).toBeAttached();

    await deleteAccount(page);
    expect(problems.filter(text => !text.includes("401"))).toEqual([]);
});
