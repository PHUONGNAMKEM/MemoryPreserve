import { FRAME_PRESET_IDS, FRAME_PRESETS, type FrameConfig } from "@memory/shared";
import { expect, test, type Page } from "@playwright/test";
import { card, openWall } from "./frames.mock";

// Cổng 3: vẽ mọi mẫu khung trên Tường với API giả.

const everyPreset = FRAME_PRESET_IDS.map((preset, index) => card(index, { v: 1, preset }, preset));

/** Độ dày thật của viền ở bốn cạnh và cỡ của cả khung */
const measure = (page: Page) =>
    page.locator(".mf").evaluateAll(frames =>
        frames.map(frame => {
            const [outer, border, mat] = [frame, frame.querySelector(".mf-border")!, frame.querySelector(".mf-mat")!].map(element =>
                element.getBoundingClientRect(),
            ) as [DOMRect, DOMRect, DOMRect];
            const round = (value: number) => Math.round(value * 100) / 100;
            return {
                sides: [mat.left - border.left, mat.top - border.top, border.right - mat.right, border.bottom - mat.bottom].map(round),
                size: [outer.width, outer.height].map(value => Math.round(value * 10) / 10),
            };
        }),
    );

test("mọi mẫu: viền dày như nhau, khung cao như nhau, trang không tràn ngang", async ({ page }, { project }) => {
    await openWall(page, everyPreset);
    const width = project.name === "mobile" ? 5 : 6;
    const results = await measure(page);
    for (const [index, { sides, size }] of results.entries()) {
        expect(sides, FRAME_PRESET_IDS[index]).toEqual([width, width, width, width]);
        expect(size, FRAME_PRESET_IDS[index]).toEqual(results[0]!.size);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

test("viền tự chỉnh cũng dày như mẫu", async ({ page }, { project }) => {
    const custom: FrameConfig[] = [
        { v: 1, preset: "thin", border: { kind: "solid", color: "#336699" } },
        { v: 1, preset: "stamp", border: { kind: "double", color: "#336699", color2: "#ffffff" }, mat: "black" },
        { v: 1, preset: "pixel", border: { kind: "gradient", colors: ["#ff0000", "#0000ff"], angle: 30, spin: true }, mat: "polaroid" },
        { v: 1, preset: "thin", border: { kind: "texture", mediaId: "photo1".padEnd(24, "0") }, glow: "strong", corner: "soft" },
    ];
    await openWall(
        page,
        custom.map((frame, index) => card(index, frame, `Tự chỉnh ${index}`)),
    );
    const width = project.name === "mobile" ? 5 : 6;
    for (const { sides } of await measure(page)) expect(sides).toEqual([width, width, width, width]);
});

/** Mọi chuyển động của khung, kể cả đang tạm dừng ngoài màn hình */
const motions = (page: Page) =>
    page.evaluate(() => document.getAnimations().filter(motion => (motion as CSSAnimation).animationName?.startsWith("mf-")).length);

test("giảm chuyển động (Cài đặt hoặc hệ điều hành): không khung nào chuyển động", async ({ page }) => {
    await openWall(page, everyPreset);
    await expect.poll(() => motions(page)).toBeGreaterThan(0);
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(await motions(page)).toBe(0);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.unrouteAll();
    await openWall(page, everyPreset, { reduceMotion: true });
    await expect(page.locator("html")).toHaveAttribute("data-reduce-motion", "");
    expect(await motions(page)).toBe(0);
});

test("khung ngoài màn hình thì dừng, cuộn tới thì chạy", async ({ page }) => {
    const items = Array.from({ length: 60 }, (_, index) => card(index, { v: 1, preset: "christmas" }, `Tuyết ${index}`));
    await openWall(page, items);
    const last = page.locator(".mf").last();
    await expect(last).toHaveAttribute("data-paused", "");
    await last.scrollIntoViewIfNeeded();
    await expect(last).not.toHaveAttribute("data-paused");
    await expect(page.locator(".mf").first()).toHaveAttribute("data-paused", "");
});

test("60 khung động, cuộn 10 giây: không tác vụ nào chiếm luồng chính quá 100 ms", async ({ page }, testInfo) => {
    const animated = FRAME_PRESET_IDS.filter(id => FRAME_PRESETS[id].animated);
    const items = Array.from({ length: 60 }, (_, index) =>
        card(index, { v: 1, preset: animated[index % animated.length]! }, `Động ${index}`),
    );
    await openWall(page, items);
    await page.waitForLoadState("networkidle");
    const { longest, fps } = await page.evaluate(async () => {
        let longest = 0;
        let frames = 0;
        const observer = new PerformanceObserver(list => {
            for (const entry of list.getEntries()) longest = Math.max(longest, entry.duration);
        });
        observer.observe({ type: "longtask" });
        const bottom = document.documentElement.scrollHeight - innerHeight;
        const start = performance.now();
        for (let now = start; now - start < 10_000; now = await new Promise<number>(resolve => requestAnimationFrame(resolve))) {
            const progress = (now - start) / 10_000;
            scrollTo(0, bottom * Math.abs(Math.sin(progress * Math.PI * 2))); // xuống, lên, xuống, lên
            frames++;
        }
        observer.disconnect();
        return { longest, fps: frames / 10 };
    });
    // Số khung hình phụ thuộc máy chạy test nên chỉ ghi lại, không đặt ngưỡng
    testInfo.annotations.push({ type: "perf", description: `fps ${fps.toFixed(0)}, tác vụ dài nhất ${longest.toFixed(0)} ms` });
    // eslint-disable-next-line no-console -- con số cần đọc được trong log của CI
    console.log(`[perf ${testInfo.project.name}] ${fps.toFixed(0)} fps, longest task ${longest.toFixed(0)} ms`);
    expect(longest).toBeLessThan(100);
});
