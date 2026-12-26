import { expect, test, type Page } from "@playwright/test";

// Cổng 2 [E2E]: tạo kỷ niệm (ảnh cắt 4:5, chữ định dạng, ảnh trong bài) → Tường → sửa → yêu thích → tìm → xoá → khôi phục → xoá hẳn.
// Cuối test tự xoá tài khoản vừa tạo, kéo theo mọi ảnh.

/** Vẽ ảnh PNG ngay trong trình duyệt, khỏi giữ file ảnh mẫu trong repo */
async function makePng(page: Page, width: number, height: number, color: string) {
    const base64 = await page.evaluate(
        ([w, h, fill]) => {
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const context = canvas.getContext("2d")!;
            context.fillStyle = fill;
            context.fillRect(0, 0, w, h);
            context.fillStyle = "#ffffff";
            context.fillRect(w * 0.3, h * 0.3, w * 0.4, h * 0.4);
            return canvas.toDataURL("image/png").split(",")[1]!;
        },
        [width, height, color] as const,
    );
    return { name: "anh.png", mimeType: "image/png", buffer: Buffer.from(base64, "base64") };
}

/** Ảnh đã tải xong thật (không phải ô ảnh hỏng) */
const naturalSize = (page: Page, selector: string) =>
    page.locator(selector).evaluate((img: HTMLImageElement) => ({ width: img.naturalWidth, height: img.naturalHeight }));

test("vòng đời một kỷ niệm", async ({ page }, testInfo) => {
    test.setTimeout(240_000);
    const email = `e2e-mem-${testInfo.project.name}-${Date.now()}@example.com`;
    const problems: string[] = [];
    page.on("console", message => {
        if (message.type() === "error") problems.push(message.text());
    });
    page.on("pageerror", error => problems.push(String(error)));

    await page.goto("/");
    await page.getByRole("link", { name: "Bắt đầu lưu kỷ niệm" }).click();
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/wall$/);
    await page.getByRole("link", { name: "Thêm kỷ niệm đầu tiên" }).click();

    // Ảnh đại diện: ảnh ngang, cắt thành 4:5
    await page.getByLabel("Ảnh đại diện").setInputFiles(await makePng(page, 1600, 1000, "#2f6f9f"));
    const cropArea = page.getByLabel(/^Vùng cắt ảnh/);
    await expect(cropArea).toBeVisible();
    // Mở ra là kéo được cả ngang lẫn dọc, không phải phóng to trước
    const photoBox = async () => (await page.locator(".reactEasyCrop_Image").boundingBox())!;
    const box = (await cropArea.boundingBox())!;
    const before = await photoBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 25, box.y + box.height / 2 + 25, { steps: 5 });
    await page.mouse.up();
    await expect.poll(async () => (await photoBox()).x - before.x).toBeGreaterThan(15);
    expect((await photoBox()).y - before.y).toBeGreaterThan(15);
    await page.getByLabel("Phóng to").fill("1.5");
    await page.getByRole("button", { name: "Dùng ảnh này" }).click();
    await expect(page.getByRole("button", { name: "Đổi ảnh" })).toBeVisible({ timeout: 60_000 });
    // Cắt lại: mở đúng ảnh gốc và mức phóng cũ
    await page.getByRole("button", { name: "Cắt lại" }).click();
    await expect(page.getByLabel("Phóng to")).toHaveValue("1.5");
    await page.getByRole("button", { name: "Huỷ" }).first().click();

    await page.getByLabel(/^Tên kỷ niệm/).fill("Đà Lạt mùa mưa");
    await page.getByLabel("Danh mục").selectOption("TRAVEL");
    await page.getByLabel("Ngày kỷ niệm").fill("2024-07-15");
    await page.getByLabel(/^Tag/).fill("bạn bè");
    await page.getByLabel(/^Tag/).press("Enter");

    // Nội dung: gõ, chọn hết, đậm + Poppins + màu
    const story = page.getByRole("textbox", { name: "Câu chuyện" });
    await story.click();
    await page.keyboard.type("Mưa cả tuần mà vẫn vui");
    await page.keyboard.press("ControlOrMeta+a");
    await page.getByRole("button", { name: "Đậm", exact: true }).click();
    await page.getByLabel("Phông chữ").selectOption("Poppins");
    await page.getByRole("button", { name: "Màu chữ" }).click();
    await page.getByRole("button", { name: "#2f9e44" }).click();
    await story.press("ControlOrMeta+End");
    await page
        .getByTestId("editor-image-input")
        .setInputFiles([await makePng(page, 2400, 1200, "#9f5f2f"), await makePng(page, 900, 600, "#5f2f9f")]);
    await expect(story.locator("img")).toHaveCount(2, { timeout: 90_000 });
    // Gõ tiếp ngay sau ảnh: ảnh không bị thay mất
    await page.keyboard.type("Hẹn năm sau");
    await expect(story.locator("img")).toHaveCount(2);

    // Tải lại giữa chừng: nháp còn nguyên
    await page.waitForTimeout(600);
    await page.reload();
    await expect(page.getByText("Đã mở lại bản nháp bạn viết dở.")).toBeVisible();
    await expect(page.getByLabel(/^Tên kỷ niệm/)).toHaveValue("Đà Lạt mùa mưa");
    await page.getByRole("button", { name: "Lưu kỷ niệm" }).click();

    // Trang chi tiết: định dạng còn đủ, ảnh tải được, đúng tỉ lệ
    await expect(page).toHaveURL(/\/m\/[a-z0-9]+$/);
    await expect(page.getByRole("heading", { level: 1, name: "Đà Lạt mùa mưa" })).toBeVisible();
    const strong = page.locator(".rich-text strong").first();
    await expect(strong).toHaveText("Mưa cả tuần mà vẫn vui");
    await expect(strong).toHaveCSS("font-family", /Poppins/);
    await expect(strong).toHaveCSS("color", "rgb(47, 158, 68)");
    await expect(page.locator(".frame-thin img")).toHaveCSS("opacity", "1");
    const cover = await naturalSize(page, ".frame-thin img");
    expect(cover.width / cover.height).toBeCloseTo(0.8, 2);
    await expect(page.locator(".rich-text img")).toHaveCount(2);
    await expect(page.locator(".rich-text")).toContainText("Hẹn năm sau");
    await expect.poll(async () => (await naturalSize(page, ".rich-text img >> nth=0")).width).toBe(960);
    const detailUrl = page.url();

    // Sửa tên
    await page.getByRole("link", { name: "Sửa" }).click();
    await page.getByLabel(/^Tên kỷ niệm/).fill("Đà Lạt 2024");
    await page.getByRole("button", { name: "Lưu kỷ niệm" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Đà Lạt 2024" })).toBeVisible();

    // Tường: yêu thích, tìm không dấu
    await page.getByRole("link", { name: "Về Tường" }).click();
    await page.getByRole("button", { name: "Đánh dấu yêu thích" }).click();
    await expect(page.getByRole("button", { name: "Bỏ yêu thích" })).toBeVisible();
    await page.getByRole("button", { name: "Yêu thích", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Đà Lạt 2024" })).toBeVisible();
    await page.getByRole("searchbox").fill("da lat");
    await expect(page).toHaveURL(/q=da(\+|%20)lat/);
    await expect(page.getByRole("heading", { name: "Đà Lạt 2024" })).toBeVisible();
    await page.getByRole("searchbox").fill("nha trang");
    await expect(page.getByText("Không có kỷ niệm nào khớp.")).toBeVisible();

    // Trang không tràn ngang (điện thoại)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

    // Xoá → hoàn tác
    await page.goto(detailUrl);
    await page.getByRole("button", { name: "Xoá" }).click();
    await expect(page.getByText("Đã chuyển vào thùng rác.")).toBeVisible();
    await page.getByRole("button", { name: "Hoàn tác" }).click();
    await expect(page.getByRole("heading", { name: "Đà Lạt 2024" })).toBeVisible();

    // Xoá → thùng rác → xoá hẳn
    await page.goto(detailUrl);
    await page.getByRole("button", { name: "Xoá" }).click();
    await expect(page.getByText("Đã chuyển vào thùng rác.")).toBeVisible();
    await page.getByRole("button", { name: /^Tài khoản của/ }).click();
    await page.getByRole("link", { name: "Thùng rác" }).click();
    await expect(page.getByText("Còn 30 ngày")).toBeVisible();
    await page.getByRole("button", { name: "Xoá hẳn" }).click();
    await page.getByRole("button", { name: "Xoá hẳn" }).click();
    await expect(page.getByText("Thùng rác trống.")).toBeVisible();

    // Dọn tài khoản test
    await page.goto("/settings");
    await page.getByLabel("Gõ XOA để xác nhận").fill("XOA");
    await page.getByRole("button", { name: "Xoá vĩnh viễn" }).click();
    await expect(page).toHaveURL(/\/$/);

    expect(problems.filter(text => !text.includes("401"))).toEqual([]);
});
