import { readFileSync } from "node:fs";
import { FRAME_PRESET_IDS, type FrameConfig, type Me, type MemoryCard } from "@memory/shared";
import { expect, test, type Page } from "@playwright/test";

// Cổng 3: vẽ mọi mẫu khung trên Tường với API giả, nên không cần DB hay kho ảnh và ảnh chụp lần nào cũng như nhau.

const SCENES = ["travel", "tech", "lesson"].map(name => readFileSync(`apps/web/src/assets/demo/${name}.svg`));

const me: Me = {
    id: "u1",
    displayName: "Khung",
    email: null,
    role: "USER",
    locale: "vi",
    theme: "night",
    reduceMotion: false,
    defaultFrame: null,
    accounts: [],
    avatarUrl: null,
    storage: { usedBytes: 0, quotaBytes: 1 },
    createdAt: "2026-01-01T00:00:00.000Z",
};

const card = (index: number, frame: FrameConfig | null, title: string): MemoryCard => ({
    id: `m${index}`,
    title,
    category: "TRAVEL",
    memoryDate: "2024-07-15",
    isFavorite: false,
    thumbnail: { id: `photo${index}`, width: 960, height: 1200, lqip: "data:," },
    frame,
    createdAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
});

async function openWall(page: Page, items: MemoryCard[], overrides: Partial<Me> = {}) {
    await page.route("**/api/**", route => {
        const { pathname } = new URL(route.request().url());
        const body =
            pathname === "/api/me"
                ? { ...me, ...overrides }
                : pathname === "/api/memories"
                  ? { items, nextCursor: null }
                  : pathname === "/api/memories/years"
                    ? { years: [2024] }
                    : { items: [] };
        return route.fulfill({ json: body });
    });
    await page.route("**/media/**", route => {
        const index = Number(/photo(\d+)/.exec(route.request().url())?.[1] ?? 0);
        return route.fulfill({ contentType: "image/svg+xml", body: SCENES[index % SCENES.length] });
    });
    await page.goto("/wall");
    await expect(page.locator(".mf")).toHaveCount(items.length);
}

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
