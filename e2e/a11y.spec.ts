import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { deleteAccount, makePng, signIn } from "./helpers";

// Cổng 4: axe không có lỗi nghiêm trọng ở cả hai giao diện, trên trang công khai lẫn trang riêng.
// Đi qua gần hết các trang nên kiểm luôn CSP: chỉ có tác dụng trên bản build (test:e2e:build), vì server dev không đặt CSP.

const THEMES = ["night", "light"] as const;

async function check(page: Page, name: string) {
    // Tắt hiệu ứng: axe đo màu giữa lúc chữ đang hiện dần thì báo nhầm
    await page.waitForTimeout(400);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const serious = violations
        .filter(({ impact }) => impact === "serious" || impact === "critical")
        .map(({ id, nodes }) => `${name}: ${id} → ${nodes.map(({ target }) => target.join(" ")).join(" | ")}`);
    expect.soft(serious).toEqual([]);
}

test.use({ reducedMotion: "reduce" });

let blocked: string[] = [];
test.beforeEach(async ({ page }) => {
    blocked = [];
    await page.exposeFunction("reportBlocked", (what: string) => blocked.push(what));
    await page.addInitScript(() => {
        document.addEventListener("securitypolicyviolation", ({ violatedDirective, blockedURI }) => {
            const { reportBlocked } = window as unknown as { reportBlocked: (what: string) => void };
            reportBlocked(`${location.pathname}: ${violatedDirective} ${blockedURI}`);
        });
    });
});
test.afterEach(() => expect(blocked, "CSP chặn").toEqual([]));

for (const theme of THEMES) {
    test(`trang công khai (${theme})`, async ({ page }) => {
        await page.addInitScript(value => localStorage.setItem("memory.theme", value), theme);
        for (const path of ["/", "/donate", "/rules", "/privacy", "/terms", "/data-deletion", "/login", "/khong-co"]) {
            await page.goto(path);
            await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
            await check(page, path);
        }
        const menu = page.getByRole("button", { name: "Mở menu" });
        if (await menu.isVisible()) {
            await menu.click();
            await check(page, "menu điện thoại");
        }
    });
}

test("trang riêng: Tường, chi tiết, trình soạn, trình chỉnh khung, album, cài đặt", async ({ page }, testInfo) => {
    test.setTimeout(300_000);
    await signIn(page, `e2e-a11y-${testInfo.project.name}-${Date.now()}@example.com`);

    await page.goto("/memories/new");
    await page.getByLabel("Ảnh đại diện").setInputFiles(await makePng(page, 800, 1000, "#2f6f9f"));
    await expect(page.getByRole("button", { name: "Dùng ảnh này" })).toBeEnabled();
    await page.getByLabel(/^Tên kỷ niệm/).fill("Hồ Xuân Hương");
    await check(page, "soạn kỷ niệm");
    await page.getByRole("button", { name: "Lưu kỷ niệm" }).click();
    await expect(page).toHaveURL(/\/m\/(?!emories)[a-z0-9]+$/, { timeout: 90_000 });
    await expect(page.getByRole("heading", { level: 1, name: "Hồ Xuân Hương" })).toBeVisible();
    const detail = page.url();
    const album = await page.evaluate(async memoryId => {
        const response = await fetch("/api/albums", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ title: "Đà Lạt", memoryIds: [memoryId] }),
        });
        return `/albums/${((await response.json()) as { id: string }).id}`;
    }, detail.split("/").pop()!);

    for (const theme of THEMES) {
        await page.goto("/settings");
        await page.getByText(theme === "night" ? "Bầu trời đêm" : "Sáng", { exact: true }).click();
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        await check(page, `cài đặt ${theme}`);

        await page.goto("/wall");
        await expect(page.getByRole("link", { name: /Hồ Xuân Hương/ })).toBeVisible();
        await check(page, `tường ${theme}`);
        await page.getByRole("button", { name: "Chọn nhiều" }).click();
        await page.getByRole("checkbox", { name: "Chọn Hồ Xuân Hương" }).check();
        await check(page, `chọn nhiều ${theme}`);

        await page.goto(detail);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await check(page, `chi tiết ${theme}`);
        await page.getByRole("button", { name: "Tải ảnh" }).click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await check(page, `tải ảnh ${theme}`);
        await page.keyboard.press("Escape");
        await page.getByRole("button", { name: "Đổi khung" }).click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await check(page, `chỉnh khung ${theme}`);

        for (const path of ["/albums", album, "/trash"]) {
            await page.goto(path);
            await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
            await check(page, `${path} ${theme}`);
        }
    }
    await deleteAccount(page);
});
