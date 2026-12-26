import type { AlbumDetail, DataExport, FrameTemplate, MemoryDetail } from "@memory/shared";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createUser, loginAs, startTestServer, type TestServer } from "./helpers";
import { fakeStorage, uploadImage } from "./media.helpers";

let server: TestServer;
beforeAll(async () => {
    server = await startTestServer({}, {}, { storage: fakeStorage().driver });
});
afterAll(() => server.close());

async function signedIn(displayName: string) {
    const cookie = await loginAs(await createUser({ displayName }));
    const call = (method: string, path: string, body?: unknown) => server.call(method, path, { cookie, body });
    async function memory(title: string) {
        const [thumbnail, photo] = [await uploadImage(server, cookie), await uploadImage(server, cookie, "CONTENT")];
        const res = await call("POST", "/api/memories", {
            thumbnailId: thumbnail.id,
            title,
            memoryDate: "2024-07-15",
            tags: ["mưa"],
            contentHtml: `<p>${title}</p><img src="/media/${photo.id}/md">`,
            frame: { v: 1, preset: "film" },
        });
        expect(res.status).toBe(201);
        return { id: (res.body as MemoryDetail).id, media: [thumbnail.id, photo.id] };
    }
    return { cookie, call, memory };
}

it("xuất đủ kỷ niệm (cả thùng rác), album, mẫu khung, ảnh; chỉ có dữ liệu của mình", async () => {
    const [a, b] = [await signedIn("An"), await signedIn("Bình")];
    const [kept, trashed] = [await a.memory("Còn"), await a.memory("Đã xoá")];
    const foreign = await b.memory("Của Bình");
    const texture = await uploadImage(server, a.cookie, "FRAME_TEXTURE");
    const album = (await a.call("POST", "/api/albums", { title: "Đà Lạt", memoryIds: [trashed.id, kept.id] })).body as AlbumDetail;
    const template = (await a.call("POST", "/api/frame-templates", { name: "Gỗ", config: { v: 1, preset: "walnut" } }))
        .body as FrameTemplate;
    await a.call("DELETE", `/api/memories/${trashed.id}`);

    const res = await a.call("GET", "/api/me/export");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const data = res.body as DataExport;
    expect(data).toMatchObject({ version: 1, user: { displayName: "An" }, frameTemplates: [template] });
    expect(data.memories.map(({ id }) => id).sort()).toEqual([kept.id, trashed.id].sort());
    expect(data.memories.find(({ id }) => id === kept.id)).toMatchObject({
        title: "Còn",
        memoryDate: "2024-07-15",
        tags: ["mưa"],
        frame: { v: 1, preset: "film" },
        deletedAt: null,
    });
    expect(data.memories.find(({ id }) => id === trashed.id)?.deletedAt).toEqual(expect.any(String));
    expect(data.albums).toMatchObject([{ id: album.id, title: "Đà Lạt", memoryIds: [trashed.id, kept.id] }]);
    expect(data.media.map(({ id }) => id).sort()).toEqual([...kept.media, ...trashed.media, texture.id].sort());
    expect(data.media.find(({ id }) => id === kept.media[0])).toMatchObject({ kind: "THUMBNAIL", memoryId: kept.id });

    const text = JSON.stringify(data);
    for (const secret of [foreign.id, ...foreign.media, "Của Bình", "storageKey"]) expect(text).not.toContain(secret);
});

it("chưa đăng nhập → 401", async () => {
    expect((await server.call("GET", "/api/me/export")).status).toBe(401);
});
