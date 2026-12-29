import { EXPORT_VERSION, type DataExport } from "@memory/shared";
import type { User } from "@prisma/client";
import type { Db } from "../../lib/db";
import { listTemplates, readFrame } from "../frames/frame.service";
import { exportMemories } from "../memories/memory.service";
import { getMe } from "./users.service";

/**
 * Mọi dữ liệu của một người, kể cả thùng rác, dạng JSON `DataExport` gửi dần từng đoạn.
 * File ảnh thì trình duyệt tự tải qua /media rồi đóng gói.
 */
export async function* exportData(db: Db, user: User): AsyncGenerator<string> {
    // Phần nhỏ gom trước: có lỗi thì còn trả được mã lỗi, vì chưa gửi gì
    const head = JSON.stringify(await exportRest(db, user));
    yield `${head.slice(0, -1)},"memories":[`;
    let separator = "";
    for await (const memory of exportMemories(db, user.id)) {
        yield separator + JSON.stringify(memory);
        separator = ",";
    }
    // Đọc sau cùng: kỷ niệm vừa thêm trong lúc xuất thì ảnh của nó cũng có trong danh sách
    yield `],"media":${JSON.stringify(await exportMedia(db, user.id))}}`;
}

async function exportMedia(db: Db, ownerId: string): Promise<DataExport["media"]> {
    const media = await db.media.findMany({
        where: { ownerId },
        select: { id: true, kind: true, memoryId: true, width: true, height: true },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    // Ảnh của trang (mã QR) không phải dữ liệu cá nhân của admin
    return media.flatMap(({ kind, ...rest }) => (kind === "SYSTEM" ? [] : [{ kind, ...rest }]));
}

async function exportRest(db: Db, user: User): Promise<Omit<DataExport, "memories" | "media">> {
    const [me, albums, frameTemplates] = await Promise.all([
        getMe(db, user),
        db.album.findMany({
            where: { userId: user.id },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            include: { items: { select: { memoryId: true }, orderBy: [{ position: "asc" }, { memoryId: "asc" }] } },
        }),
        listTemplates(db, user.id),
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
        albums: albums.map(({ id, title, description, coverMemoryId, createdAt, items }) => ({
            id,
            title,
            description,
            coverMemoryId,
            memoryIds: items.map(({ memoryId }) => memoryId),
            createdAt: createdAt.toISOString(),
        })),
        frameTemplates,
    };
}
