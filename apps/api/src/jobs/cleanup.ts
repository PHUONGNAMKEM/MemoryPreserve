import { LIMITS, POLICY } from "@memory/shared";
import type { Logger } from "pino";
import type { Db } from "../lib/db";
import { deleteMediaRows, flushStorageDeletions, reconcileStorageUsed } from "../modules/media/media.service";
import type { StorageDriver } from "../modules/media/storage";
import { destroyMemories } from "../modules/memories/memory.service";
import { deleteExpiredSessions } from "../modules/session/session.service";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const BATCH = 200;

/** Kỷ niệm nằm trong thùng rác quá 30 ngày: xoá hẳn cùng ảnh */
export async function sweepTrash(db: Db, storage: StorageDriver, now = new Date()): Promise<number> {
    const before = new Date(now.getTime() - LIMITS.trashRetentionDays * DAY_MS);
    let total = 0;
    for (;;) {
        const rows = await db.memory.findMany({ where: { deletedAt: { lt: before } }, select: { id: true }, take: BATCH });
        if (rows.length === 0) return total;
        // Kiểm lại điều kiện lúc xoá: người dùng có thể vừa bấm khôi phục
        total += await destroyMemories(db, storage, { id: { in: rows.map(({ id }) => id) }, deletedAt: { lt: before } });
    }
}

/** Ảnh tải lên mà không lưu vào kỷ niệm nào, hoặc đã bị gỡ khỏi bài, quá 24 giờ. Không đụng ảnh đại diện và hoa văn khung. */
export async function sweepOrphanMedia(db: Db, storage: StorageDriver, now = new Date()): Promise<number> {
    const before = new Date(now.getTime() - LIMITS.orphanMediaHours * HOUR_MS);
    let total = 0;
    for (;;) {
        // Serializable: khoá các dòng đã đọc, để không xoá ảnh vừa được gắn vào kỷ niệm cùng lúc
        const media = await db.$transaction(
            async tx => {
                const rows = await tx.media.findMany({
                    where: { memoryId: null, detachedAt: { lt: before }, kind: { in: ["THUMBNAIL", "CONTENT"] } },
                    take: BATCH,
                });
                await deleteMediaRows(tx, rows);
                return rows;
            },
            { isolationLevel: "Serializable" },
        );
        if (media.length === 0) return total;
        await flushStorageDeletions(db, storage, { keys: media.map(({ storageKey }) => storageKey) });
        total += media.length;
    }
}

/** Nhật ký thao tác quá thời hạn đã hứa trong trang Quyền riêng tư */
export async function sweepAuditLogs(db: Db, now = new Date()): Promise<number> {
    const before = new Date(now.getTime() - POLICY.auditDays * DAY_MS);
    return (await db.auditLog.deleteMany({ where: { createdAt: { lt: before } } })).count;
}

/** Chạy mọi việc dọn dẹp. Việc nào lỗi thì ghi log rồi làm tiếp việc sau. */
export async function runCleanup(db: Db, storage: StorageDriver, logger: Logger): Promise<void> {
    const tasks: Record<string, () => Promise<unknown>> = {
        expiredSessions: () => deleteExpiredSessions(db),
        auditLogs: () => sweepAuditLogs(db),
        trash: () => sweepTrash(db, storage),
        orphanMedia: () => sweepOrphanMedia(db, storage),
        // Chờ 1 giờ để không đụng ảnh đang tải lên dở
        storageRetries: () => flushStorageDeletions(db, storage, { olderThan: new Date(Date.now() - HOUR_MS) }),
        storageUsed: () => reconcileStorageUsed(db, new Date(Date.now() - HOUR_MS)),
    };
    for (const [task, run] of Object.entries(tasks)) {
        try {
            logger.info({ task, result: await run() }, "Cleanup task done");
        } catch (error) {
            logger.error({ err: error, task }, "Cleanup task failed");
        }
    }
}
