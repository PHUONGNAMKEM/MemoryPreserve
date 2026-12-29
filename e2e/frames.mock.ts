import { readFileSync } from "node:fs";
import type { FrameConfig, Me, MemoryCard, MemoryDetail } from "@memory/shared";
import { expect, type Page } from "@playwright/test";

// Tường với API giả: không cần DB hay kho ảnh, và ảnh chụp lần nào cũng như nhau.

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

export const card = (index: number, frame: FrameConfig | null, title: string): MemoryCard => ({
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

/** `sized`: SVG có ghi cỡ, cư xử như ảnh chụp thật khi vẽ vào canvas */
const mockPhotos = (page: Page, sized = false) =>
    page.route("**/media/**", route => {
        const index = Number(/photo(\d+)/.exec(route.request().url())?.[1] ?? 0);
        const scene = SCENES[index % SCENES.length]!;
        const body = sized ? scene.toString().replace("<svg ", '<svg width="960" height="1200" ') : scene;
        return route.fulfill({ contentType: "image/svg+xml", body });
    });

export async function openWall(page: Page, items: MemoryCard[], overrides: Partial<Me> = {}) {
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
    await mockPhotos(page);
    await page.goto("/wall");
    await expect(page.locator(".mf")).toHaveCount(items.length);
}

/** Trang chi tiết của một kỷ niệm có khung `frame` */
export async function openMemory(page: Page, frame: FrameConfig, title: string) {
    const memory: MemoryDetail = { ...card(0, frame, title), tags: [], contentHtml: "", updatedAt: "2026-01-01T00:00:00.000Z" };
    await page.unrouteAll();
    await page.route("**/api/**", route => {
        const { pathname } = new URL(route.request().url());
        return route.fulfill({ json: pathname === "/api/me" ? me : pathname === `/api/memories/${memory.id}` ? memory : { items: [] } });
    });
    await mockPhotos(page, true);
    await page.goto(`/m/${memory.id}`);
    await expect(page.locator(".mf-photo img")).toHaveCSS("opacity", "1");
}
