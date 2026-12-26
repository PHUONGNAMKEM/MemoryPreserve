import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";
import { deleteAccount, makePng, signIn } from "./helpers";

// Cổng 4 [E2E]: tải toàn bộ dữ liệu, giải nén, mở index.html bằng file:// xem được đủ ảnh khi không có mạng.

/** Đọc ZIP theo mục lục ở cuối file. client-zip không nén nên lấy thẳng nội dung. */
function unzip(zip: Buffer): Map<string, Buffer> {
    const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
    const files = new Map<string, Buffer>();
    let entry = zip.readUInt32LE(end + 16);
    for (let count = zip.readUInt16LE(end + 10); count > 0; count--) {
        expect(zip.readUInt16LE(entry + 10), "không nén").toBe(0);
        const size = zip.readUInt32LE(entry + 24);
        const nameLength = zip.readUInt16LE(entry + 28);
        const local = zip.readUInt32LE(entry + 42);
        const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
        files.set(zip.toString("utf8", entry + 46, entry + 46 + nameLength), zip.subarray(start, start + size));
        entry += 46 + nameLength + zip.readUInt16LE(entry + 30) + zip.readUInt16LE(entry + 32);
    }
    return files;
}

test("tải dữ liệu của tôi: ZIP mở được khi không có mạng", async ({ page, context }, testInfo) => {
    test.setTimeout(300_000);
    await signIn(page, `e2e-data-${testInfo.project.name}-${Date.now()}@example.com`);

    await page.goto("/memories/new");
    await page.getByLabel("Ảnh đại diện").setInputFiles(await makePng(page, 800, 1000, "#2f6f9f"));
    await expect(page.getByRole("button", { name: "Dùng ảnh này" })).toBeEnabled();
    await page.getByLabel(/^Tên kỷ niệm/).fill("Đà Lạt <mùa mưa>");
    await page.getByLabel("Ngày kỷ niệm").fill("2024-07-15");
    const story = page.getByRole("textbox", { name: "Câu chuyện" });
    await story.click();
    await page.keyboard.type("Mưa cả tuần");
    await page.getByTestId("editor-image-input").setInputFiles([await makePng(page, 900, 600, "#9f5f2f")]);
    await expect(story.locator("img")).toHaveCount(1, { timeout: 90_000 });
    await page.getByRole("button", { name: "Lưu kỷ niệm" }).click();
    await expect(page).toHaveURL(/\/m\/(?!emories)[a-z0-9]+$/, { timeout: 90_000 });

    await page.goto("/settings");
    // Huỷ giữa chừng thì quay về nút ban đầu, không có file nào
    let release = () => {};
    const held = new Promise<void>(resolve => (release = resolve));
    await page.route("**/media/**", async route => {
        await held;
        await route.abort();
    });
    await page.getByRole("button", { name: "Tải về" }).click();
    await expect(page.getByRole("progressbar", { name: "Đang đóng gói dữ liệu" })).toBeVisible();
    await page.getByRole("button", { name: "Huỷ" }).click();
    await expect(page.getByRole("button", { name: "Tải về" })).toBeVisible();
    release();
    await page.unrouteAll({ behavior: "wait" });

    const downloading = page.waitForEvent("download", { timeout: 90_000 });
    await page.getByRole("button", { name: "Tải về" }).click();
    const download = await downloading;
    expect(download.suggestedFilename()).toMatch(/^memory-\d{4}-\d{2}-\d{2}\.zip$/);
    await expect(page.getByText("Xong rồi, file ZIP nằm trong thư mục tải về.")).toBeVisible();

    const files = unzip(readFileSync(await download.path()));
    expect([...files.keys()].sort()).toEqual([
        "images/2024-07-15-da-lat-mua-mua-story.webp",
        "images/2024-07-15-da-lat-mua-mua.webp",
        "index.html",
        "memories.json",
    ]);
    const data = JSON.parse(files.get("memories.json")!.toString("utf8")) as { memories: { title: string }[]; media: { file: string }[] };
    expect(data.memories[0]!.title).toBe("Đà Lạt <mùa mưa>");
    for (const { file } of data.media) expect(files.has(file)).toBe(true);

    const folder = testInfo.outputPath("zip");
    for (const [name, content] of files) {
        const path = join(folder, name);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, content);
    }
    const offline = await context.newPage();
    const outside: string[] = [];
    offline.on("request", request => {
        if (!request.url().startsWith("file:")) outside.push(request.url());
    });
    await offline.goto(pathToFileURL(join(folder, "index.html")).href);
    await expect(offline.getByRole("heading", { level: 3, name: "Đà Lạt <mùa mưa>" })).toBeVisible();
    await expect(offline.locator(".story")).toContainText("Mưa cả tuần");
    await expect(offline.locator("img")).toHaveCount(3);
    for (const image of await offline.locator("img").all()) {
        await image.scrollIntoViewIfNeeded();
        await expect.poll(() => image.evaluate(element => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    }
    expect(outside).toEqual([]);
    await offline.screenshot({ path: testInfo.outputPath("offline.png"), fullPage: true });
    await offline.close();

    await deleteAccount(page);
});
