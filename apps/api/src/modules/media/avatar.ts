import { setTimeout as delay } from "node:timers/promises";
import type { Logger } from "pino";
import type { Db } from "../../lib/db";
import { storeAvatar } from "./media.service";
import type { StorageDriver } from "./storage";

/** Chỉ tải ảnh từ máy chủ ảnh của Google và GitHub, không theo URL lạ (chống SSRF) */
const ALLOWED_HOSTS = new Set(["lh3.googleusercontent.com", "avatars.githubusercontent.com"]);
const MAX_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 5000;
/** Đăng nhập chờ ảnh đại diện nhiều nhất chừng này; chậm hơn thì vào trước, ảnh tải tiếp ở nền */
const SIGN_IN_WAIT_MS = 2500;

export type AvatarDeps = { db: Db; storage: StorageDriver; fetchImpl: typeof fetch };

export async function downloadAvatar(address: string, fetchImpl: typeof fetch): Promise<Buffer> {
    const url = new URL(address);
    if (url.protocol !== "https:" || url.port !== "" || !ALLOWED_HOSTS.has(url.hostname)) throw new Error("Avatar host not allowed");
    const response = await fetchImpl(url, { redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok || !response.body) throw new Error(`Avatar download failed with ${response.status}`);

    // Đếm trong lúc tải, không tin Content-Length
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
        size += chunk.length;
        if (size > MAX_BYTES) throw new Error("Avatar is too large");
        chunks.push(chunk);
    }
    return Buffer.concat(chunks);
}

/** User chưa có ảnh đại diện thì lấy từ nhà cung cấp. Lỗi chỉ ghi log, mạng chậm không giữ chân: không được làm hỏng đăng nhập. */
export async function ensureAvatar(...args: Parameters<typeof importAvatar>): Promise<void> {
    await Promise.race([importAvatar(...args), delay(SIGN_IN_WAIT_MS, undefined, { ref: false })]);
}

async function importAvatar(
    { db, storage, fetchImpl }: AvatarDeps,
    logger: Pick<Logger, "warn">,
    userId: string,
    address: string | null | undefined,
): Promise<void> {
    if (!address) return;
    try {
        if (await db.media.findFirst({ where: { ownerId: userId, kind: "AVATAR" }, select: { id: true } })) return;
        await storeAvatar(db, storage, userId, await downloadAvatar(address, fetchImpl));
    } catch (error) {
        logger.warn({ err: error, userId }, "Avatar import failed");
    }
}
