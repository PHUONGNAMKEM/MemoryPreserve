import { LIMITS, type MemoryCard, type MemoryDetail, type MemoryPage } from "@memory/shared";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { sweepOrphanMedia, sweepTrash } from "../src/jobs/cleanup";
import { createLogger } from "../src/lib/logger";
import { flushStorageDeletions } from "../src/modules/media/media.service";
import { mediaIdsIn, sanitizeContent, toPlainText } from "../src/modules/memories/sanitize";
import { createUser, loginAs, startTestServer, testDb, type TestServer } from "./helpers";
import { fakeStorage, uploadImage } from "./media.helpers";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

let storage: ReturnType<typeof fakeStorage>;
let server: TestServer;

beforeAll(async () => {
    storage = fakeStorage();
    server = await startTestServer({}, {}, { storage: storage.driver });
});

afterAll(async () => {
    await server.close();
});

beforeEach(() => {
    storage.files.clear();
    storage.state.failing = false;
});

async function signedIn() {
    const user = await createUser();
    return { user, cookie: await loginAs(user) };
}

/** Tạo kỷ niệm qua API với thumbnail thật */
async function create(cookie: string, body: Record<string, unknown> = {}): Promise<MemoryDetail> {
    const thumbnail = await uploadImage(server, cookie);
    const res = await server.call("POST", "/api/memories", {
        cookie,
        body: { thumbnailId: thumbnail.id, memoryDate: "2024-05-01", ...body },
    });
    if (res.status !== 201) throw new Error(`Create failed: ${res.status} ${JSON.stringify(res.body)}`);
    return res.body as MemoryDetail;
}

/** Tạo thẳng trong DB: nhanh, cho các test cần nhiều dòng */
let seeded = 0;
async function seed(userId: string, data: { title?: string; memoryDate?: string; deletedAt?: Date } = {}) {
    seeded += 1;
    return testDb.memory.create({
        data: {
            userId,
            title: data.title ?? `Kỷ niệm ${seeded}`,
            memoryDate: new Date(`${data.memoryDate ?? "2024-05-01"}T00:00:00Z`),
            tags: [],
            contentHtml: "",
            searchText: "",
            deletedAt: data.deletedAt ?? null,
            media: {
                create: {
                    ownerId: userId,
                    kind: "THUMBNAIL",
                    storageKey: `u_x/${seeded}-${userId}`,
                    width: 80,
                    height: 100,
                    bytes: 10,
                    lqip: "data:,",
                },
            },
        },
    });
}

async function list(cookie: string, query = "") {
    const res = await server.call("GET", `/api/memories${query}`, { cookie });
    expect(res.status).toBe(200);
    return res.body as MemoryPage;
}

const titles = (page: { items: MemoryCard[] }) => page.items.map(({ title }) => title);

describe("tạo và xem kỷ niệm", () => {
    it("tạo đủ trường, xem lại đúng như đã lưu", async () => {
        const { cookie } = await signedIn();
        const photo = await uploadImage(server, cookie, "CONTENT");
        const created = await create(cookie, {
            title: "  Đà Lạt mùa hoa  ",
            category: "TRAVEL",
            memoryDate: "2023-12-24",
            tags: ["#du lịch", "Đà  Lạt", "Du Lịch"],
            contentHtml: `<p>Sáng sớm <strong>se lạnh</strong></p><img src="/media/${photo.id}/md" alt="đồi chè">`,
        });
        const { body } = await server.call("GET", `/api/memories/${created.id}`, { cookie });
        expect(body).toEqual(created);
        expect(created).toMatchObject({
            title: "Đà Lạt mùa hoa",
            category: "TRAVEL",
            memoryDate: "2023-12-24",
            tags: ["Du Lịch", "Đà Lạt"],
            isFavorite: false,
            deletedAt: null,
        });
        expect(created.contentHtml).toContain(`src="/media/${photo.id}/md"`);
        expect(Object.keys(created)).not.toContain("userId");
        expect(await testDb.media.count({ where: { memoryId: created.id, detachedAt: null } })).toBe(2);
    });

    it("giá trị mặc định: không tiêu đề, danh mục Khác", async () => {
        const { cookie } = await signedIn();
        expect(await create(cookie, { title: "   " })).toMatchObject({ title: null, category: "OTHER", tags: [], contentHtml: "" });
    });

    it.each([
        ["thiếu thumbnail", { thumbnailId: undefined }],
        ["thiếu ngày", { memoryDate: undefined }],
        ["ngày không có thật", { memoryDate: "2025-02-29" }],
        ["ngày sai dạng", { memoryDate: "01/05/2024" }],
        ["ngày ở tương lai", { memoryDate: new Date(Date.now() + 3 * DAY).toISOString().slice(0, 10) }],
        ["tiêu đề quá dài", { title: "a".repeat(LIMITS.titleMax + 1) }],
        ["danh mục lạ", { category: "FOOD" }],
        ["quá nhiều tag", { tags: Array.from({ length: LIMITS.tagsMax + 1 }, (_, i) => `tag${i}`) }],
        ["tag quá dài", { tags: ["a".repeat(LIMITS.tagMax + 1)] }],
        ["tag rỗng", { tags: ["#"] }],
        ["trường lạ", { userId: "someone" }],
    ])("%s → 400 BAD_INPUT", async (_name, body) => {
        const { cookie } = await signedIn();
        const res = await server.call("POST", "/api/memories", {
            cookie,
            body: { thumbnailId: "clxxxxxxxxxxxxxxxxxxxxxxx", memoryDate: "2024-05-01", ...body },
        });
        expect(res.status).toBe(400);
        expect(res.body).toMatchObject({ code: "BAD_INPUT" });
    });

    it("ảnh của người khác, sai loại, đã dùng ở bài khác → 400 BAD_MEDIA và không tạo gì", async () => {
        const { cookie } = await signedIn();
        const other = await signedIn();
        const mine = await uploadImage(server, cookie);
        const content = await uploadImage(server, cookie, "CONTENT");
        const theirs = await uploadImage(server, other.cookie);
        const theirContent = await uploadImage(server, other.cookie, "CONTENT");
        const used = await create(cookie);
        const before = await testDb.memory.count();

        const image = (id: string) => `<img src="/media/${id}/md">`;
        const attempts = [
            { thumbnailId: theirs.id },
            { thumbnailId: content.id },
            { thumbnailId: used.thumbnail.id },
            { thumbnailId: "clkhongtontaikhongtontai1" },
            { thumbnailId: mine.id, contentHtml: image(theirContent.id) },
            { thumbnailId: mine.id, contentHtml: image(used.thumbnail.id) },
        ];
        for (const body of attempts) {
            const res = await server.call("POST", "/api/memories", { cookie, body: { memoryDate: "2024-05-01", ...body } });
            expect(res.status).toBe(400);
            expect(res.body).toMatchObject({ code: "BAD_MEDIA" });
        }
        expect(await testDb.memory.count()).toBe(before);
        expect(await testDb.media.findUniqueOrThrow({ where: { id: mine.id } })).toMatchObject({ memoryId: null });
    });
});

describe("làm sạch HTML", () => {
    const id = "clabcdefghijklmnopqrstuvw";

    it.each([
        ["script", "<p>a</p><script>alert(1)</script>", "<p>a</p>"],
        ["sự kiện", '<p onclick="x()">a</p>', "<p>a</p>"],
        ["iframe", '<iframe src="https://evil.example"></iframe><p>a</p>', "<p>a</p>"],
        ["style url()", '<span style="background-image:url(https://evil.example/x)">a</span>', "<span>a</span>"],
        ["màu lạ", '<span style="color:expression(alert(1))">a</span>', "<span>a</span>"],
        ["position", '<p style="position:fixed;text-align:center">a</p>', '<p style="text-align:center">a</p>'],
        ["ảnh ngoài", '<p>a</p><img src="https://evil.example/pixel.gif">', "<p>a</p>"],
        ["ảnh data:", '<p>a</p><img src="data:image/png;base64,AAAA">', "<p>a</p>"],
        ["đường dẫn giả /media", `<p>a</p><img src="/media/${id}/md/../../api/me">`, "<p>a</p>"],
    ])("gỡ %s", (_name, dirty, clean) => {
        expect(sanitizeContent(dirty)).toBe(clean);
    });

    it("gỡ link javascript:, link thường mở tab mới an toàn", () => {
        expect(sanitizeContent('<a href="javascript:alert(1)">x</a>')).not.toContain("javascript");
        expect(sanitizeContent('<a href="https://example.com">x</a>')).toBe(
            '<a href="https://example.com" target="_blank" rel="noopener noreferrer nofollow">x</a>',
        );
    });

    it("giữ mọi định dạng trình soạn thảo tạo ra", () => {
        const html = [
            '<h2 style="text-align:center">Tiêu đề</h2>',
            "<p><strong>đậm</strong><em>nghiêng</em><u>gạch</u><s>bỏ</s></p>",
            '<p><span style="font-family:&#039;Source Sans 3&#039;, sans-serif;font-size:24px;color:#ff0000;background-color:rgb(1, 2, 3)">màu</span></p>',
            '<ol start="3"><li><p>a</p></li></ol><blockquote><p>b</p></blockquote><hr />',
        ].join("");
        const clean = sanitizeContent(html);
        for (const part of [
            "Source Sans 3",
            "font-size:24px",
            "color:#ff0000",
            "background-color:rgb(1, 2, 3)",
            "text-align:center",
            'start="3"',
        ]) {
            expect(clean).toContain(part);
        }
        for (const tag of ["strong", "em", "u", "s", "blockquote", "hr"]) expect(clean).toContain(`<${tag}`);
    });

    it("đọc đúng id ảnh và chữ thuần", () => {
        const html = sanitizeContent(`<p>Một &amp; hai</p><p>ba</p><img alt='" src="/media/zz/md' src="/media/${id}/md" width="300">`);
        expect(mediaIdsIn(html)).toEqual([id]);
        expect(toPlainText(html)).toBe("Một & hai ba");
    });
});

describe("sửa kỷ niệm", () => {
    it("chỉ sửa trường được gửi; đánh dấu yêu thích gọi lại nhiều lần vẫn vậy", async () => {
        const { cookie } = await signedIn();
        const memory = await create(cookie, { title: "Cũ", tags: ["a"], category: "TECH" });
        const path = `/api/memories/${memory.id}`;
        const edited = await server.call("PATCH", path, { cookie, body: { title: "Mới" } });
        expect(edited.body).toMatchObject({ title: "Mới", tags: ["a"], category: "TECH", memoryDate: "2024-05-01" });
        for (let i = 0; i < 2; i += 1) {
            expect((await server.call("PATCH", path, { cookie, body: { isFavorite: true } })).body).toMatchObject({ isFavorite: true });
        }
        expect(titles(await list(cookie, "?q=moi"))).toEqual(["Mới"]);
        expect(titles(await list(cookie, "?q=cu"))).toEqual([]);
    });

    it("đổi thumbnail và bỏ ảnh trong bài: ảnh cũ thành ảnh thừa, bấm lưu lại thì gắn lại được", async () => {
        const { cookie } = await signedIn();
        const photo = await uploadImage(server, cookie, "CONTENT");
        const html = `<img src="/media/${photo.id}/md">`;
        const memory = await create(cookie, { contentHtml: html });
        const next = await uploadImage(server, cookie);
        const path = `/api/memories/${memory.id}`;

        const edited = await server.call("PATCH", path, { cookie, body: { thumbnailId: next.id, contentHtml: "<p>hết ảnh</p>" } });
        expect(edited.body).toMatchObject({ thumbnail: { id: next.id } });
        for (const id of [photo.id, memory.thumbnail.id]) {
            expect(await testDb.media.findUniqueOrThrow({ where: { id } })).toMatchObject({ memoryId: null, detachedAt: expect.any(Date) });
        }
        expect((await server.call("PATCH", path, { cookie, body: { contentHtml: html } })).status).toBe(200);
        expect(await testDb.media.findUniqueOrThrow({ where: { id: photo.id } })).toMatchObject({ memoryId: memory.id, detachedAt: null });
    });
});

describe("nhiều nơi cùng sửa", () => {
    const patch = (cookie: string, id: string, body: object) => server.call("PATCH", `/api/memories/${id}`, { cookie, body });

    it("bản đang sửa đã cũ → 409 CONFLICT, không ghi đè; bấm tim không làm bản đang sửa thành cũ", async () => {
        const { cookie } = await signedIn();
        const opened = await create(cookie, { title: "Gốc" });
        expect((await patch(cookie, opened.id, { isFavorite: true })).body).toMatchObject({ updatedAt: opened.updatedAt });

        const phone = await patch(cookie, opened.id, { title: "Từ điện thoại", baseUpdatedAt: opened.updatedAt });
        expect(phone.status).toBe(200);
        const laptop = await patch(cookie, opened.id, { title: "Từ laptop", baseUpdatedAt: opened.updatedAt });
        expect(laptop).toMatchObject({ status: 409, body: { code: "CONFLICT" } });
        expect((await server.call("GET", `/api/memories/${opened.id}`, { cookie })).body).toEqual(phone.body);

        const { updatedAt } = phone.body as MemoryDetail;
        expect((await patch(cookie, opened.id, { title: "Từ laptop", baseUpdatedAt: updatedAt })).status).toBe(200);
    });

    it("lưu bài và bấm tim cùng lúc: không bên nào mất", async () => {
        const { cookie } = await signedIn();
        const { id } = await create(cookie);
        for (let round = 1; round <= 8; round += 1) {
            const contentHtml = `<p>Lần ${round}</p>`;
            const isFavorite = round % 2 === 1;
            const results = await Promise.all([
                patch(cookie, id, { contentHtml }),
                patch(cookie, id, { isFavorite }),
                patch(cookie, id, { title: `Tên ${round}` }),
            ]);
            expect(results.map(({ status }) => status)).toEqual([200, 200, 200]);
            const { body } = await server.call("GET", `/api/memories/${id}`, { cookie });
            expect(body).toMatchObject({ contentHtml, isFavorite, title: `Tên ${round}` });
            expect((await list(cookie, `?q=${encodeURIComponent(`tên ${round} lần ${round}`)}`)).items).toHaveLength(1);
        }
    });

    it("tag có nửa emoji → 400, không phải 500", async () => {
        const { cookie } = await signedIn();
        const { id } = await create(cookie);
        expect((await patch(cookie, id, { tags: ["vui \ud83d"] })).status).toBe(400);
        expect((await patch(cookie, id, { tags: ["vui \ud83d\ude00"] })).status).toBe(200);
    });
});

describe("danh sách, tìm, lọc", () => {
    it.each(["newest", "oldest", "created"])("phân trang sort=%s không trùng, không sót dù nhiều bài cùng ngày", async sort => {
        const { user, cookie } = await signedIn();
        const dates = ["2024-05-01", "2024-05-01", "2024-05-01", "2024-05-01", "2023-01-01", "2025-01-01", "2024-05-02"];
        for (const memoryDate of dates) await seed(user.id, { memoryDate });

        const seen: MemoryCard[] = [];
        let cursor: string | null = null;
        let pages = 0;
        do {
            const page: MemoryPage = await list(cookie, `?sort=${sort}&limit=2${cursor ? `&cursor=${cursor}` : ""}`);
            seen.push(...page.items);
            cursor = page.nextCursor;
            pages += 1;
        } while (cursor);
        expect(pages).toBe(4);
        expect(new Set(seen.map(({ id }) => id)).size).toBe(dates.length);
        const order = seen.map(({ memoryDate }) => memoryDate);
        if (sort === "newest") expect(order).toEqual([...order].sort().reverse());
        if (sort === "oldest") expect(order).toEqual([...order].sort());
    });

    it("số bài vừa khít một trang thì không báo còn trang sau; cursor hỏng → 400", async () => {
        const { user, cookie } = await signedIn();
        await seed(user.id);
        await seed(user.id);
        expect((await list(cookie, "?limit=2")).nextCursor).toBeNull();
        const bad = await server.call("GET", "/api/memories?cursor=linhtinh", { cookie });
        expect(bad.status).toBe(400);
        expect(bad.body).toMatchObject({ code: "BAD_CURSOR" });
    });

    it("tìm không dấu và có dấu, trong tiêu đề, tag, nội dung; %, _ là ký tự thường", async () => {
        const { cookie } = await signedIn();
        await create(cookie, { title: "Đà Lạt" });
        await create(cookie, { title: "Bàn phím", tags: ["cơ khí"], contentHtml: "<p>Gõ <strong>rất</strong> êm</p>" });
        await create(cookie, { title: "Giảm 100% giá" });
        const search = async (q: string) => titles(await list(cookie, `?q=${encodeURIComponent(q)}`));
        expect(await search("da lat")).toEqual(["Đà Lạt"]);
        expect(await search("ĐÀ LẠT")).toEqual(["Đà Lạt"]);
        expect(await search("co khi")).toEqual(["Bàn phím"]);
        expect(await search("go rat em")).toEqual(["Bàn phím"]);
        expect(await search("100%")).toEqual(["Giảm 100% giá"]);
        expect(await search("_")).toEqual([]);
        expect(await search("không có gì")).toEqual([]);
    });

    it("lọc danh mục, yêu thích, năm; liệt kê các năm có kỷ niệm", async () => {
        const { cookie } = await signedIn();
        const tech = await create(cookie, { title: "tech", category: "TECH", memoryDate: "2022-12-31" });
        await create(cookie, { title: "trip", category: "TRAVEL", memoryDate: "2023-01-01" });
        await server.call("PATCH", `/api/memories/${tech.id}`, { cookie, body: { isFavorite: true } });
        expect(titles(await list(cookie, "?category=TRAVEL"))).toEqual(["trip"]);
        expect(titles(await list(cookie, "?favorite=1"))).toEqual(["tech"]);
        expect(titles(await list(cookie, "?year=2022"))).toEqual(["tech"]);
        expect(titles(await list(cookie, "?year=2022&category=TRAVEL"))).toEqual([]);
        expect((await server.call("GET", "/api/memories/years", { cookie })).body).toEqual({ years: [2023, 2022] });
    });
});

describe("ngày này năm xưa", () => {
    it("chỉ lấy cùng ngày, cùng tháng ở năm trước, bỏ thùng rác", async () => {
        const { user, cookie } = await signedIn();
        await seed(user.id, { title: "2020", memoryDate: "2020-12-26" });
        await seed(user.id, { title: "2023", memoryDate: "2023-12-26" });
        await seed(user.id, { title: "năm nay", memoryDate: "2026-12-26" });
        await seed(user.id, { title: "khác ngày", memoryDate: "2023-12-25" });
        await seed(user.id, { title: "đã xoá", memoryDate: "2022-12-26", deletedAt: new Date() });
        const res = await server.call("GET", "/api/memories/on-this-day?date=2026-12-26", { cookie });
        expect(titles(res.body as MemoryPage)).toEqual(["2023", "2020"]);
        expect((await server.call("GET", "/api/memories/on-this-day?date=2026-13-01", { cookie })).status).toBe(400);
    });

    it("29/2 chỉ khớp 29/2", async () => {
        const { user, cookie } = await signedIn();
        await seed(user.id, { title: "nhuận", memoryDate: "2020-02-29" });
        const on = async (date: string) =>
            titles((await server.call("GET", `/api/memories/on-this-day?date=${date}`, { cookie })).body as MemoryPage);
        expect(await on("2024-02-29")).toEqual(["nhuận"]);
        expect(await on("2025-02-28")).toEqual([]);
        expect(await on("2025-03-01")).toEqual([]);
    });
});

describe("thùng rác", () => {
    it("xoá → vào thùng rác, không xem hay sửa được → khôi phục", async () => {
        const { cookie } = await signedIn();
        const { id } = await create(cookie, { title: "Bài" });
        const path = `/api/memories/${id}`;
        expect((await server.call("DELETE", `${path}/permanent`, { cookie })).status).toBe(404); // chưa ở thùng rác
        expect((await server.call("DELETE", path, { cookie })).status).toBe(204);

        expect((await list(cookie)).items).toEqual([]);
        expect((await list(cookie, "?trash=1")).items[0]).toMatchObject({ id, deletedAt: expect.any(String) });
        expect((await server.call("GET", path, { cookie })).status).toBe(404);
        expect((await server.call("PATCH", path, { cookie, body: { title: "x" } })).status).toBe(404);
        expect((await server.call("DELETE", path, { cookie })).status).toBe(404);

        expect((await server.call("POST", `${path}/restore`, { cookie })).status).toBe(204);
        expect((await server.call("POST", `${path}/restore`, { cookie })).status).toBe(404);
        expect(titles(await list(cookie))).toEqual(["Bài"]);
        expect((await list(cookie, "?trash=1")).items).toEqual([]);
    });

    it("xoá vĩnh viễn: mất bài, mất ảnh, trả lại dung lượng", async () => {
        const { user, cookie } = await signedIn();
        const photo = await uploadImage(server, cookie, "CONTENT");
        const { id } = await create(cookie, { contentHtml: `<img src="/media/${photo.id}/md">` });
        await server.call("DELETE", `/api/memories/${id}`, { cookie });
        expect(storage.files.size).toBe(2);
        expect((await server.call("DELETE", `/api/memories/${id}/permanent`, { cookie })).status).toBe(204);
        expect(await testDb.memory.count()).toBe(0);
        expect(await testDb.media.count()).toBe(0);
        expect(storage.files.size).toBe(0);
        expect((await testDb.user.findUniqueOrThrow({ where: { id: user.id } })).storageUsed).toBe(0n);
    });

    it("storage lỗi lúc xoá: bài vẫn mất, file nằm hàng chờ và lần sau xoá được", async () => {
        const { cookie } = await signedIn();
        const { id } = await create(cookie);
        await server.call("DELETE", `/api/memories/${id}`, { cookie });
        storage.state.failing = true;
        expect((await server.call("DELETE", `/api/memories/${id}/permanent`, { cookie })).status).toBe(204);
        expect(await testDb.storageDeletion.count()).toBe(1);
        expect(storage.files.size).toBe(1);

        storage.state.failing = false;
        expect(await flushStorageDeletions(testDb, storage.driver, { olderThan: new Date(Date.now() - HOUR) })).toEqual({
            removed: 0,
            failed: 0,
        });
        expect(await flushStorageDeletions(testDb, storage.driver, { olderThan: new Date(Date.now() + HOUR) })).toEqual({
            removed: 1,
            failed: 0,
        });
        expect(storage.files.size).toBe(0);
        expect(await testDb.storageDeletion.count()).toBe(0);
    });
});

describe("job dọn dẹp", () => {
    it("thùng rác: quá 30 ngày thì xoá hẳn, 29 ngày còn nguyên", async () => {
        const { user } = await signedIn();
        const now = new Date();
        await seed(user.id, { title: "31 ngày", deletedAt: new Date(now.getTime() - 31 * DAY) });
        await seed(user.id, { title: "29 ngày", deletedAt: new Date(now.getTime() - 29 * DAY) });
        await seed(user.id, { title: "chưa xoá" });
        expect(await sweepTrash(testDb, storage.driver, now)).toBe(1);
        expect((await testDb.memory.findMany()).map(({ title }) => title).sort()).toEqual(["29 ngày", "chưa xoá"].sort());
        expect(await testDb.media.count()).toBe(2);
    });

    it("ảnh thừa: quá 24 giờ mới xoá, ảnh đang dùng và ảnh đại diện thì giữ", async () => {
        const { user, cookie } = await signedIn();
        const memory = await create(cookie);
        const orphan = await uploadImage(server, cookie, "CONTENT");
        const avatar = await testDb.media.create({
            data: { ownerId: user.id, kind: "AVATAR", storageKey: "u_x/avatar", width: 1, height: 1, bytes: 1, lqip: "data:," },
        });
        expect(await sweepOrphanMedia(testDb, storage.driver, new Date(Date.now() + 23 * HOUR))).toBe(0);
        expect(await sweepOrphanMedia(testDb, storage.driver, new Date(Date.now() + 25 * HOUR))).toBe(1);

        const left = (await testDb.media.findMany()).map(({ id }) => id).sort();
        expect(left).toEqual([memory.thumbnail.id, avatar.id].sort());
        expect(left).not.toContain(orphan.id);
        const kept = await testDb.media.findUniqueOrThrow({ where: { id: memory.thumbnail.id } });
        expect(Number((await testDb.user.findUniqueOrThrow({ where: { id: user.id } })).storageUsed)).toBe(kept.bytes);
    });
});

describe("quyền riêng tư", () => {
    it("log không chứa chữ người dùng tìm kiếm", async () => {
        const lines: string[] = [];
        const logger = createLogger("info", { write: line => void lines.push(line) });
        const logged = await startTestServer({}, {}, { logger });
        const { cookie } = await signedIn();
        const headers = { referer: "http://localhost:5173/wall?q=bi-mat" };
        await logged.call("GET", "/api/memories?q=bi-mat", { cookie, headers });
        await logged.close();
        const log = lines.join("");
        expect(log).toContain('"path":"/api/memories"');
        expect(log).not.toContain("bi-mat");
        expect(log).not.toContain("memory_session");
    });

    it("IDOR: B nhận 404 ở mọi thao tác trên kỷ niệm của A, dữ liệu của A không đổi", async () => {
        const a = await signedIn();
        const b = await signedIn();
        const live = await create(a.cookie, { title: "Của A", memoryDate: "2020-12-26" });
        const trashed = await seed(a.user.id, { title: "Rác của A", deletedAt: new Date() });
        const attempts: [string, string, unknown?][] = [
            ["GET", `/api/memories/${live.id}`],
            ["PATCH", `/api/memories/${live.id}`, { title: "hack" }],
            ["PATCH", `/api/memories/${live.id}`, { isFavorite: true }],
            ["DELETE", `/api/memories/${live.id}`],
            ["POST", `/api/memories/${trashed.id}/restore`],
            ["DELETE", `/api/memories/${trashed.id}/permanent`],
        ];
        for (const [method, path, body] of attempts) {
            const res = await server.call(method, path, { cookie: b.cookie, body });
            expect(res.status, `${method} ${path}`).toBe(404);
            expect(res.body).toMatchObject({ code: "NOT_FOUND" });
        }
        for (const query of ["", "?trash=1", "?q=cua", "?year=2020"]) expect((await list(b.cookie, query)).items).toEqual([]);
        expect((await server.call("GET", "/api/memories/years", { cookie: b.cookie })).body).toEqual({ years: [] });
        expect((await server.call("GET", "/api/memories/on-this-day?date=2026-12-26", { cookie: b.cookie })).body).toEqual({ items: [] });

        expect((await server.call("GET", `/api/memories/${live.id}`, { cookie: a.cookie })).body).toEqual(live);
        expect(await testDb.memory.count({ where: { userId: a.user.id } })).toBe(2);
    });

    it("chưa đăng nhập → 401 ở mọi route", async () => {
        const attempts = [
            ["GET", "/api/memories"],
            ["POST", "/api/memories"],
            ["GET", "/api/memories/years"],
            ["GET", "/api/memories/on-this-day?date=2026-12-26"],
            ["GET", "/api/memories/abc"],
            ["DELETE", "/api/memories/abc/permanent"],
        ] as const;
        for (const [method, path] of attempts) expect((await server.call(method, path)).status, `${method} ${path}`).toBe(401);
    });

    it("xoá tài khoản xoá luôn kỷ niệm, thùng rác và mọi file ảnh, không đụng người khác", async () => {
        const a = await signedIn();
        const b = await signedIn();
        await create(a.cookie);
        const trashed = await create(a.cookie);
        await server.call("DELETE", `/api/memories/${trashed.id}`, { cookie: a.cookie });
        await uploadImage(server, a.cookie, "CONTENT");
        const kept = await create(b.cookie);
        expect(storage.files.size).toBe(4);

        expect((await server.call("DELETE", "/api/me", { cookie: a.cookie, body: { confirm: "DELETE" } })).status).toBe(204);
        expect((await testDb.memory.findMany()).map(({ id }) => id)).toEqual([kept.id]);
        expect(await testDb.media.count()).toBe(1);
        await vi.waitFor(async () => {
            expect(storage.files.size).toBe(1);
            expect(await testDb.storageDeletion.count()).toBe(0);
        });
    });
});
