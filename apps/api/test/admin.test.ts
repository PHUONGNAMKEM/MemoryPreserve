import { DEFAULT_SITE_SETTINGS, type AdminSettings, type Me, type SiteInfo } from "@memory/shared";
import type { User } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createUser, loginAs, startTestServer, testDb, type TestServer } from "./helpers";
import { fakeStorage, makeImage, uploadForm, uploadImage } from "./media.helpers";

const storage = fakeStorage();
let server: TestServer;
let admin: User;
let adminCookie: string;
let userCookie: string;

beforeAll(async () => {
    server = await startTestServer({ ADMIN_EMAILS: "admin@example.com" }, {}, { storage: storage.driver });
});
afterAll(() => server.close());
beforeEach(async () => {
    admin = await createUser({ role: "ADMIN", email: "admin@example.com" });
    adminCookie = await loginAs(admin);
    userCookie = await loginAs(await createUser());
});

const patch = (body: unknown) => server.call("PATCH", "/api/admin/settings", { cookie: adminCookie, body });
const putQr = async (color?: string) =>
    server.call("PUT", "/api/admin/donate-qr", {
        cookie: adminCookie,
        form: uploadForm(await makeImage({ width: 300, height: 300, color })),
    });
const site = async () => (await server.call("GET", "/api/site")).body as SiteInfo;

const DONATE = {
    bank: "Ngân hàng Mẫu",
    accountNo: "0000 1111 2222",
    holder: "NGUYEN VAN MAU",
    message: { vi: "Cảm ơn!", en: "Thanks!" },
};

describe("quyền", () => {
    it.each([
        ["GET", "/api/admin/settings"],
        ["PATCH", "/api/admin/settings"],
        ["PUT", "/api/admin/donate-qr"],
        ["DELETE", "/api/admin/donate-qr"],
        ["GET", "/api/admin/unknown"],
    ])("%s %s: khách và người thường nhận 404", async (method, path) => {
        for (const cookie of [undefined, userCookie]) {
            const res = await server.call(method, path, { cookie, ...(method === "PATCH" && { body: { defaultQuotaMB: 5000 } }) });
            expect(res).toMatchObject({ status: 404, body: { code: "NOT_FOUND" } });
        }
        expect(await testDb.setting.count()).toBe(0);
    });

    it("đã gỡ khỏi ADMIN_EMAILS thì phiên cũ mất quyền ngay, không chờ đăng nhập lại", async () => {
        const former = await loginAs(await createUser({ role: "ADMIN", email: "former@example.com" }));
        expect((await server.call("GET", "/api/admin/settings", { cookie: former })).status).toBe(404);
        expect((await server.call("GET", "/api/admin/settings", { cookie: adminCookie })).status).toBe(200);
    });

    it("admin không xem được ảnh và kỷ niệm riêng của người khác", async () => {
        const photo = await uploadImage(server, userCookie);
        const memory = await server.call("POST", "/api/memories", {
            cookie: userCookie,
            body: { thumbnailId: photo.id, memoryDate: "2024-07-15" },
        });
        expect(memory.status).toBe(201);
        const { id } = memory.body as { id: string };
        for (const path of [`/media/${photo.id}/lg`, `/api/memories/${id}`]) {
            expect((await server.call("GET", path, { cookie: adminCookie })).status).toBe(404);
        }
    });
});

describe("cài đặt", () => {
    it("chưa đặt gì: trả mặc định, phần công khai trống", async () => {
        const res = await server.call("GET", "/api/admin/settings", { cookie: adminCookie });
        expect(res).toMatchObject({ status: 200, body: { ...DEFAULT_SITE_SETTINGS, donateQr: null } });
        expect(await site()).toEqual({ donate: null, contact: null, announcement: null });
    });

    it("sửa từng phần, khách thấy ngay, nhật ký ghi giá trị cũ và mới", async () => {
        expect((await patch({ donate: DONATE })).body).toMatchObject({ donate: DONATE, contact: "" });
        const res = await patch({
            contact: "https://example.com/lien-he",
            announcement: { enabled: true, vi: "Bảo trì 22h", en: "" },
        });
        expect(res).toMatchObject({ status: 200, body: { donate: DONATE, contact: "https://example.com/lien-he" } });
        expect(await site()).toEqual({
            donate: { ...DONATE, qr: null },
            contact: "https://example.com/lien-he",
            announcement: { vi: "Bảo trì 22h", en: "" },
        });

        // Gửi lại y nguyên thì không ghi thêm
        await patch({ donate: DONATE });
        await patch({ donate: { ...DONATE, accountNo: "9999" } });
        const logs = await testDb.auditLog.findMany({
            where: { action: "settings.update", targetId: "donate" },
            orderBy: { createdAt: "asc" },
        });
        expect(logs).toHaveLength(2);
        expect(logs[1]).toMatchObject({
            actorId: admin.id,
            details: { from: { accountNo: "0000 1111 2222" }, to: { accountNo: "9999" } },
        });
    });

    it("tắt thông báo thì khách không nhận được nội dung", async () => {
        await patch({ announcement: { enabled: false, vi: "Nháp", en: "Draft" } });
        expect((await site()).announcement).toBeNull();
    });

    it.each([
        ["liên hệ không phải email hay https", { contact: "javascript:alert(1)" }],
        ["liên hệ http", { contact: "http://example.com" }],
        ["hạn mức quá nhỏ", { defaultQuotaMB: 1 }],
        ["bật thông báo mà chưa có chữ", { announcement: { enabled: true, vi: " ", en: "Hi" } }],
        ["số tài khoản có ký tự lạ", { donate: { ...DONATE, accountNo: "<b>1</b>" } }],
        ["phần lạ", { communityEnabled: true }],
    ])("%s → 400, không lưu gì", async (_name, body) => {
        expect(await patch(body)).toMatchObject({ status: 400, body: { code: "BAD_INPUT" } });
        expect(await testDb.setting.count()).toBe(0);
    });

    it("hạn mức chung áp cho người chưa được đặt riêng, và chặn tải lên thật", async () => {
        const special = await loginAs(await createUser({ storageQuotaMB: 250 }));
        await patch({ defaultQuotaMB: 10 });
        const quotaOf = async (cookie: string) => ((await server.call("GET", "/api/me", { cookie })).body as Me).storage.quotaBytes;
        expect(await quotaOf(userCookie)).toBe(10 * 1024 * 1024);
        expect(await quotaOf(special)).toBe(250 * 1024 * 1024);

        const full = await loginAs(await createUser({ storageUsed: 10n * 1024n * 1024n }));
        const form = uploadForm(await makeImage(), "THUMBNAIL");
        expect(await server.call("POST", "/api/media", { cookie: full, form })).toMatchObject({
            status: 413,
            body: { code: "QUOTA_EXCEEDED" },
        });
    });
});

describe("mã QR ủng hộ", () => {
    const usedByAdmin = async () => Number((await testDb.user.findUniqueOrThrow({ where: { id: admin.id } })).storageUsed);

    it("ai cũng xem được, không tính hạn mức; thay thì ảnh cũ bị xoá; gỡ được", async () => {
        const first = ((await putQr()).body as AdminSettings).donateQr!;
        const res = await server.call("GET", `/media/${first.id}/lg`);
        expect(res.status).toBe(200);
        expect(res.headers.get("cache-control")).toBe("public, max-age=3600");
        expect((await site()).donate?.qr).toEqual(first);
        expect(await usedByAdmin()).toBe(0);

        const second = ((await putQr("#993333")).body as AdminSettings).donateQr!;
        expect(second.id).not.toBe(first.id);
        expect((await server.call("GET", `/media/${first.id}/lg`)).status).toBe(404);
        expect(await testDb.media.count({ where: { kind: "SYSTEM" } })).toBe(1);

        const removed = await server.call("DELETE", "/api/admin/donate-qr", { cookie: adminCookie });
        expect(removed.body).toMatchObject({ donateQr: null });
        expect((await server.call("GET", `/media/${second.id}/lg`)).status).toBe(404);
        expect((await site()).donate).toBeNull();
        expect(await testDb.storageDeletion.count()).toBe(0);
        expect(await usedByAdmin()).toBe(0);
    });

    it("file không phải ảnh → 400; người dùng không tự tải được ảnh loại SYSTEM", async () => {
        const form = uploadForm(Buffer.from("<svg onload=alert(1)>"));
        expect(await server.call("PUT", "/api/admin/donate-qr", { cookie: adminCookie, form })).toMatchObject({ status: 400 });
        const sneaky = uploadForm(await makeImage(), "SYSTEM");
        expect((await server.call("POST", "/api/media", { cookie: userCookie, form: sneaky })).status).toBe(400);
    });

    it("admin xoá tài khoản thì trang chỉ mất mã QR, không lỗi", async () => {
        await patch({ donate: DONATE });
        await putQr();
        await server.call("DELETE", "/api/me", { cookie: adminCookie, body: { confirm: "DELETE" } });
        expect((await site()).donate).toEqual({ ...DONATE, qr: null });
    });
});
