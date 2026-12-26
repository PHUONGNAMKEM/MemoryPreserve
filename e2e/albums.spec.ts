import { expect, test, type Locator, type Page } from "@playwright/test";
import { deleteAccount, makePng, signIn } from "./helpers";

// Cổng 4 [E2E]: chọn trên Tường → album mới → kéo thả (chuột hoặc chạm, và bàn phím) → tải lại vẫn đúng thứ tự
// → bìa → thùng rác và khôi phục về đúng chỗ → xoá album.

const UPLOAD = { timeout: 90_000 };

async function addMemory(page: Page, title: string, color: string) {
    await page.goto("/memories/new");
    await page.getByLabel("Ảnh đại diện").setInputFiles(await makePng(page, 800, 1000, color));
    await expect(page.getByRole("button", { name: "Dùng ảnh này" })).toBeEnabled();
    await page.getByLabel(/^Tên kỷ niệm/).fill(title);
    await page.getByRole("button", { name: "Lưu kỷ niệm" }).click();
    await expect(page).toHaveURL(/\/m\/(?!emories)[a-z0-9]+$/, UPLOAD);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
}

const centerOf = async (locator: Locator) => {
    await locator.scrollIntoViewIfNeeded();
    const box = (await locator.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** Kéo bằng chuột; trên điện thoại thì giữ một nhịp rồi kéo bằng ngón tay (sự kiện chạm thật qua CDP) */
async function drag(page: Page, from: Locator, to: Locator, touch: boolean) {
    const target = await centerOf(to);
    const start = await centerOf(from);
    const steps = 8;
    const at = (step: number) => ({
        x: start.x + ((target.x - start.x) * step) / steps,
        y: start.y + ((target.y - start.y) * step) / steps,
    });
    if (!touch) {
        await page.mouse.move(start.x, start.y);
        await page.mouse.down();
        for (let step = 1; step <= steps; step++) await page.mouse.move(at(step).x, at(step).y);
        await page.waitForTimeout(100);
        await page.mouse.up();
        return;
    }
    const cdp = await page.context().newCDPSession(page);
    const send = (type: "touchStart" | "touchMove" | "touchEnd", points: { x: number; y: number }[]) =>
        cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
    await send("touchStart", [start]);
    await page.waitForTimeout(350);
    for (let step = 1; step <= steps; step++) await send("touchMove", [at(step)]);
    await page.waitForTimeout(100);
    await send("touchEnd", []);
}

test("album từ đầu tới cuối", async ({ page }, testInfo) => {
    test.setTimeout(300_000);
    const mobile = testInfo.project.name !== "chromium";
    const problems: string[] = [];
    page.on("console", message => {
        if (message.type() === "error") problems.push(message.text());
    });
    page.on("pageerror", error => problems.push(String(error)));

    await signIn(page, `e2e-album-${testInfo.project.name}-${Date.now()}@example.com`);
    await addMemory(page, "Một", "#2f6f9f");
    await addMemory(page, "Hai", "#9f5f2f");
    await addMemory(page, "Ba", "#2f9f5f");

    // Tường: chọn hai kỷ niệm, tạo album mới
    await page.goto("/wall");
    await page.getByRole("button", { name: "Chọn nhiều" }).click();
    await page.getByRole("checkbox", { name: "Chọn Một" }).check();
    await page.getByRole("checkbox", { name: "Chọn Hai" }).check();
    await page.getByRole("button", { name: "Thêm vào album" }).click();
    await page.getByLabel("Album mới").fill("Đà Lạt");
    await page.getByRole("button", { name: "Tạo và thêm" }).click();
    await expect(page.getByText("Đã thêm 2 kỷ niệm vào album “Đà Lạt”.")).toBeVisible();
    await page.getByRole("link", { name: "Mở album" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Đà Lạt" })).toBeVisible();

    // Từ album quay sang Tường để thêm nữa; chọn cả cái đã có thì không thành hai bản
    await page.getByRole("link", { name: "Thêm từ Tường" }).click();
    await page.getByRole("button", { name: "Chọn hết đang hiện" }).click();
    await page.getByRole("button", { name: "Thêm vào “Đà Lạt”" }).click();
    await expect(page.getByText("Đã thêm 1 kỷ niệm vào album “Đà Lạt”.")).toBeVisible();
    await page.getByRole("link", { name: "Mở album" }).click();
    const main = page.getByRole("main");
    await expect(main.getByText("3 kỷ niệm")).toBeVisible();
    const titles = () => main.locator("li h3").allTextContents();
    const [first = "", second = "", third = ""] = await titles();
    expect([first, second, third].sort()).toEqual(["Ba", "Hai", "Một"]);

    // Kéo ảnh đầu xuống cuối
    await page.getByRole("button", { name: "Sắp xếp" }).click();
    const photo = (title: string) => main.locator("[aria-roledescription]").and(page.getByLabel(title, { exact: true }));
    const order = () =>
        main.locator("[aria-roledescription]").evaluateAll(nodes => nodes.map(node => node.getAttribute("aria-label") ?? ""));
    const saved = () => page.waitForResponse(res => res.url().endsWith("/order") && res.request().method() === "PUT" && res.ok());
    let done = saved();
    await drag(page, photo(first), photo(third), mobile);
    await done;
    await expect.poll(order).toEqual([second, third, first]);

    // Bàn phím: nhấc ảnh đầu, sang phải một ô, thả
    done = saved();
    await photo(second).focus();
    await page.keyboard.press("Space");
    await page.waitForTimeout(150);
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(300);
    await page.keyboard.press("Space");
    await done;
    await expect.poll(order).toEqual([third, second, first]);

    // Đặt bìa rồi tải lại: thứ tự và bìa vẫn đúng
    await page.getByRole("button", { name: `Đặt ${second} làm ảnh bìa` }).click();
    await expect(page.getByRole("button", { name: `Đặt ${third} làm ảnh bìa` })).toBeVisible();
    await page.reload();
    await expect(main.locator("li h3")).toHaveText([third, second, first]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

    // Kỷ niệm ở giữa vào thùng rác thì ẩn, hoàn tác thì về đúng chỗ
    await page.getByRole("link", { name: second, exact: true }).click();
    await expect(page.getByRole("link", { name: "Về album “Đà Lạt”" })).toBeVisible();
    await page.getByRole("button", { name: "Xoá", exact: true }).click();
    await expect(page.getByText("Đã chuyển vào thùng rác.")).toBeVisible();
    const albumUrl = await page.evaluate(async () => {
        const { items } = (await (await fetch("/api/albums")).json()) as { items: { id: string; count: number }[] };
        return `/albums/${items[0]!.id}`;
    });
    await page.goto(albumUrl);
    await expect(main.locator("li h3")).toHaveText([third, first]);
    await page.goto("/trash");
    await page.getByRole("button", { name: "Khôi phục" }).click();
    await expect(page.getByText("Thùng rác trống.")).toBeVisible();
    await page.goto(albumUrl);
    await expect(main.locator("li h3")).toHaveText([third, second, first]);

    // Xoá album: kỷ niệm còn nguyên trên Tường
    await page.getByRole("button", { name: "Xoá album" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Xoá album" }).click();
    await expect(page.getByRole("heading", { name: "Chưa có album nào" })).toBeVisible();
    await page.goto("/wall");
    await expect(main.locator("li h3")).toHaveCount(3);

    await deleteAccount(page);
    expect(problems.filter(text => !text.includes("401"))).toEqual([]);
});
