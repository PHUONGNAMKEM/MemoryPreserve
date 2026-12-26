import { randomBytes } from "node:crypto";
import { LIMITS, type MediaInfo, type UploadKind } from "@memory/shared";
import type { Media, Prisma, User } from "@prisma/client";
import type { Db } from "../../lib/db";
import { HttpError } from "../../lib/http.error";
import { processImage, type ProcessedImage } from "./image";
import type { StorageDriver } from "./storage";

export type Tx = Prisma.TransactionClient;

const MB = 1024 * 1024;
const DELETE_CONCURRENCY = 8;
/** Hoa văn chỉ hiện ở viền mỏng nên không cần lớn như ảnh */
const TEXTURE_MAX_SIDE = 1200;

/** Ảnh đại diện và ảnh của trang không tính vào hạn mức */
const UNMETERED: readonly Media["kind"][] = ["AVATAR", "SYSTEM"];

/** Hạn mức đặt riêng cho người dùng, không có thì lấy mức chung trong trang Quản trị */
export async function quotaBytes(db: Pick<Db, "setting">, user: Pick<User, "storageQuotaMB">): Promise<number> {
    if (user.storageQuotaMB !== null) return user.storageQuotaMB * MB;
    const setting = await db.setting.findUnique({ where: { key: "defaultQuotaMB" } });
    return (typeof setting?.value === "number" ? setting.value : LIMITS.defaultQuotaMB) * MB;
}

export const toMediaInfo = ({ id, width, height, lqip }: MediaInfo): MediaInfo => ({ id, width, height, lqip });

/** Mọi file của một user nằm dưới tiền tố này; `reconcileStorageUsed` dựa vào đó để biết ai đang tải ảnh */
const newStorageKey = (ownerId: string) => `u_${ownerId}/${randomBytes(16).toString("hex")}`;

async function assertTextureRoom(tx: Tx, ownerId: string): Promise<void> {
    if ((await tx.media.count({ where: { ownerId, kind: "FRAME_TEXTURE" } })) >= LIMITS.frameTexturesMax) {
        throw new HttpError(409, "TEXTURE_LIMIT", `At most ${LIMITS.frameTexturesMax} frame textures`);
    }
}

/**
 * Đưa file lên storage rồi ghi DB. Khoá phải nằm sẵn trong hàng chờ xoá TRƯỚC khi tải lên và được gỡ ra khi mọi thứ xong:
 * lỗi hay tắt server giữa chừng thì job dọn vẫn biết file nào là rác. `reserved` là dung lượng đã giữ chỗ.
 */
async function store(
    db: Db,
    storage: StorageDriver,
    target: { storageKey: string; ownerId: string; kind: Media["kind"]; reserved?: number },
    image: ProcessedImage,
): Promise<Media> {
    const { storageKey, ownerId, kind, reserved } = target;
    const { bytes } = await storage.put(storageKey, image.webp).catch((cause: unknown) => {
        throw new HttpError(502, "STORAGE_UNAVAILABLE", "Image storage is unavailable", { cause });
    });
    return db.$transaction(async tx => {
        // Đếm lại sau khi khoá user: lúc giữ chỗ, các ảnh đang tải song song chưa có trong bảng
        if (kind === "FRAME_TEXTURE") {
            await tx.$queryRaw`SELECT id FROM users WHERE id = ${ownerId} FOR UPDATE`;
            await assertTextureRoom(tx, ownerId);
        }
        const media = await tx.media.create({
            data: {
                ownerId,
                kind,
                storageKey,
                width: image.width,
                height: image.height,
                bytes,
                lqip: image.lqip,
                // Hoa văn nằm trong thư viện của user, không phải ảnh bỏ rơi
                detachedAt: kind === "FRAME_TEXTURE" ? null : undefined,
            },
        });
        await tx.storageDeletion.delete({ where: { storageKey } });
        // Phần chênh là các cỡ nhỏ, chỉ biết sau khi storage tạo xong
        if (reserved !== undefined)
            await tx.user.update({ where: { id: ownerId }, data: { storageUsed: { increment: bytes - reserved } } });
        return media;
    });
}

/** Ảnh người dùng tải lên: kiểm, mã hoá lại, giữ chỗ trong hạn mức rồi mới đưa lên storage */
export async function uploadMedia(db: Db, storage: StorageDriver, user: User, kind: UploadKind, file: Buffer): Promise<MediaInfo> {
    const image = await processImage(file, {
        requireThumbnailAspect: kind === "THUMBNAIL",
        ...(kind === "FRAME_TEXTURE" && { maxSide: TEXTURE_MAX_SIDE }),
    });

    const reserved = image.webp.length;
    const storageKey = newStorageKey(user.id);
    const quota = await quotaBytes(db, user);
    await db.$transaction(async tx => {
        // Kiểm và cộng trong một câu lệnh: nhiều ảnh gửi song song không vượt được hạn mức
        const { count } = await tx.user.updateMany({
            where: { id: user.id, storageUsed: { lte: quota - reserved } },
            data: { storageUsed: { increment: reserved } },
        });
        if (count === 0) throw new HttpError(413, "QUOTA_EXCEEDED", "Storage quota exceeded");
        if (kind === "FRAME_TEXTURE") await assertTextureRoom(tx, user.id); // báo sớm, khỏi tải lên rồi mới từ chối
        await tx.storageDeletion.create({ data: { storageKey } });
    });

    try {
        return toMediaInfo(await store(db, storage, { storageKey, ownerId: user.id, kind, reserved }, image));
    } catch (error) {
        await db.user.updateMany({ where: { id: user.id }, data: { storageUsed: { decrement: reserved } } });
        throw error;
    }
}

/** Ảnh đại diện: không tính hạn mức */
export async function storeAvatar(db: Db, storage: StorageDriver, userId: string, file: Buffer): Promise<Media> {
    const image = await processImage(file, { maxSide: 256 });
    const storageKey = newStorageKey(userId);
    await db.storageDeletion.create({ data: { storageKey } });
    return store(db, storage, { storageKey, ownerId: userId, kind: "AVATAR" }, image);
}

/** Ảnh của trang do admin tải lên, ai cũng xem được */
export async function storeSystemImage(db: Db, storage: StorageDriver, adminId: string, file: Buffer): Promise<Media> {
    const image = await processImage(file, { maxSide: 1200 });
    const storageKey = newStorageKey(adminId);
    await db.storageDeletion.create({ data: { storageKey } });
    return store(db, storage, { storageKey, ownerId: adminId, kind: "SYSTEM" }, image);
}

/**
 * Tính lại dung lượng đã dùng từ các ảnh đang có. Server bị tắt giữa lúc tải ảnh thì phần giữ chỗ không ai trả lại,
 * người dùng mất dần hạn mức. Bỏ qua ai có ảnh tải lên sau `idleSince`, vì chỗ giữ của họ còn hiệu lực.
 */
export async function reconcileStorageUsed(db: Db, idleSince: Date): Promise<number> {
    const drifted = await db.$queryRaw<{ id: string }[]>`
        SELECT u.id FROM users u
        LEFT JOIN media m ON m.owner_id = u.id AND m.kind NOT IN ('AVATAR', 'SYSTEM')
        GROUP BY u.id, u.storage_used HAVING u.storage_used <> COALESCE(SUM(m.bytes), 0)`;
    let fixed = 0;
    for (const { id } of drifted) {
        fixed += await db.$executeRaw`
            UPDATE users SET storage_used =
                (SELECT COALESCE(SUM(m.bytes), 0) FROM media m WHERE m.owner_id = ${id} AND m.kind NOT IN ('AVATAR', 'SYSTEM'))
            WHERE id = ${id} AND NOT EXISTS (
                SELECT 1 FROM storage_deletions d
                WHERE LEFT(d.storage_key, CHAR_LENGTH(${`u_${id}/`})) = ${`u_${id}/`} AND d.created_at >= ${idleSince})`;
    }
    return fixed;
}

type Removable = Pick<Media, "id" | "ownerId" | "kind" | "storageKey" | "bytes">;

/**
 * Xoá bản ghi ảnh, trả lại dung lượng và xếp file vào hàng chờ xoá, trong transaction của nơi gọi.
 * Transaction xong thì gọi `flushStorageDeletions` để xoá file thật.
 */
export async function deleteMediaRows(tx: Tx, media: Removable[]): Promise<void> {
    if (media.length === 0) return;
    await tx.storageDeletion.createMany({ data: media.map(({ storageKey }) => ({ storageKey })), skipDuplicates: true });
    await tx.media.deleteMany({ where: { id: { in: media.map(({ id }) => id) } } });

    const freed = new Map<string, number>();
    for (const { ownerId, kind, bytes } of media) {
        if (!UNMETERED.includes(kind)) freed.set(ownerId, (freed.get(ownerId) ?? 0) + bytes);
    }
    for (const [id, bytes] of freed) {
        await tx.user.updateMany({ where: { id }, data: { storageUsed: { decrement: bytes } } });
    }
}

/**
 * Xoá trên storage các file đang chờ. File nào lỗi thì ở lại hàng chờ cho lần chạy sau của job.
 * `olderThan` để job không đụng ảnh đang tải lên dở (xem `store`).
 */
export async function flushStorageDeletions(db: Db, storage: StorageDriver, filter: { keys: string[] } | { olderThan: Date }) {
    const rows = await db.storageDeletion.findMany({
        where: "keys" in filter ? { storageKey: { in: filter.keys } } : { createdAt: { lt: filter.olderThan } },
        orderBy: { createdAt: "asc" },
        take: 1000,
    });
    let removed = 0;
    for (let start = 0; start < rows.length; start += DELETE_CONCURRENCY) {
        const batch = rows.slice(start, start + DELETE_CONCURRENCY);
        const results = await Promise.allSettled(
            batch.map(async ({ storageKey }) => {
                await storage.remove(storageKey);
                await db.storageDeletion.deleteMany({ where: { storageKey } });
            }),
        );
        removed += results.filter(({ status }) => status === "fulfilled").length;
    }
    return { removed, failed: rows.length - removed };
}
