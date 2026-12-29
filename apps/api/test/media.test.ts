import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { LIMITS, type Me, type MediaInfo } from "@memory/shared";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createLogger } from "../src/lib/logger";
import { createRateLimiter } from "../src/lib/rate.limiter";
import { downloadAvatar } from "../src/modules/media/avatar";
import { redactCredentials } from "../src/modules/media/cloudinary.driver";
import { MAX_INPUT_PIXELS, sniffImage } from "../src/modules/media/image";
import { createLocalDriver } from "../src/modules/media/local.driver";
import { reconcileStorageUsed } from "../src/modules/media/media.service";
import { createUser, fakeProvider, loginAs, oauthLogin, startTestServer, testDb, type TestServer } from "./helpers";
import { fakeStorage, makeImage, uploadForm, uploadImage } from "./media.helpers";

const google = fakeProvider("google");
const fetchImpl = vi.fn<typeof fetch>();
let storage: ReturnType<typeof fakeStorage>;
let server: TestServer;

beforeAll(async () => {
    storage = fakeStorage();
    server = await startTestServer({}, { google: google.client }, { storage: storage.driver, fetchImpl });
});

afterAll(async () => {
    await server.close();
});

beforeEach(() => {
    storage.files.clear();
    Object.assign(storage.state, { failing: false, puts: 0, opens: 0 });
    fetchImpl.mockReset();
});

async function signedIn(data: { storageQuotaMB?: number } = {}) {
    const user = await createUser();
    if (data.storageQuotaMB !== undefined) await testDb.user.update({ where: { id: user.id }, data });
    return { user, cookie: await loginAs(user) };
}

const usedBy = async (id: string) => Number((await testDb.user.findUniqueOrThrow({ where: { id } })).storageUsed);

const send = (cookie: string, file: Buffer | null, kind: string | undefined = "CONTENT", type?: string) =>
    server.call("POST", "/api/media", { cookie, form: uploadForm(file, kind, type) });

describe("POST /api/media", () => {
    it.each(["jpeg", "png", "webp"] as const)("nhận ảnh %s, lưu thành WebP, cộng dung lượng", async format => {
        const { user, cookie } = await signedIn();
        const res = await send(cookie, await makeImage({ format }), "THUMBNAIL");
        expect(res.status).toBe(201);
        const info = res.body as MediaInfo;
        expect(info).toEqual({
            id: expect.any(String),
            width: 80,
            height: 100,
            lqip: expect.stringMatching(/^data:image\/webp;base64,/),
        });
        const [stored] = [...storage.files.values()];
        expect(stored && sniffImage(stored)).toBe("webp");
        expect(await usedBy(user.id)).toBe((stored?.length ?? 0) + 100);
        expect(await testDb.storageDeletion.count()).toBe(0);
    });

    it("chưa đăng nhập → 401; sai Origin → 403", async () => {
        const form = uploadForm(await makeImage(), "CONTENT");
        expect((await server.call("POST", "/api/media", { form })).status).toBe(401);
        const { cookie } = await signedIn();
        expect((await server.call("POST", "/api/media", { cookie, form, origin: "https://evil.example" })).status).toBe(403);
    });

    it("kiểm nội dung file chứ không tin Content-Type → 400 BAD_IMAGE", async () => {
        const { user, cookie } = await signedIn();
        const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
        const fakes: [string, Buffer][] = [
            ["PNG giả", Buffer.from("this is not a png at all, just text")],
            ["PNG chỉ có phần đầu", Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)])],
            ["SVG", svg],
            ["GIF", await makeImage({ format: "gif" })],
            ["rỗng", Buffer.alloc(0)],
            ["JPEG cụt", (await makeImage({ width: 400, height: 500 })).subarray(0, 700)],
        ];
        for (const [name, file] of fakes) {
            const res = await send(cookie, file, "CONTENT", "image/png");
            expect(res.status, name).toBe(400);
            expect(res.body, name).toMatchObject({ code: "BAD_IMAGE" });
        }
        expect((await send(cookie, null)).body).toMatchObject({ code: "BAD_IMAGE" });
        expect(storage.state.puts).toBe(0);
        expect(await usedBy(user.id)).toBe(0);
    });

    it("loại ảnh lạ (kể cả AVATAR) → 400 BAD_INPUT", async () => {
        const { cookie } = await signedIn();
        for (const kind of ["AVATAR", "OTHER"]) {
            expect((await send(cookie, await makeImage(), kind)).body).toMatchObject({ code: "BAD_INPUT" });
        }
    });

    it("file lớn hơn 10 MB → 413 FILE_TOO_LARGE", async () => {
        const { cookie } = await signedIn();
        const res = await send(cookie, Buffer.alloc(LIMITS.uploadMaxMB * 1024 * 1024 + 1, 1));
        expect(res.status).toBe(413);
        expect(res.body).toMatchObject({ code: "FILE_TOO_LARGE" });
    });

    it("ảnh bom (quá nhiều điểm ảnh) → 400, server vẫn chạy", async () => {
        const { cookie } = await signedIn();
        const side = Math.ceil(Math.sqrt(MAX_INPUT_PIXELS)) + 10;
        const bomb = await makeImage({ width: side, height: side, format: "png" });
        expect(bomb.length).toBeLessThan(1024 * 1024);
        expect((await send(cookie, bomb)).body).toMatchObject({ code: "BAD_IMAGE" });
        expect((await send(cookie, await makeImage())).status).toBe(201);
    });

    it("xoá EXIF/GPS và xoay ảnh theo Orientation trước khi xoá", async () => {
        const { cookie } = await signedIn();
        const photo = await sharp({ create: { width: 100, height: 80, channels: 3, background: "#884422" } })
            .withExif({
                IFD0: { Make: "SecretCamera" },
                IFD3: { GPSLatitudeRef: "N", GPSLatitude: "10/1 46/1 0/1" },
            })
            .withMetadata({ orientation: 6 })
            .jpeg()
            .toBuffer();
        expect(await sharp(photo).metadata()).toMatchObject({ width: 100, height: 80, orientation: 6 });
        expect(photo.includes("SecretCamera")).toBe(true);

        const res = await send(cookie, photo, "THUMBNAIL");
        expect(res.body).toMatchObject({ width: 80, height: 100 }); // chụp dọc: 100×80 xoay thành 80×100
        const [stored] = [...storage.files.values()];
        const metadata = await sharp(stored).metadata();
        expect(metadata.exif).toBeUndefined();
        expect(metadata.orientation).toBeUndefined();
        expect(stored?.includes("SecretCamera")).toBe(false);
    });

    it("thumbnail phải theo tỉ lệ 4:5 → BAD_ASPECT; ảnh trong bài thì tỉ lệ nào cũng được", async () => {
        const { cookie } = await signedIn();
        const wide = await makeImage({ width: 200, height: 100 });
        expect((await send(cookie, wide, "THUMBNAIL")).body).toMatchObject({ code: "BAD_ASPECT" });
        expect((await send(cookie, wide, "CONTENT")).status).toBe(201);
        // Lệch một điểm ảnh do làm tròn vẫn nhận
        expect((await send(cookie, await makeImage({ width: 801, height: 1000 }), "THUMBNAIL")).status).toBe(201);
    });

    it("ảnh lớn được thu về cạnh dài 2000px", async () => {
        const { cookie } = await signedIn();
        const res = await send(cookie, await makeImage({ width: 2400, height: 3000 }), "THUMBNAIL");
        expect(res.body).toMatchObject({ width: 1600, height: 2000 });
    });

    it("hết hạn mức → 413 QUOTA_EXCEEDED, không đưa gì lên storage", async () => {
        const { user, cookie } = await signedIn({ storageQuotaMB: 1 });
        await testDb.user.update({ where: { id: user.id }, data: { storageUsed: 1024 * 1024 - 10 } });
        const res = await send(cookie, await makeImage());
        expect(res.status).toBe(413);
        expect(res.body).toMatchObject({ code: "QUOTA_EXCEEDED" });
        expect(storage.state.puts).toBe(0);
        expect(await usedBy(user.id)).toBe(1024 * 1024 - 10);
    });

    it("gửi song song không vượt được hạn mức", async () => {
        const { user, cookie } = await signedIn({ storageQuotaMB: 1 });
        const file = await makeImage();
        const { data } = await sharp(file).rotate().webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
        // Chỗ trống vừa đủ cho một ảnh
        await testDb.user.update({ where: { id: user.id }, data: { storageUsed: 1024 * 1024 - data.length } });
        const results = await Promise.all([1, 2, 3, 4].map(() => send(cookie, file)));
        expect(results.map(({ status }) => status).sort()).toEqual([201, 413, 413, 413]);
    });

    it("storage lỗi → 502 STORAGE_UNAVAILABLE, trả lại dung lượng, file dở nằm trong hàng chờ xoá", async () => {
        const { user, cookie } = await signedIn();
        storage.state.failing = true;
        const res = await send(cookie, await makeImage());
        expect(res.status).toBe(502);
        expect(res.body).toEqual({ message: "Image storage is unavailable", code: "STORAGE_UNAVAILABLE" });
        expect(await usedBy(user.id)).toBe(0);
        expect(await testDb.media.count()).toBe(0);
        expect(await testDb.storageDeletion.count()).toBe(1);
    });

    it("quá 30 ảnh trong 10 phút → 429 RATE_LIMITED, không ảnh hưởng người khác", async () => {
        const { cookie } = await signedIn();
        for (let i = 0; i < LIMITS.uploadBurst; i += 1) expect((await send(cookie, null)).status).toBe(400);
        const limited = await send(cookie, await makeImage());
        expect(limited.status).toBe(429);
        expect(limited.body).toMatchObject({ code: "RATE_LIMITED" });
        expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
        expect((await send((await signedIn()).cookie, await makeImage())).status).toBe(201);
    });
});

describe("đối chiếu dung lượng", () => {
    it("trả lại chỗ giữ bị bỏ quên khi server tắt giữa chừng; đang có ảnh tải lên thì chưa đụng", async () => {
        const { user, cookie } = await signedIn();
        await uploadImage(server, cookie);
        const { storageUsed: real } = await testDb.user.findUniqueOrThrow({ where: { id: user.id } });
        await testDb.user.update({ where: { id: user.id }, data: { storageUsed: { increment: 5000 } } });
        const used = async () => (await testDb.user.findUniqueOrThrow({ where: { id: user.id } })).storageUsed;
        const hourAgo = new Date(Date.now() - 60 * 60 * 1000);

        const uploading = await testDb.storageDeletion.create({ data: { storageKey: `u_${user.id}/dang-tai` } });
        await reconcileStorageUsed(testDb, hourAgo);
        expect(await used()).toBe(real + 5000n);

        await testDb.storageDeletion.delete({ where: { storageKey: uploading.storageKey } });
        await reconcileStorageUsed(testDb, hourAgo);
        expect(await used()).toBe(real);
    });
});

describe("bộ giới hạn tần suất", () => {
    it("cửa sổ trượt: hết hạn thì được gửi tiếp", () => {
        let time = 0;
        const limiter = createRateLimiter({ limit: 2, windowMs: 10_000, now: () => time });
        expect([limiter.take("a"), limiter.take("a")]).toEqual([0, 0]);
        time = 4000;
        expect(limiter.take("a")).toBe(6);
        expect(limiter.take("b")).toBe(0);
        time = 10_001;
        expect(limiter.take("a")).toBe(0);
    });
});

describe("GET /media/:id/:variant", () => {
    it("chủ ảnh xem được mọi cỡ, cache riêng tư và phải hỏi lại", async () => {
        const { cookie } = await signedIn();
        const { id } = await uploadImage(server, cookie);
        for (const variant of ["thumb", "md", "lg"]) {
            const res = await server.call("GET", `/media/${id}/${variant}`, { cookie });
            expect(res.status).toBe(200);
            expect(res.headers.get("content-type")).toBe("image/webp");
            expect(res.headers.get("cache-control")).toBe("private, no-cache");
            expect(res.headers.get("x-content-type-options")).toBe("nosniff");
        }
    });

    it("ETag khớp → 304 không gọi storage; đăng xuất rồi thì 404 dù còn ETag", async () => {
        const { cookie } = await signedIn();
        const { id } = await uploadImage(server, cookie);
        const etag = (await server.call("GET", `/media/${id}/md`, { cookie })).headers.get("etag") ?? "";
        // fetch của Node tự thêm "Cache-Control: no-cache" khi có If-None-Match; trình duyệt thì gửi max-age=0
        const headers = { "if-none-match": etag, "cache-control": "max-age=0" };
        const opens = storage.state.opens;
        expect((await server.call("GET", `/media/${id}/md`, { cookie, headers })).status).toBe(304);
        expect(storage.state.opens).toBe(opens);

        await server.call("POST", "/api/auth/logout", { cookie });
        expect((await server.call("GET", `/media/${id}/md`, { cookie, headers })).status).toBe(404);
    });

    it("IDOR: người khác, khách, ảnh không có, cỡ lạ đều nhận 404 giống hệt nhau", async () => {
        const owner = await signedIn();
        const other = await signedIn();
        const { id } = await uploadImage(server, owner.cookie);
        const responses = [
            await server.call("GET", `/media/${id}/md`, { cookie: other.cookie }),
            await server.call("GET", `/media/${id}/md`),
            await server.call("GET", "/media/khongcoanhnaynhe12345/md", { cookie: owner.cookie }),
            await server.call("GET", `/media/${id}/original`, { cookie: owner.cookie }),
        ];
        for (const res of responses) {
            expect(res.status).toBe(404);
            expect(res.body).toEqual({ message: "Not found", code: "NOT_FOUND" });
        }
    });

    it("storage lỗi → 502 và không được cache", async () => {
        const { cookie } = await signedIn();
        const { id } = await uploadImage(server, cookie);
        storage.state.failing = true;
        const res = await server.call("GET", `/media/${id}/md`, { cookie });
        expect(res.status).toBe(502);
        expect(res.body).toMatchObject({ code: "STORAGE_UNAVAILABLE" });
        expect(res.headers.get("cache-control")).toBe("no-store");
        expect(res.headers.get("etag")).not.toContain(id);
    });

    it("kho ảnh đứt giữa lúc đang gửi: cắt kết nối và ghi vào log", async () => {
        const lines: string[] = [];
        const logger = createLogger("info", { write: line => void lines.push(line) });
        const broken = {
            ...storage.driver,
            open: async () => ({
                body: Readable.from(
                    (async function* () {
                        yield Buffer.alloc(1000);
                        await new Promise(resolve => setTimeout(resolve, 50));
                        throw new Error("upstream reset");
                    })(),
                ),
            }),
        };
        const logged = await startTestServer({}, {}, { storage: broken, logger });
        const { cookie } = await signedIn();
        const { id } = await uploadImage(logged, cookie);
        await expect(logged.call("GET", `/media/${id}/md`, { cookie })).rejects.toThrow();
        await vi.waitFor(() => expect(lines.join("")).toContain("Image stream interrupted"));
        await logged.close();
    });
});

describe("ảnh đại diện", () => {
    const avatarUrl = "https://lh3.googleusercontent.com/a/photo=s256-c";
    const profile = { providerAccountId: "g-1", email: "a@example.com", emailVerified: true, displayName: "An", avatarUrl };
    const imageResponse = async () => new Response(new Uint8Array(await makeImage({ width: 256, height: 256 })));
    const meOf = async (cookie: string | undefined) => (await server.call("GET", "/api/me", { cookie })).body as Me;

    it("tải về một lần lúc đăng nhập, không tính hạn mức", async () => {
        fetchImpl.mockImplementation(imageResponse);
        const first = await oauthLogin(server, google, "google", profile);
        const me = await meOf(first.session);
        expect(me.avatarUrl).toMatch(/^\/media\/[a-z0-9]+\/lg$/);
        expect(me.storage).toEqual({ usedBytes: 0, quotaBytes: LIMITS.defaultQuotaMB * 1024 * 1024 });
        expect((await server.call("GET", me.avatarUrl ?? "", { cookie: first.session })).status).toBe(200);

        await oauthLogin(server, google, "google", profile);
        expect(fetchImpl).toHaveBeenCalledTimes(1);
    });

    it("tải lỗi hoặc storage lỗi vẫn đăng nhập được", async () => {
        fetchImpl.mockRejectedValueOnce(new Error("network"));
        const first = await oauthLogin(server, google, "google", profile);
        expect((await meOf(first.session)).avatarUrl).toBeNull();

        fetchImpl.mockImplementation(imageResponse);
        storage.state.failing = true;
        const second = await oauthLogin(server, google, "google", profile);
        expect((await meOf(second.session)).avatarUrl).toBeNull();
    });

    it("nhà cung cấp trả ảnh chậm thì không giữ chân đăng nhập", async () => {
        fetchImpl.mockImplementation(() => new Promise(() => {}));
        const started = Date.now();
        const { session } = await oauthLogin(server, google, "google", profile);
        expect(session).toBeDefined();
        expect(Date.now() - started).toBeLessThan(4500);
    });

    it.each([
        "https://evil.example/a.png",
        "http://lh3.googleusercontent.com/a",
        "https://lh3.googleusercontent.com:8443/a",
        "https://lh3.googleusercontent.com@evil.example/a",
        "https://127.0.0.1/a",
        "file:///etc/passwd",
    ])("chống SSRF: không tải từ %s", async address => {
        await expect(downloadAvatar(address, fetchImpl)).rejects.toThrow("not allowed");
        expect(fetchImpl).not.toHaveBeenCalled();
    });

    it("không theo chuyển hướng, dừng khi file quá 2 MB", async () => {
        fetchImpl.mockResolvedValue(new Response(new Uint8Array(2 * 1024 * 1024 + 1)));
        await expect(downloadAvatar(avatarUrl, fetchImpl)).rejects.toThrow("too large");
        expect(fetchImpl.mock.calls[0]?.[1]).toMatchObject({ redirect: "error" });
    });
});

describe("driver Cloudinary", () => {
    it("che key và secret trong thông báo lỗi trước khi ghi log", () => {
        const credentials = { apiKey: "123456", apiSecret: "s3cret-value" };
        expect(redactCredentials("Invalid api_key 123456", credentials)).toBe("Invalid api_key [redacted]");
        expect(redactCredentials("Invalid Signature. s3cret-value s3cret-value", credentials)).not.toContain("s3cret-value");
    });
});

describe("driver lưu trên đĩa (máy dev, CI)", () => {
    it("lưu đủ 3 cỡ, đọc lại được, xoá sạch, chặn khoá ra ngoài thư mục", async () => {
        const root = await mkdtemp(path.join(tmpdir(), "memory-media-"));
        try {
            const driver = createLocalDriver(root);
            const webp = await makeImage({ width: 1600, height: 2000, format: "webp" });
            const { bytes } = await driver.put("u_1/abc", webp);
            expect(bytes).toBeGreaterThan(webp.length);

            const widths: Record<string, number | undefined> = {};
            for (const variant of ["thumb", "md", "lg"] as const) {
                const file = await driver.open("u_1/abc", variant);
                const chunks: Buffer[] = [];
                for await (const chunk of file?.body ?? []) chunks.push(chunk as Buffer);
                widths[variant] = (await sharp(Buffer.concat(chunks)).metadata()).width;
            }
            expect(widths).toEqual({ thumb: 480, md: 960, lg: 1600 });

            await driver.remove("u_1/abc");
            await driver.remove("u_1/abc");
            expect(await driver.open("u_1/abc", "lg")).toBeNull();
            await expect(driver.open("../../secret", "lg")).rejects.toThrow("Invalid storage key");
        } finally {
            await rm(root, { recursive: true, force: true });
        }
    });
});
