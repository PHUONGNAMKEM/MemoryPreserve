import { EXPORT_VERSION, type DataExport } from "@memory/shared";
import type { User } from "@prisma/client";
import type { Db } from "../../lib/db";
import { listTemplates, readFrame } from "../frames/frame.service";
import { exportMemories } from "../memories/memory.service";
import { getMe } from "./users.service";

/** Gom mọi dữ liệu của một người, kể cả thùng rác. File ảnh thì trình duyệt tự tải qua /media rồi đóng gói. */
export async function exportData(db: Db, user: User): Promise<DataExport> {
    const [me, memories, albums, frameTemplates, media] = await Promise.all([
        getMe(db, user),
        exportMemories(db, user.id),
        db.album.findMany({
            where: { userId: user.id },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            include: { items: { select: { memoryId: true }, orderBy: [{ position: "asc" }, { memoryId: "asc" }] } },
        }),
        listTemplates(db, user.id),
        db.media.findMany({
            where: { ownerId: user.id },
            select: { id: true, kind: true, memoryId: true, width: true, height: true },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        }),
    ]);
    return {
        version: EXPORT_VERSION,
        exportedAt: new Date().toISOString(),
        user: {
            displayName: me.displayName,
            email: me.email,
            createdAt: me.createdAt,
            accounts: me.accounts,
            defaultFrame: readFrame(user.defaultFrame),
        },
        memories,
        albums: albums.map(({ id, title, description, coverMemoryId, createdAt, items }) => ({
            id,
            title,
            description,
            coverMemoryId,
            memoryIds: items.map(({ memoryId }) => memoryId),
            createdAt: createdAt.toISOString(),
        })),
        frameTemplates,
        // Ảnh của trang (mã QR) không phải dữ liệu cá nhân của admin
        media: media.flatMap(({ kind, ...rest }) => (kind === "SYSTEM" ? [] : [{ kind, ...rest }])),
    };
}
