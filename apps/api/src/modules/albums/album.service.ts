import { LIMITS, type Album, type AlbumDetail, type CreateAlbumData, type MemoryCard, type UpdateAlbumData } from "@memory/shared";
import { Prisma, type Album as AlbumRow } from "@prisma/client";
import type { Db } from "../../lib/db";
import { HttpError } from "../../lib/http.error";
import type { Tx } from "../media/media.service";
import { getCards } from "../memories/memory.service";

const notFound = () => new HttpError(404, "NOT_FOUND", "Album not found");

const toAlbum = ({ id, title, description, updatedAt }: AlbumRow, count: number, cover: MemoryCard | null): Album => ({
    id,
    title,
    description,
    count,
    cover,
    updatedAt: updatedAt.toISOString(),
});

/** Khoá album tới hết transaction: hai lần thêm hoặc sắp xếp cùng lúc phải nối tiếp nhau */
async function lockAlbum(tx: Tx, userId: string, id: string): Promise<void> {
    const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM albums WHERE id = ${id} AND user_id = ${userId} FOR UPDATE`;
    if (rows.length === 0) throw notFound();
}

/** Album vừa đổi thì lên đầu danh sách */
const touch = (tx: Tx, id: string) => tx.album.update({ where: { id }, data: { updatedAt: new Date() } });

export async function listAlbums(db: Db, userId: string): Promise<Album[]> {
    const [albums, firsts] = await Promise.all([
        db.album.findMany({ where: { userId }, orderBy: [{ updatedAt: "desc" }, { id: "desc" }] }),
        db.$queryRaw<{ albumId: string; memoryId: string; total: bigint }[]>`
            SELECT album_id AS albumId, memory_id AS memoryId, total FROM (
                SELECT i.album_id, i.memory_id,
                    ROW_NUMBER() OVER (PARTITION BY i.album_id ORDER BY i.position, i.memory_id) AS nth,
                    COUNT(*) OVER (PARTITION BY i.album_id) AS total
                FROM albums a
                JOIN album_items i ON i.album_id = a.id
                JOIN memories m ON m.id = i.memory_id
                WHERE a.user_id = ${userId} AND m.deleted_at IS NULL
            ) ranked WHERE nth = 1`,
    ]);
    const first = new Map(firsts.map(row => [row.albumId, row]));
    const coverIds = albums.flatMap(({ id, coverMemoryId }) => [coverMemoryId, first.get(id)?.memoryId]).filter(id => id != null);
    const cards = new Map((await getCards(db, userId, [...new Set(coverIds)])).map(card => [card.id, card]));
    return albums.map(album => {
        const row = first.get(album.id);
        // Bìa đã chọn đang ở thùng rác thì không có trong `cards`: lấy kỷ niệm đầu tiên
        const cover = cards.get(album.coverMemoryId ?? "") ?? cards.get(row?.memoryId ?? "") ?? null;
        return toAlbum(album, Number(row?.total ?? 0), cover);
    });
}

export async function getAlbum(db: Db, userId: string, id: string): Promise<AlbumDetail> {
    const album = await db.album.findFirst({
        where: { id, userId },
        include: { items: { select: { memoryId: true }, orderBy: [{ position: "asc" }, { memoryId: "asc" }] } },
    });
    if (!album) throw notFound();
    const ids = album.items.map(({ memoryId }) => memoryId);
    const items = await getCards(db, userId, ids);
    const cover = items.find(card => card.id === album.coverMemoryId) ?? items[0] ?? null;
    return { ...toAlbum(album, items.length, cover), items };
}

/** Thêm vào cuối album, bỏ qua kỷ niệm đã có. Có một id không phải của user (hoặc đang ở thùng rác) thì không thêm gì cả. */
async function insertItems(tx: Tx, userId: string, albumId: string, memoryIds: string[]): Promise<number> {
    const owned = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM memories
        WHERE id IN (${Prisma.join(memoryIds)}) AND user_id = ${userId} AND deleted_at IS NULL FOR SHARE`;
    if (owned.length !== memoryIds.length) throw new HttpError(404, "NOT_FOUND", "Memory not found");

    const existing = await tx.albumItem.findMany({ where: { albumId }, select: { memoryId: true, position: true } });
    const present = new Set(existing.map(({ memoryId }) => memoryId));
    const added = memoryIds.filter(id => !present.has(id));
    if (existing.length + added.length > LIMITS.albumItemsMax) {
        throw new HttpError(409, "ALBUM_FULL", `At most ${LIMITS.albumItemsMax} memories in an album`);
    }
    const next = Math.max(-1, ...existing.map(({ position }) => position)) + 1;
    await tx.albumItem.createMany({ data: added.map((memoryId, index) => ({ albumId, memoryId, position: next + index })) });
    return added.length;
}

export async function createAlbum(db: Db, userId: string, { memoryIds, ...data }: CreateAlbumData): Promise<AlbumDetail> {
    const id = await db.$transaction(async tx => {
        // Khoá user để nhiều request song song không vượt được giới hạn
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
        if ((await tx.album.count({ where: { userId } })) >= LIMITS.albumsMax) {
            throw new HttpError(409, "ALBUM_LIMIT", `At most ${LIMITS.albumsMax} albums`);
        }
        const album = await tx.album.create({ data: { ...data, userId } });
        if (memoryIds) await insertItems(tx, userId, album.id, memoryIds);
        return album.id;
    });
    return getAlbum(db, userId, id);
}

export async function updateAlbum(db: Db, userId: string, id: string, input: UpdateAlbumData): Promise<AlbumDetail> {
    await db.$transaction(async tx => {
        await lockAlbum(tx, userId, id);
        if (input.coverMemoryId) {
            const item = await tx.albumItem.findFirst({
                where: { albumId: id, memoryId: input.coverMemoryId, memory: { deletedAt: null } },
            });
            if (!item) throw new HttpError(404, "NOT_FOUND", "Memory not found in this album");
        }
        await tx.album.update({ where: { id }, data: input });
    });
    return getAlbum(db, userId, id);
}

/** Chỉ xoá album. Kỷ niệm trong đó còn nguyên. */
export async function deleteAlbum(db: Db, userId: string, id: string): Promise<void> {
    const { count } = await db.album.deleteMany({ where: { id, userId } });
    if (count === 0) throw notFound();
}

export async function addAlbumItems(db: Db, userId: string, id: string, memoryIds: string[]): Promise<number> {
    return db.$transaction(async tx => {
        await lockAlbum(tx, userId, id);
        const added = await insertItems(tx, userId, id, memoryIds);
        if (added > 0) await touch(tx, id);
        return added;
    });
}

export async function removeAlbumItems(db: Db, userId: string, id: string, memoryIds: string[]): Promise<void> {
    await db.$transaction(async tx => {
        await lockAlbum(tx, userId, id);
        const { count } = await tx.albumItem.deleteMany({ where: { albumId: id, memoryId: { in: memoryIds } } });
        await tx.album.updateMany({ where: { id, coverMemoryId: { in: memoryIds } }, data: { coverMemoryId: null } });
        if (count > 0) await touch(tx, id);
    });
}

/** Kỷ niệm đang ở thùng rác giữ nguyên ô của mình, các kỷ niệm đang thấy lần lượt điền vào những ô còn lại */
export async function reorderAlbum(db: Db, userId: string, id: string, memoryIds: string[]): Promise<void> {
    await db.$transaction(async tx => {
        await lockAlbum(tx, userId, id);
        const rows = await tx.albumItem.findMany({
            where: { albumId: id },
            select: { memoryId: true, memory: { select: { deletedAt: true } } },
            orderBy: [{ position: "asc" }, { memoryId: "asc" }],
        });
        const visible = new Set(rows.filter(({ memory }) => !memory.deletedAt).map(({ memoryId }) => memoryId));
        if (visible.size !== memoryIds.length || !memoryIds.every(memoryId => visible.has(memoryId))) {
            throw new HttpError(409, "ALBUM_CHANGED", "Album was changed since it was opened");
        }
        const queue = memoryIds.values();
        const data = rows.map(({ memoryId }, position) => ({
            albumId: id,
            memoryId: visible.has(memoryId) ? (queue.next().value ?? memoryId) : memoryId,
            position,
        }));
        await tx.albumItem.deleteMany({ where: { albumId: id } });
        await tx.albumItem.createMany({ data });
        await touch(tx, id);
    });
}
