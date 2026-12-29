import type { DataExport, ExportedMemory } from "@memory/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "../../i18n";
import { archivePage, imagePaths } from "./archive.page";
import { buildArchive } from "./data.archive";

const memory = (id: string, extra: Partial<ExportedMemory> = {}): ExportedMemory => ({
    id,
    title: "Đà Lạt mùa mưa",
    category: "TRAVEL",
    memoryDate: "2024-07-15",
    tags: [],
    contentHtml: "",
    isFavorite: false,
    frame: null,
    createdAt: "2024-07-16T00:00:00.000Z",
    updatedAt: "2024-07-16T00:00:00.000Z",
    deletedAt: null,
    ...extra,
});

const image = (id: string, memoryId: string | null, kind: DataExport["media"][number]["kind"] = "THUMBNAIL") => ({
    id,
    kind,
    memoryId,
    width: 800,
    height: 1000,
});

const dataOf = (extra: Partial<DataExport> = {}): DataExport => ({
    version: 1,
    exportedAt: "2026-12-27T05:00:00.000Z",
    user: { displayName: "An", email: null, createdAt: "2024-01-01T00:00:00.000Z", accounts: [], defaultFrame: null },
    memories: [memory("m1"), memory("m2")],
    albums: [],
    frameTemplates: [],
    media: [image("a1", "m1"), image("a2", "m2"), image("a3", "m1", "CONTENT"), image("a4", null, "AVATAR")],
    ...extra,
});

const pageOf = (data: DataExport, paths = imagePaths(data)) => {
    const html = archivePage(data, paths, i18n.t, "vi");
    return { html, page: new DOMParser().parseFromString(html, "text/html") };
};

beforeEach(async () => {
    await i18n.changeLanguage("vi");
});
afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe("imagePaths", () => {
    it("tên đọc được, không trùng, không dấu", () => {
        expect([...imagePaths(dataOf()).values()]).toEqual([
            "images/2024-07-15-da-lat-mua-mua.webp",
            "images/2024-07-15-da-lat-mua-mua-2.webp",
            "images/2024-07-15-da-lat-mua-mua-story.webp",
            "images/avatar.webp",
        ]);
    });
});

describe("archivePage", () => {
    it("chữ của người dùng không thành thẻ HTML, bài viết không chạy được script", () => {
        const evil = `<img src=x onerror=alert(1)>"'&`;
        const { page } = pageOf(
            dataOf({
                user: { ...dataOf().user, displayName: evil },
                memories: [memory("m1", { title: evil, tags: ["<b>x</b>"], contentHtml: `<p onclick="x()">Chào</p><script>x()</script>` })],
                albums: [{ id: "al", title: evil, description: evil, coverMemoryId: null, memoryIds: ["m1"], createdAt: "" }],
            }),
        );
        expect(page.querySelectorAll("script, [onerror], [onclick], b")).toHaveLength(0);
        expect(page.querySelector("h1")?.textContent).toBe(`Kỷ niệm của ${evil}`);
        expect(page.title).toBe(`Kỷ niệm của ${evil}`);
        expect(page.querySelector("h3")?.textContent).toBe(evil);
        expect(page.querySelector(".story p")?.textContent).toBe("Chào");
    });

    it("ảnh trong bài trỏ về file trong ZIP; chữ giống đường dẫn thì giữ nguyên", () => {
        const { html, page } = pageOf(
            dataOf({ memories: [memory("m1", { contentHtml: `<p>/media/a3/lg</p><img src="/media/a3/lg" alt="x">` })] }),
        );
        expect(page.querySelector(".story img")?.getAttribute("src")).toBe("images/2024-07-15-da-lat-mua-mua-story.webp");
        expect(page.querySelector(".story p")?.textContent).toBe("/media/a3/lg");
        expect(html).not.toContain('src="/media');
    });

    it("ảnh thiếu: ghi chữ thay chỗ, không để ảnh vỡ", () => {
        const data = dataOf({ memories: [memory("m1", { contentHtml: `<img src="/media/a3/lg">` })] });
        const { page } = pageOf(data, new Map());
        expect(page.querySelectorAll("img")).toHaveLength(0);
        expect(page.querySelector(".story")?.textContent).toContain("Ảnh không tải được");
    });

    it("kỷ niệm ở thùng rác nằm mục riêng, không hiện trong tường và album", () => {
        const { page } = pageOf(
            dataOf({
                memories: [memory("m1"), memory("m2", { deletedAt: "2026-12-01T00:00:00.000Z" })],
                albums: [{ id: "al", title: "Chuyến đi", description: null, coverMemoryId: null, memoryIds: ["m2", "m1"], createdAt: "" }],
            }),
        );
        expect([...page.querySelectorAll(".wall a")].map(link => link.getAttribute("href"))).toEqual(["#m1", "#m1"]);
        expect(page.querySelector("#m2")).not.toBeNull();
        expect([...page.querySelectorAll("h2")].map(heading => heading.textContent)).toEqual([
            "Album: Chuyến đi",
            "Toàn bộ kỷ niệm",
            i18n.t("trash.title"),
        ]);
    });
});

describe("buildArchive", () => {
    beforeEach(async () => {
        // jsdom có Blob và Uint8Array riêng, không khớp với loại mà `Response` và `TextEncoder` của Node trả ra
        vi.stubGlobal("Uint8Array", new TextEncoder().encode("").constructor);
        vi.stubGlobal("Blob", (await new Response("").blob()).constructor);
    });

    type Reply = () => Response | Promise<Response>;
    const photo: Reply = () => new Response("photo");
    const status =
        (code: number): Reply =>
        () =>
            Response.json({ code: code === 401 ? "UNAUTHORIZED" : "X", message: "x" }, { status: code });

    function mockServer(images: Record<string, Reply>, me: Reply = () => Response.json({})) {
        const calls: string[] = [];
        vi.stubGlobal("fetch", (url: string) => {
            calls.push(url);
            if (url === "/api/me/export") return Promise.resolve(Response.json(dataOf()));
            if (url === "/api/me") return Promise.resolve(me());
            return Promise.resolve().then(images[url.split("/")[2]!] ?? photo);
        });
        return calls;
    }
    const run = (signal = new AbortController().signal, onProgress = vi.fn()) =>
        buildArchive({ t: i18n.t, locale: "vi", signal, onProgress });

    it("đóng gói đủ file và báo tiến độ tới hết", async () => {
        mockServer({});
        const onProgress = vi.fn();
        const { blob, missing } = await run(undefined, onProgress);
        const text = await blob.text();
        for (const name of ["images/2024-07-15-da-lat-mua-mua.webp", "images/avatar.webp", "memories.json", "index.html"]) {
            expect(text).toContain(name);
        }
        expect(missing).toEqual([]);
        expect(onProgress).toHaveBeenLastCalledWith({ done: 4, total: 4 });
    });

    it("ảnh không còn trên kho: vẫn xong, ghi lại tên và file = null trong JSON", async () => {
        mockServer({ a2: status(404) });
        const { blob, missing } = await run();
        expect(missing).toEqual(["images/2024-07-15-da-lat-mua-mua-2.webp"]);
        const text = await blob.text();
        const json = text.slice(text.indexOf('{\n  "version"'), text.indexOf("\n}") + 2);
        const parsed = JSON.parse(json) as { media: { id: string; file: string | null }[] };
        expect(parsed.media.map(({ id, file }) => [id, file !== null])).toEqual([
            ["a1", true],
            ["a2", false],
            ["a3", true],
            ["a4", true],
        ]);
    });

    it("kho ảnh lỗi tạm thời thì thử lại", async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 200 });
        let tries = 0;
        mockServer({ a1: () => (++tries < 3 ? status(502)() : photo()) });
        expect((await run()).missing).toEqual([]);
        expect(tries).toBe(3);
    });

    it("hết phiên giữa chừng thì dừng với UNAUTHORIZED, không coi là thiếu ảnh", async () => {
        mockServer({ a1: status(404), a2: status(404) }, status(401));
        await expect(run()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    });

    it("mất mạng thì dừng với NETWORK", async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 200 });
        mockServer({ a1: () => Promise.reject(new TypeError("Failed to fetch")) });
        await expect(run()).rejects.toMatchObject({ code: "NETWORK" });
    });

    it("danh sách dữ liệu bị đứt giữa chừng: báo NETWORK, không đóng gói thiếu", async () => {
        vi.stubGlobal("fetch", () => Promise.resolve(new Response('{"version":1,"memories":[{"id":"m1"', { status: 200 })));
        await expect(run()).rejects.toMatchObject({ code: "NETWORK" });
    });

    it("huỷ khi đang gom dữ liệu: dừng luôn request, không chờ server gửi hết", async () => {
        const controller = new AbortController();
        vi.stubGlobal(
            "fetch",
            (_url: string, { signal }: RequestInit) =>
                new Promise((_resolve, reject) => {
                    signal?.addEventListener("abort", () => reject(signal.reason as Error));
                    controller.abort();
                }),
        );
        await expect(run(controller.signal)).rejects.toMatchObject({ name: "AbortError" });
    });

    it("huỷ thì không trả file", async () => {
        const controller = new AbortController();
        mockServer({
            a1: () => {
                controller.abort();
                return photo();
            },
        });
        await expect(run(controller.signal)).rejects.toMatchObject({ name: "AbortError" });
    });
});
