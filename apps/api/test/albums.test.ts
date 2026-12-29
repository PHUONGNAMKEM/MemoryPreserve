import { LIMITS, type Album, type AlbumDetail, type MemoryDetail } from "@memory/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createUser, loginAs, startTestServer, testDb, type TestServer } from "./helpers";
import { fakeStorage, uploadImage } from "./media.helpers";

let server: TestServer;

beforeAll(async () => {
    server = await startTestServer({}, {}, { storage: fakeStorage().driver });
});
afterAll(() => server.close());

async function signedIn() {
    const user = await createUser();
    const cookie = await loginAs(user);
    const call = (method: string, path: string, body?: unknown) => server.call(method, path, { cookie, body });

    async function memory(title: string) {
        const { id: thumbnailId } = await uploadImage(server, cookie);
        const res = await call("POST", "/api/memories", { thumbnailId, title, memoryDate: "2024-05-01" });
        expect(res.status).toBe(201);
        return (res.body as MemoryDetail).id;
    }
    /** Tạo lần lượt: danh sách trả về đúng thứ tự tên */
    async function memories(...titles: string[]) {
        const ids: string[] = [];
        for (const title of titles) ids.push(await memory(title));
        return ids;
    }
    async function album(title = "Đà Lạt", memoryIds?: string[]) {
        const res = await call("POST", "/api/albums", { title, memoryIds });
        expect(res.status).toBe(201);
        return res.body as AlbumDetail;
    }
    const open = async (id: string) => (await call("GET", `/api/albums/${id}`)).body as AlbumDetail;
    const titles = async (id: string) => (await open(id)).items.map(item => item.title);
    const list = async () => ((await call("GET", "/api/albums")).body as { items: Album[] }).items;
    return { user, call, memories, album, open, titles, list };
}

describe("album", () => {
    it("tạo, sửa, xoá; xoá album không xoá kỷ niệm", async () => {
        const a = await signedIn();
        const [first = ""] = await a.memories("Một");
        const { id } = await a.album("  Chuyến đi  ", [first]);
        expect(await a.open(id)).toMatchObject({ title: "Chuyến đi", description: null, count: 1, cover: { id: first } });

        const patched = await a.call("PATCH", `/api/albums/${id}`, { title: "Hà Giang", description: "Tháng 10\nMùa tam giác mạch" });
        expect(patched).toMatchObject({ status: 200, body: { title: "Hà Giang", description: "Tháng 10\nMùa tam giác mạch" } });

        expect((await a.call("DELETE", `/api/albums/${id}`)).status).toBe(204);
        expect((await a.call("GET", `/api/albums/${id}`)).status).toBe(404);
        expect((await a.call("GET", `/api/memories/${first}`)).status).toBe(200);
    });

    it.each([
        ["thiếu tên", {}],
        ["tên toàn khoảng trắng", { title: "   " }],
        ["tên quá dài", { title: "a".repeat(LIMITS.albumTitleMax + 1) }],
        ["mô tả quá dài", { title: "A", description: "a".repeat(LIMITS.albumDescriptionMax + 1) }],
        ["trường lạ", { title: "A", userId: "x" }],
    ])("%s → 400", async (_name, body) => {
        const a = await signedIn();
        expect(await a.call("POST", "/api/albums", body)).toMatchObject({ status: 400, body: { code: "BAD_INPUT" } });
    });

    it("chưa đăng nhập → 401", async () => {
        expect((await server.call("GET", "/api/albums")).status).toBe(401);
    });

    it("quá số album cho phép → 409", async () => {
        const a = await signedIn();
        await testDb.album.createMany({ data: Array.from({ length: LIMITS.albumsMax }, () => ({ userId: a.user.id, title: "x" })) });
        expect(await a.call("POST", "/api/albums", { title: "Thêm" })).toMatchObject({ status: 409, body: { code: "ALBUM_LIMIT" } });
    });

    it("danh sách: album vừa đổi lên đầu, đếm và lấy bìa đúng", async () => {
        const a = await signedIn();
        const [one = "", two = "", three = ""] = await a.memories("Một", "Hai", "Ba");
        const old = await a.album("Cũ", [one, two]);
        await a.album("Mới", [three]);
        await a.album("Trống");
        await a.call("PATCH", `/api/albums/${old.id}`, { coverMemoryId: two });

        const items = await a.list();
        expect(items.map(({ title, count, cover }) => [title, count, cover?.id ?? null])).toEqual([
            ["Cũ", 2, two],
            ["Trống", 0, null],
            ["Mới", 1, three],
        ]);
    });
});

describe("kỷ niệm trong album", () => {
    it("thêm vào cuối, thêm trùng không tạo bản thứ hai", async () => {
        const a = await signedIn();
        const [one = "", two = "", three = ""] = await a.memories("Một", "Hai", "Ba");
        const { id } = await a.album("A", [two]);
        const res = await a.call("POST", `/api/albums/${id}/items`, { memoryIds: [three, two, one, three] });
        expect(res).toMatchObject({ status: 200, body: { added: 2 } });
        expect(await a.titles(id)).toEqual(["Hai", "Ba", "Một"]);
    });

    it("hai lần thêm cùng lúc không trùng, không mất", async () => {
        const a = await signedIn();
        const ids = await a.memories("Một", "Hai", "Ba");
        const { id } = await a.album();
        const results = await Promise.all(ids.map(memoryId => a.call("POST", `/api/albums/${id}/items`, { memoryIds: [memoryId] })));
        expect(results.map(({ status }) => status)).toEqual([200, 200, 200]);
        const rows = await testDb.albumItem.findMany({ where: { albumId: id }, orderBy: { position: "asc" } });
        expect(rows.map(({ position }) => position)).toEqual([0, 1, 2]);
    });

    it("album đầy → 409, không thêm gì", async () => {
        const a = await signedIn();
        const [extra = ""] = await a.memories("Thừa");
        const { id } = await a.album();
        const memories = Array.from({ length: LIMITS.albumItemsMax }, (_, index) => ({
            id: `full-${a.user.id.slice(-10)}-${index}`,
            userId: a.user.id,
            memoryDate: new Date("2024-01-01"),
            tags: [],
            contentHtml: "",
            searchText: "",
        }));
        await testDb.memory.createMany({ data: memories });
        await testDb.albumItem.createMany({ data: memories.map((memory, position) => ({ albumId: id, memoryId: memory.id, position })) });
        const res = await a.call("POST", `/api/albums/${id}/items`, { memoryIds: [extra] });
        expect(res).toMatchObject({ status: 409, body: { code: "ALBUM_FULL" } });
        expect(await testDb.albumItem.count({ where: { albumId: id } })).toBe(LIMITS.albumItemsMax);
    });

    it("bỏ khỏi album thì kỷ niệm còn nguyên; bỏ ảnh bìa thì lấy kỷ niệm đầu tiên", async () => {
        const a = await signedIn();
        const [one = "", two = ""] = await a.memories("Một", "Hai");
        const { id } = await a.album("A", [one, two]);
        await a.call("PATCH", `/api/albums/${id}`, { coverMemoryId: two });
        expect((await a.call("DELETE", `/api/albums/${id}/items`, { memoryIds: [two] })).status).toBe(204);
        expect(await a.open(id)).toMatchObject({ count: 1, cover: { id: one } });
        expect((await a.call("GET", `/api/memories/${two}`)).status).toBe(200);

        // Thêm lại thì không tự thành bìa như cũ
        await a.call("POST", `/api/albums/${id}/items`, { memoryIds: [two] });
        expect((await a.open(id)).cover?.id).toBe(one);
    });

    it("sắp xếp lại và giữ đúng thứ tự", async () => {
        const a = await signedIn();
        const [one = "", two = "", three = ""] = await a.memories("Một", "Hai", "Ba");
        const { id } = await a.album("A", [one, two, three]);
        expect((await a.call("PUT", `/api/albums/${id}/order`, { memoryIds: [three, one, two] })).status).toBe(204);
        expect(await a.titles(id)).toEqual(["Ba", "Một", "Hai"]);
    });

    it("thứ tự gửi lên thiếu, thừa hoặc trùng thì không đổi gì", async () => {
        const a = await signedIn();
        const [one = "", two = "", other = ""] = await a.memories("Một", "Hai", "Ngoài");
        const { id } = await a.album("A", [one, two]);
        for (const memoryIds of [[two], [two, one, other], [two, other]]) {
            expect(await a.call("PUT", `/api/albums/${id}/order`, { memoryIds })).toMatchObject({
                status: 409,
                body: { code: "ALBUM_CHANGED" },
            });
        }
        expect((await a.call("PUT", `/api/albums/${id}/order`, { memoryIds: [two, two] })).status).toBe(400);
        expect(await a.titles(id)).toEqual(["Một", "Hai"]);
    });

    it("vào thùng rác thì ẩn, khôi phục thì về đúng chỗ, kể cả khi đã sắp xếp lại trong lúc đó", async () => {
        const a = await signedIn();
        const [one = "", two = "", three = ""] = await a.memories("Một", "Hai", "Ba");
        const { id } = await a.album("A", [one, two, three]);
        await a.call("PATCH", `/api/albums/${id}`, { coverMemoryId: two });

        await a.call("DELETE", `/api/memories/${two}`);
        expect(await a.titles(id)).toEqual(["Một", "Ba"]);
        expect(await a.open(id)).toMatchObject({ count: 2, cover: { id: one } });
        expect((await a.list())[0]).toMatchObject({ count: 2, cover: { id: one } });
        // Đang ở thùng rác thì không chọn làm bìa được, cũng không thêm vào album khác được
        expect((await a.call("PATCH", `/api/albums/${id}`, { coverMemoryId: two })).status).toBe(404);
        expect((await a.call("POST", "/api/albums", { title: "B", memoryIds: [two] })).status).toBe(404);

        await a.call("PUT", `/api/albums/${id}/order`, { memoryIds: [three, one] });
        await a.call("POST", `/api/memories/${two}/restore`);
        expect(await a.titles(id)).toEqual(["Ba", "Hai", "Một"]);
        expect((await a.open(id)).cover?.id).toBe(two);
    });

    it("xoá hẳn kỷ niệm thì biến khỏi album, bìa lấy kỷ niệm đầu tiên", async () => {
        const a = await signedIn();
        const [one = "", two = ""] = await a.memories("Một", "Hai");
        const { id } = await a.album("A", [one, two]);
        await a.call("PATCH", `/api/albums/${id}`, { coverMemoryId: two });
        await a.call("DELETE", `/api/memories/${two}`);
        expect((await a.call("DELETE", `/api/memories/${two}/permanent`)).status).toBe(204);
        expect(await a.open(id)).toMatchObject({ count: 1, cover: { id: one } });
        expect(await testDb.album.findUniqueOrThrow({ where: { id } })).toMatchObject({ coverMemoryId: null });
    });
});

describe("IDOR", () => {
    it("B nhận 404 với mọi thao tác trên album của A, album không đổi", async () => {
        const [a, b] = [await signedIn(), await signedIn()];
        const [one = "", two = ""] = await a.memories("Một", "Hai");
        const [mine = ""] = await b.memories("Của B");
        const { id } = await a.album("Riêng", [one, two]);
        const before = await a.open(id);

        const attempts: [string, string, unknown?][] = [
            ["GET", ""],
            ["PATCH", "", { title: "Bị đổi" }],
            ["DELETE", ""],
            ["POST", "/items", { memoryIds: [mine] }],
            ["DELETE", "/items", { memoryIds: [one] }],
            ["PUT", "/order", { memoryIds: [two, one] }],
        ];
        for (const [method, path, body] of attempts) {
            expect(await b.call(method, `/api/albums/${id}${path}`, body), `${method} ${path}`).toMatchObject({
                status: 404,
                body: { code: "NOT_FOUND" },
            });
        }
        expect(await a.open(id)).toEqual(before);
        expect(await b.list()).toEqual([]);
    });

    it("B không đưa được kỷ niệm của A vào album của mình, cả khi trộn với kỷ niệm của mình", async () => {
        const [a, b] = [await signedIn(), await signedIn()];
        const [theirs = ""] = await a.memories("Của A");
        const [mine = ""] = await b.memories("Của B");
        const { id } = await b.album();
        expect((await b.call("POST", `/api/albums/${id}/items`, { memoryIds: [mine, theirs] })).status).toBe(404);
        expect((await b.call("POST", "/api/albums", { title: "Lén", memoryIds: [theirs] })).status).toBe(404);
        expect((await b.call("PATCH", `/api/albums/${id}`, { coverMemoryId: theirs })).status).toBe(404);
        expect(await b.titles(id)).toEqual([]);
        expect((await b.list()).map(({ title }) => title)).toEqual(["Đà Lạt"]);
    });

    it("xoá tài khoản thì xoá luôn album", async () => {
        const a = await signedIn();
        const ids = await a.memories("Một");
        const { id } = await a.album("A", ids);
        await a.call("PATCH", `/api/albums/${id}`, { coverMemoryId: ids[0] });
        await testDb.user.delete({ where: { id: a.user.id } });
        expect(await testDb.album.count({ where: { id } })).toBe(0);
        expect(await testDb.albumItem.count({ where: { albumId: id } })).toBe(0);
    });
});
