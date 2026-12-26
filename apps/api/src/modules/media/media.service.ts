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

export const quotaBytes = (user: Pick<User, "storageQuotaMB">) => (user.storageQuotaMB ?? LIMITS.defaultQuotaMB) * MB;

export const toMediaInfo = ({ id, width, height, lqip }: MediaInfo): MediaInfo => ({ id, width, height, lqip });

/**
 * Đưa file lên storage rồi ghi DB. Khoá được ghi vào hàng chờ xoá TRƯỚC khi tải lên và gỡ ra khi mọi thứ xong:
 * lỗi hay tắt server giữa chừng thì job dọn vẫn biết file nào là rác.
 */
async function store(db: Db, storage: StorageDriver, ownerId: string, kind: Media["kind"], image: ProcessedImage): Promise<Media> {
    const storageKey = `u_${ownerId}/${randomBytes(16).toString("hex")}`;
    await db.storageDeletion.create({ data: { storageKey } });
    const { bytes } = await storage.put(storageKey, image.webp);
    const [media] = await db.$transaction([
        db.media.create({ data: { ownerId, kind, storageKey, width: image.width, height: image.height, bytes, lqip: image.lqip } }),
        db.storageDeletion.delete({ where: { storageKey } }),
    ]);
    return media;
}

/** Ảnh người dùng tải lên: kiểm, mã hoá lại, giữ chỗ trong hạn mức rồi mới đưa lên storage */
export async function uploadMedia(db: Db, storage: StorageDriver, user: User, kind: UploadKind, file: Buffer): Promise<MediaInfo> {
    const image = await processImage(file, { requireThumbnailAspect: kind === "THUMBNAIL" });

    // Kiểm và cộng trong một câu lệnh: nhiều ảnh gửi song song không vượt được hạn mức
    const reserved = image.webp.length;
    const { count } = await db.user.updateMany({
        where: { id: user.id, storageUsed: { lte: quotaBytes(user) - reserved } },
        data: { storageUsed: { increment: reserved } },
    });
    if (count === 0) throw new HttpError(413, "QUOTA_EXCEEDED", "Storage quota exceeded");

    let media: Media;
    try {
        media = await store(db, storage, user.id, kind, image);
    } catch (error) {
        await db.user.updateMany({ where: { id: user.id }, data: { storageUsed: { decrement: reserved } } });
        throw error;
    }
    // Phần chênh là các cỡ nhỏ, chỉ biết sau khi storage tạo xong
    await db.user.updateMany({ where: { id: user.id }, data: { storageUsed: { increment: media.bytes - reserved } } });
    return toMediaInfo(media);
}

/** Ảnh đại diện: không tính hạn mức */
export async function storeAvatar(db: Db, storage: StorageDriver, userId: string, file: Buffer): Promise<Media> {
    return store(db, storage, userId, "AVATAR", await processImage(file, { maxSide: 256 }));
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
        if (kind !== "AVATAR") freed.set(ownerId, (freed.get(ownerId) ?? 0) + bytes);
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
