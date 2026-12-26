import { LIMITS, type FrameConfig, type FrameTemplate, type Me, type MediaInfo, type MemoryDetail, type MemoryPage } from "@memory/shared";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { sweepOrphanMedia } from "../src/jobs/cleanup";
import { assertOwnTexture, deleteTexture } from "../src/modules/frames/frame.service";
import { createUser, loginAs, startTestServer, testDb, type TestServer } from "./helpers";
import { fakeStorage, uploadImage } from "./media.helpers";

let storage: ReturnType<typeof fakeStorage>;
let server: TestServer;

beforeAll(async () => {
    storage = fakeStorage();
    server = await startTestServer({}, {}, { storage: storage.driver });
});
afterAll(() => server.close());
beforeEach(() => storage.files.clear());

const WALNUT: FrameConfig = { v: 1, preset: "walnut" };
const TET: FrameConfig = { v: 1, preset: "tet", effects: ["snow"], photoFilter: "mono" };
const textured = (mediaId: string): FrameConfig => ({ v: 1, preset: "film", corner: "soft", border: { kind: "texture", mediaId } });

async function signedIn() {
    const user = await createUser();
    const cookie = await loginAs(user);
    const call = (method: string, path: string, body?: unknown) => server.call(method, path, { cookie, body });
    return { user, cookie, call };
}
type Visitor = Awaited<ReturnType<typeof signedIn>>;

async function createMemory({ cookie, call }: Visitor, frame?: FrameConfig | null) {
    const { id } = await uploadImage(server, cookie);
    const res = await call("POST", "/api/memories", { thumbnailId: id, memoryDate: "2024-05-01", ...(frame !== undefined && { frame }) });
    if (res.status !== 201) throw new Error(`Create failed: ${res.status} ${JSON.stringify(res.body)}`);
    return res.body as MemoryDetail;
}

const frameOf = async ({ call }: Visitor, id: string) => ((await call("GET", `/api/memories/${id}`)).body as MemoryDetail).frame;
const texture = ({ cookie }: Visitor): Promise<MediaInfo> => uploadImage(server, cookie, "FRAME_TEXTURE");

describe("khung của kỷ niệm", () => {
    it("lưu, trả ra ở chi tiết và trên Tường, sửa được, null là về mặc định", async () => {
        const me = await signedIn();
        const memory = await createMemory(me, TET);
        expect(memory.frame).toEqual(TET);
        expect(((await me.call("GET", "/api/memories")).body as MemoryPage).items[0]?.frame).toEqual(TET);

        const changed = await me.call("PATCH", `/api/memories/${memory.id}`, { frame: WALNUT });
        expect(changed.body).toMatchObject({ frame: WALNUT, title: memory.title });
        await me.call("PATCH", `/api/memories/${memory.id}`, { title: "Tên mới" });
        expect(await frameOf(me, memory.id)).toEqual(WALNUT);
        await me.call("PATCH", `/api/memories/${memory.id}`, { frame: null });
        expect(await frameOf(me, memory.id)).toBeNull();
    });

    it("không gửi khung → null; khung trong DB hỏng cũng thành null chứ không lỗi trang", async () => {
        const me = await signedIn();
        const memory = await createMemory(me);
        expect(memory.frame).toBeNull();
        await testDb.memory.update({ where: { id: memory.id }, data: { frame: { v: 9, preset: "mat-roi" } } });
        expect(await frameOf(me, memory.id)).toBeNull();
    });

    it("mẫu lạ, độ dày viền, màu sai → 400 BAD_INPUT", async () => {
        const me = await signedIn();
        const { id } = await createMemory(me);
        const bad = [
            { v: 1, preset: "x" },
            { ...WALNUT, borderWidth: 9 },
            { ...WALNUT, border: { kind: "solid", color: "red" } },
        ];
        for (const frame of bad)
            expect((await me.call("PATCH", `/api/memories/${id}`, { frame })).body).toMatchObject({ code: "BAD_INPUT" });
        expect(await frameOf(me, id)).toBeNull();
    });
});

describe("khung mặc định", () => {
    it("lưu vào tài khoản, null thì bỏ; sửa tên không làm mất khung", async () => {
        const me = await signedIn();
        const meNow = async () => (await me.call("GET", "/api/me")).body as Me;
        expect((await meNow()).defaultFrame).toBeNull();
        expect((await me.call("PATCH", "/api/me", { defaultFrame: WALNUT })).body).toMatchObject({ defaultFrame: WALNUT });
        await me.call("PATCH", "/api/me", { displayName: "An" });
        expect(await meNow()).toMatchObject({ displayName: "An", defaultFrame: WALNUT });
        await me.call("PATCH", "/api/me", { defaultFrame: null });
        expect((await meNow()).defaultFrame).toBeNull();
    });
});

describe("đổi khung hàng loạt", () => {
    it("đổi mọi kỷ niệm đã chọn, không đụng kỷ niệm khác", async () => {
        const me = await signedIn();
        const [a, b, c] = [await createMemory(me), await createMemory(me, TET), await createMemory(me, TET)];
        // Id lặp lại chỉ tính một lần
        expect((await me.call("PATCH", "/api/memories/frame", { ids: [a.id, b.id, a.id], frame: WALNUT })).status).toBe(204);
        expect(await Promise.all([a, b, c].map(({ id }) => frameOf(me, id)))).toEqual([WALNUT, WALNUT, TET]);
    });

    it("IDOR: lẫn id của người khác hoặc trong thùng rác → 404 và không kỷ niệm nào bị đổi", async () => {
        const [alice, bob] = [await signedIn(), await signedIn()];
        const [mine, theirs, trashed] = [await createMemory(bob), await createMemory(alice, TET), await createMemory(bob)];
        await bob.call("DELETE", `/api/memories/${trashed.id}`);
        for (const other of [theirs.id, trashed.id]) {
            const res = await bob.call("PATCH", "/api/memories/frame", { ids: [mine.id, other], frame: WALNUT });
            expect(res.status).toBe(404);
        }
        expect(await frameOf(bob, mine.id)).toBeNull();
        expect(await frameOf(alice, theirs.id)).toEqual(TET);
    });

    it("quá 100 id, danh sách rỗng → 400; chưa đăng nhập → 401", async () => {
        const me = await signedIn();
        const ids = Array.from({ length: LIMITS.bulkFrameMax + 1 }, (_, index) => `m${index}`);
        expect((await me.call("PATCH", "/api/memories/frame", { ids, frame: null })).status).toBe(400);
        expect((await me.call("PATCH", "/api/memories/frame", { ids: [], frame: null })).status).toBe(400);
        expect((await server.call("PATCH", "/api/memories/frame", { body: { ids: ["m1"], frame: null } })).status).toBe(401);
    });
});

describe("mẫu của tôi", () => {
    const list = async ({ call }: Visitor) => ((await call("GET", "/api/frame-templates")).body as { items: FrameTemplate[] }).items;

    it("lưu, đổi tên, sửa khung, xoá", async () => {
        const me = await signedIn();
        const created = await me.call("POST", "/api/frame-templates", { name: "  Gỗ của mình ", config: WALNUT });
        expect(created.status).toBe(201);
        const { id } = created.body as FrameTemplate;
        expect(await list(me)).toEqual([{ id, name: "Gỗ của mình", config: WALNUT }]);
        expect((await me.call("PATCH", `/api/frame-templates/${id}`, { name: "Tết" })).body).toEqual({ id, name: "Tết", config: WALNUT });
        expect((await me.call("PATCH", `/api/frame-templates/${id}`, { config: TET })).body).toEqual({ id, name: "Tết", config: TET });
        expect((await me.call("DELETE", `/api/frame-templates/${id}`)).status).toBe(204);
        expect(await list(me)).toEqual([]);
    });

    it("IDOR: B không thấy, không sửa, không xoá được mẫu của A", async () => {
        const [alice, bob] = [await signedIn(), await signedIn()];
        const { id } = (await alice.call("POST", "/api/frame-templates", { name: "A", config: WALNUT })).body as FrameTemplate;
        expect(await list(bob)).toEqual([]);
        expect((await bob.call("PATCH", `/api/frame-templates/${id}`, { name: "B" })).status).toBe(404);
        expect((await bob.call("DELETE", `/api/frame-templates/${id}`)).status).toBe(404);
        expect(await list(alice)).toEqual([{ id, name: "A", config: WALNUT }]);
    });

    it("tối đa 20 mẫu, gửi song song cũng không vượt", async () => {
        const me = await signedIn();
        const rows = Array.from({ length: LIMITS.frameTemplatesMax - 1 }, (_, i) => ({
            userId: me.user.id,
            name: `M${i}`,
            config: WALNUT,
        }));
        await testDb.frameTemplate.createMany({ data: rows });
        const results = await Promise.all([1, 2, 3].map(() => me.call("POST", "/api/frame-templates", { name: "Thêm", config: WALNUT })));
        expect(results.map(({ status }) => status).sort()).toEqual([201, 409, 409]);
        expect(results.find(({ status }) => status === 409)?.body).toMatchObject({ code: "TEMPLATE_LIMIT" });
    });
});

describe("hoa văn tự tải", () => {
    it("dùng chung cho nhiều kỷ niệm; job dọn ảnh thừa không xoá; tính vào hạn mức", async () => {
        const me = await signedIn();
        const { id } = await texture(me);
        const [a, b] = [await createMemory(me, textured(id)), await createMemory(me, textured(id))];
        expect([a.frame, b.frame]).toEqual([textured(id), textured(id)]);
        expect((await me.call("GET", "/api/frame-textures")).body).toMatchObject({ items: [{ id }] });

        const later = new Date(Date.now() + 100 * 24 * 60 * 60 * 1000);
        expect(await sweepOrphanMedia(testDb, storage.driver, later)).toBe(0);
        const sum = (await testDb.media.findMany({ where: { ownerId: me.user.id } })).reduce((total, { bytes }) => total + bytes, 0);
        expect(((await me.call("GET", "/api/me")).body as Me).storage.usedBytes).toBe(sum);
    });

    it("xoá hoa văn: khung đang dùng quay về viền của mẫu, giữ phần chỉnh khác; file và dung lượng được trả lại", async () => {
        const me = await signedIn();
        const [gone, kept] = [await texture(me), await texture(me)];
        const [a, b] = [await createMemory(me, textured(gone.id)), await createMemory(me, textured(kept.id))];
        await me.call("PATCH", "/api/me", { defaultFrame: textured(gone.id) });
        await me.call("POST", "/api/frame-templates", { name: "Hoa", config: textured(gone.id) });
        const used = async () => ((await me.call("GET", "/api/me")).body as Me).storage.usedBytes;
        const [before, files] = [await used(), storage.files.size];

        expect((await me.call("DELETE", `/api/frame-textures/${gone.id}`)).status).toBe(204);
        const plain = { v: 1, preset: "film", corner: "soft" };
        expect(await frameOf(me, a.id)).toEqual(plain);
        expect(await frameOf(me, b.id)).toEqual(textured(kept.id));
        expect((await me.call("GET", "/api/me")).body).toMatchObject({ defaultFrame: plain });
        expect((await me.call("GET", "/api/frame-templates")).body).toMatchObject({ items: [{ config: plain }] });
        expect(storage.files.size).toBe(files - 1);
        expect(await used()).toBeLessThan(before);
    });

    it("IDOR: hoa văn của người khác → 400 BAD_TEXTURE ở mọi nơi lưu khung; không xem, không xoá được", async () => {
        const [alice, bob] = [await signedIn(), await signedIn()];
        const { id } = await texture(alice);
        const memory = await createMemory(bob);
        const { id: thumbnailId } = await uploadImage(server, bob.cookie);
        const frame = textured(id);
        const attempts = [
            await bob.call("POST", "/api/memories", { thumbnailId, memoryDate: "2024-05-01", frame }),
            await bob.call("PATCH", `/api/memories/${memory.id}`, { frame }),
            await bob.call("PATCH", "/api/memories/frame", { ids: [memory.id], frame }),
            await bob.call("PATCH", "/api/me", { defaultFrame: frame }),
            await bob.call("POST", "/api/frame-templates", { name: "x", config: frame }),
        ];
        for (const res of attempts) expect(res).toMatchObject({ status: 400, body: { code: "BAD_TEXTURE" } });
        expect(await testDb.memory.count({ where: { userId: bob.user.id } })).toBe(1);
        expect((await bob.call("GET", `/media/${id}/md`)).status).toBe(404);
        expect((await bob.call("DELETE", `/api/frame-textures/${id}`)).status).toBe(404);
        expect((await bob.call("GET", "/api/frame-textures")).body).toEqual({ items: [] });
        expect((await alice.call("GET", `/media/${id}/md`)).status).toBe(200);
    });

    it("ảnh loại khác không dùng làm hoa văn được, và hoa văn không xoá nhầm ảnh loại khác", async () => {
        const me = await signedIn();
        const memory = await createMemory(me);
        const res = await me.call("PATCH", `/api/memories/${memory.id}`, { frame: textured(memory.thumbnail.id) });
        expect(res.body).toMatchObject({ code: "BAD_TEXTURE" });
        expect((await me.call("DELETE", `/api/frame-textures/${memory.thumbnail.id}`)).status).toBe(404);
        const { id } = await texture(me);
        const asThumbnail = await me.call("PATCH", `/api/memories/${memory.id}`, { thumbnailId: id });
        expect(asThumbnail.body).toMatchObject({ code: "BAD_MEDIA" });
    });

    it("tối đa 10 hoa văn → 409 TEXTURE_LIMIT, không trừ dung lượng", async () => {
        const me = await signedIn();
        for (let i = 0; i < LIMITS.frameTexturesMax; i += 1) await texture(me);
        const before = ((await me.call("GET", "/api/me")).body as Me).storage.usedBytes;
        await expect(texture(me)).rejects.toThrow(/409.*TEXTURE_LIMIT/);
        expect(((await me.call("GET", "/api/me")).body as Me).storage.usedBytes).toBe(before);
    });

    it("tải nhiều hoa văn cùng lúc cũng không vượt 10, dung lượng vẫn khớp", async () => {
        const me = await signedIn();
        for (let i = 0; i < LIMITS.frameTexturesMax - 1; i += 1) await texture(me);
        const results = await Promise.allSettled([1, 2, 3].map(() => texture(me)));
        expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
        const rows = await testDb.media.findMany({ where: { ownerId: me.user.id } });
        expect(rows).toHaveLength(LIMITS.frameTexturesMax);
        const sum = rows.reduce((total, { bytes }) => total + bytes, 0);
        expect(((await me.call("GET", "/api/me")).body as Me).storage.usedBytes).toBe(sum);
    });

    it("xoá hoa văn đúng lúc đang lưu khung dùng nó: lệnh xoá chờ lưu xong rồi gỡ viền, không để lại khung trỏ tới ảnh đã mất", async () => {
        const me = await signedIn();
        const memory = await createMemory(me);
        const { id } = await texture(me);
        let removing: Promise<void> | undefined;
        await testDb.$transaction(async tx => {
            await assertOwnTexture(tx, me.user.id, textured(id));
            removing = deleteTexture(testDb, storage.driver, me.user.id, id);
            await new Promise(resolve => setTimeout(resolve, 300)); // không có khoá thì lệnh xoá đã chạy xong ở đây
            await tx.memory.update({ where: { id: memory.id }, data: { frame: textured(id) } });
        });
        await removing;
        expect(await frameOf(me, memory.id)).toEqual({ v: 1, preset: "film", corner: "soft" });
    });

    it("xoá hoa văn khi kỷ niệm đang ở thùng rác: khôi phục thì viền về theo mẫu", async () => {
        const me = await signedIn();
        const { id } = await texture(me);
        const memory = await createMemory(me, textured(id));
        await me.call("DELETE", `/api/memories/${memory.id}`);
        expect((await me.call("DELETE", `/api/frame-textures/${id}`)).status).toBe(204);
        await me.call("POST", `/api/memories/${memory.id}/restore`);
        expect(await frameOf(me, memory.id)).toEqual({ v: 1, preset: "film", corner: "soft" });
    });

    it("xoá tài khoản: mẫu và hoa văn đi theo", async () => {
        const me = await signedIn();
        await me.call("POST", "/api/frame-templates", { name: "x", config: textured((await texture(me)).id) });
        expect((await me.call("DELETE", "/api/me", { confirm: "DELETE" })).status).toBe(204);
        expect(await testDb.frameTemplate.count()).toBe(0);
        expect(await testDb.media.count()).toBe(0);
        await expect.poll(() => storage.files.size).toBe(0);
    });
});
