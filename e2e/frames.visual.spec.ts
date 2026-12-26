import { existsSync } from "node:fs";
import { FRAME_PRESET_IDS } from "@memory/shared";
import { expect, test } from "@playwright/test";
import { card, openWall } from "./frames.mock";

// Cổng 3 [visual]: mỗi mẫu khung một ảnh, so với ảnh gốc đã duyệt.
// Ảnh gốc tạo trên Linux của CI vì chữ và khử răng cưa trên Windows khác. Chưa có ảnh gốc thì CI xuất ra artifact
// `frames-baseline`; duyệt xong thì chép vào e2e/frames.visual.spec.ts-snapshots/ rồi commit.

const creating = process.env.FRAMES_BASELINE === "1";

test.beforeEach(({ browserName }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium" || browserName !== "chromium", "Chỉ cần một cỡ màn hình");
});

for (const [index, preset] of FRAME_PRESET_IDS.entries()) {
    test(`khung ${preset}`, async ({ page }, testInfo) => {
        test.skip(process.platform !== "linux", "Ảnh gốc chỉ dùng trên Linux");
        test.skip(!creating && !existsSync(testInfo.snapshotPath(`${preset}.png`)), "Chưa có ảnh gốc");
        await page.emulateMedia({ reducedMotion: "reduce" });
        await openWall(page, [card(index, { v: 1, preset }, "Đà Lạt mùa mưa")]);
        await expect(page.locator(".mf-photo img")).toHaveCSS("opacity", "1");
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator("li article")).toHaveScreenshot(`${preset}.png`, { maxDiffPixelRatio: 0.01 });
    });
}
