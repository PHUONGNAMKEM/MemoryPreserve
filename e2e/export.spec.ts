import { readFileSync } from "node:fs";
import { FRAME_PRESET_IDS, type FrameConfig } from "@memory/shared";
import { expect, test, type Page } from "@playwright/test";
import { openMemory } from "./frames.mock";

// Cổng 4 [E2E]: ảnh PNG tải về 1080 x 1350, giống tờ xem trước ở mọi mẫu khung.

async function download(page: Page) {
    const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Tải PNG" }).click()]);
    return { name: file.suggestedFilename(), png: readFileSync(await file.path()) };
}

/** Cỡ ảnh, độ trong ở góc, và phần trăm điểm ảnh khác tờ xem trước (cùng thu về 360 x 450) */
function compare(page: Page, png: Buffer, preview: Buffer) {
    return page.evaluate(
        async ([a, b]) => {
            const pixels = async (base64: string) => {
                const image = new Image();
                image.src = `data:image/png;base64,${base64}`;
                await image.decode();
                const canvas = document.createElement("canvas");
                canvas.width = 360;
                canvas.height = 450;
                const context = canvas.getContext("2d")!;
                context.imageSmoothingQuality = "high";
                context.drawImage(image, 0, 0, 360, 450);
                return { size: [image.naturalWidth, image.naturalHeight], data: context.getImageData(0, 0, 360, 450).data };
            };
            const [left, right] = [await pixels(a), await pixels(b)];
            let different = 0;
            for (let i = 0; i < left.data.length; i += 4) {
                const gap = [0, 1, 2].reduce((sum, c) => sum + Math.abs(left.data[i + c]! - right.data[i + c]!), 0);
                if (gap > 90) different++;
            }
            return { size: left.size, cornerAlpha: left.data[3], percent: (different / (360 * 450)) * 100 };
        },
        [png.toString("base64"), preview.toString("base64")] as const,
    );
}

test("tải ảnh: mọi mẫu khung đều giống bản xem trước", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "Chỉ cần một cỡ màn hình");
    test.setTimeout(240_000);
    const wrong: string[] = [];
    for (const preset of FRAME_PRESET_IDS) {
        await openMemory(page, { v: 1, preset }, "Đà Lạt mùa mưa");
        await page.getByRole("button", { name: "Tải ảnh" }).click();
        await page.getByLabel("Ghi tên kỷ niệm bên dưới").check();
        const { name, png } = await download(page);
        expect(name).toBe("da-lat-mua-mua.png");
        const { size, percent } = await compare(page, png, await page.locator(".export-stage").screenshot());
        expect(size, preset).toEqual([1080, 1350]);
        if (percent > 2) wrong.push(`${preset} ${percent.toFixed(2)}%`);
    }
    expect(wrong).toEqual([]);
});

test("nền trong suốt, bỏ tên; mở lại vẫn nhớ lựa chọn", async ({ page }) => {
    await openMemory(page, { v: 1, preset: "walnut" }, "Quán gỗ");
    const dialog = page.getByRole("dialog", { name: "Tải ảnh có khung" });
    await page.getByRole("button", { name: "Tải ảnh" }).click();
    await dialog.getByText("Trong suốt", { exact: true }).click();
    await dialog.getByLabel("Ghi tên kỷ niệm bên dưới").uncheck();
    const { png } = await download(page);
    await expect(dialog.getByRole("status")).toHaveText("Xong rồi, ảnh nằm trong thư mục tải về.");
    expect((await compare(page, png, png)).cornerAlpha).toBe(0);
    // Hộp thoại vừa màn hình, nút tải không bị khuất
    await expect(dialog.getByRole("button", { name: "Tải PNG" })).toBeInViewport({ ratio: 1 });

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await page.getByRole("button", { name: "Tải ảnh" }).click();
    await expect(dialog.getByRole("radio", { name: "Trong suốt" })).toBeChecked();
    await expect(dialog.getByLabel("Ghi tên kỷ niệm bên dưới")).not.toBeChecked();
});

const broken: FrameConfig = { v: 1, preset: "thin" };
test("ảnh không tải được thì báo rõ, không tải về ảnh thiếu", async ({ page }) => {
    await openMemory(page, broken, "Mất ảnh");
    await page.route("**/media/*/lg", route => route.fulfill({ status: 502 }));
    let downloads = 0;
    page.on("download", () => downloads++);
    await page.getByRole("button", { name: "Tải ảnh" }).click();
    await page.getByRole("button", { name: "Tải PNG" }).click();
    await expect(page.getByRole("dialog").getByRole("alert")).toContainText("chưa có gì được tải về");
    expect(downloads).toBe(0);
});
