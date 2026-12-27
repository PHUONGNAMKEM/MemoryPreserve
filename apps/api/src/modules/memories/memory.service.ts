import {
    toSearchText,
    type BulkFrameInput,
    type CreateMemoryData,
    type ExportedMemory,
    type ListMemoriesQuery,
    type MemoryCard,
    type MemoryDetail,
    type MemoryPage,
    type UpdateMemoryData,
} from "@memory/shared";
import { type Prisma, type Media, type Memory } from "@prisma/client";
import { z } from "zod";
import type { Db } from "../../lib/db";
import { HttpError } from "../../lib/http.error";
import { assertOwnTexture, readFrame, writeFrame } from "../frames/frame.service";
import { deleteMediaRows, flushStorageDeletions, toMediaInfo, type Tx } from "../media/media.service";
import type { StorageDriver } from "../media/storage";
import { mediaIdsIn, sanitizeContent, toPlainText } from "./sanitize";

const notFound = () => new HttpError(404, "NOT_FOUND", "Memory not found");

const SERIALIZABLE = { isolationLevel: "Serializable" } as const;

const withThumbnail = { media: { where: { kind: "THUMBNAIL" } } } as const satisfies Prisma.MemoryInclude;
type MemoryWithThumbnail = Memory & { media: Media[] };

/** Danh sách không cần nội dung bài: bỏ hai cột nặng nhất */
const cardColumns = { omit: { contentHtml: true, searchText: true }, include: withThumbnail } as const;
type CardRow = Omit<MemoryWithThumbnail, "contentHtml" | "searchText">;

const toDateOnly = (value: Date) => value.toISOString().slice(0, 10);
const fromDateOnly = (value: string) => new Date(`${value}T00:00:00.000Z`);

function toCard(memory: CardRow): MemoryCard {
    const thumbnail = memory.media[0];
    if (!thumbnail) throw new Error(`Memory ${memory.id} has no thumbnail`);
    return {
        id: memory.id,
        title: memory.title,
        category: memory.category,
        memoryDate: toDateOnly(memory.memoryDate),
        isFavorite: memory.isFavorite,
        thumbnail: toMediaInfo(thumbnail),
        frame: readFrame(memory.frame),
        createdAt: memory.createdAt.toISOString(),
        deletedAt: memory.deletedAt?.toISOString() ?? null,
    };
}

const tagsOf = (memory: Pick<Memory, "tags">) => z.array(z.string()).parse(memory.tags);

function toDetail(memory: MemoryWithThumbnail): MemoryDetail {
    return { ...toCard(memory), tags: tagsOf(memory), contentHtml: memory.contentHtml, updatedAt: memory.updatedAt.toISOString() };
}

const searchTextOf = (title: string | null, tags: string[], contentHtml: string) =>
    toSearchText([title ?? "", ...tags, toPlainText(contentHtml)].join(" "));

/** Gắn ảnh vào kỷ niệm. Ảnh phải của đúng user, đúng loại và chưa thuộc kỷ niệm khác. */
async function attachMedia(tx: Tx, userId: string, memoryId: string, kind: "THUMBNAIL" | "CONTENT", ids: string[]) {
    const { count } = await tx.media.updateMany({
        where: { id: { in: ids }, ownerId: userId, kind, OR: [{ memoryId: null }, { memoryId }] },
        data: { memoryId, detachedAt: null },
    });
    if (count !== ids.length) throw new HttpError(400, "BAD_MEDIA", "Image not found or already used in another memory");
    // Ảnh cùng loại không còn dùng: thả ra, job dọn xoá sau 24 giờ
    await tx.media.updateMany({ where: { memoryId, kind, id: { notIn: ids } }, data: { memoryId: null, detachedAt: new Date() } });
}

export async function createMemory(db: Db, userId: string, input: CreateMemoryData): Promise<MemoryDetail> {
    const contentHtml = sanitizeContent(input.contentHtml);
    return db.$transaction(async tx => {
        await assertOwnTexture(tx, userId, input.frame);
        const { id } = await tx.memory.create({
            data: {
                userId,
                title: input.title,
                category: input.category,
                memoryDate: fromDateOnly(input.memoryDate),
                tags: input.tags,
                contentHtml,
                searchText: searchTextOf(input.title, input.tags, contentHtml),
                frame: writeFrame(input.frame),
            },
        });
        await attachMedia(tx, userId, id, "THUMBNAIL", [input.thumbnailId]);
        await attachMedia(tx, userId, id, "CONTENT", mediaIdsIn(contentHtml));
        return toDetail(await tx.memory.findUniqueOrThrow({ where: { id }, include: withThumbnail }));
    });
}

export async function getMemory(db: Db, userId: string, id: string): Promise<MemoryDetail> {
    const memory = await db.memory.findFirst({ where: { id, userId, deletedAt: null }, include: withThumbnail });
    if (!memory) throw notFound();
    return toDetail(memory);
}

export async function updateMemory(db: Db, userId: string, id: string, input: UpdateMemoryData): Promise<MemoryDetail> {
    return db.$transaction(async tx => {
        await assertOwnTexture(tx, userId, input.frame);
        // Khoá dòng trước khi đọc: hai lần lưu cùng lúc phải nối tiếp nhau, lần sau thấy kết quả của lần trước
        const locked = await tx.$queryRaw<{ id: string }[]>`
            SELECT id FROM memories WHERE id = ${id} AND user_id = ${userId} AND deleted_at IS NULL FOR UPDATE`;
        if (locked.length === 0) throw notFound();
        const current = await tx.memory.findUniqueOrThrow({ where: { id } });
        if (input.baseUpdatedAt !== undefined && Date.parse(input.baseUpdatedAt) !== current.updatedAt.getTime()) {
            throw new HttpError(409, "CONFLICT", "Memory was changed since it was opened");
        }

        const contentHtml = input.contentHtml === undefined ? undefined : sanitizeContent(input.contentHtml);
        const { baseUpdatedAt: _base, isFavorite, ...edits } = input;
        const edited = Object.keys(edits).length > 0;
        await tx.memory.update({
            where: { id },
            data: {
                title: input.title,
                tags: input.tags,
                contentHtml,
                category: input.category,
                memoryDate: input.memoryDate === undefined ? undefined : fromDateOnly(input.memoryDate),
                isFavorite,
                frame: input.frame === undefined ? undefined : writeFrame(input.frame),
                searchText: edited
                    ? searchTextOf(
                          input.title === undefined ? current.title : input.title,
                          input.tags ?? tagsOf(current),
                          contentHtml ?? current.contentHtml,
                      )
                    : undefined,
                // Bấm tim không tính là sửa bài: form đang mở ở nơi khác vẫn lưu được
                updatedAt: edited ? undefined : current.updatedAt,
            },
        });
        if (input.thumbnailId !== undefined) await attachMedia(tx, userId, id, "THUMBNAIL", [input.thumbnailId]);
        if (contentHtml !== undefined) await attachMedia(tx, userId, id, "CONTENT", mediaIdsIn(contentHtml));
        return toDetail(await tx.memory.findUniqueOrThrow({ where: { id }, include: withThumbnail }));
    });
}

/** Đổi khung nhiều kỷ niệm: có một id không phải của user (hoặc đang ở thùng rác) thì không đổi gì cả */
export async function setFrames(db: Db, userId: string, { ids, frame }: BulkFrameInput): Promise<void> {
    await db.$transaction(async tx => {
        await assertOwnTexture(tx, userId, frame);
        const { count } = await tx.memory.updateMany({
            where: { id: { in: ids }, userId, deletedAt: null },
            data: { frame: writeFrame(frame) },
        });
        if (count !== ids.length) throw notFound();
    });
}

export async function moveToTrash(db: Db, userId: string, id: string): Promise<void> {
    const { count } = await db.memory.updateMany({ where: { id, userId, deletedAt: null }, data: { deletedAt: new Date() } });
    if (count === 0) throw notFound();
}

export async function restoreMemory(db: Db, userId: string, id: string): Promise<void> {
    const { count } = await db.memory.updateMany({ where: { id, userId, deletedAt: { not: null } }, data: { deletedAt: null } });
    if (count === 0) throw notFound();
}

/** Xoá hẳn các kỷ niệm khớp điều kiện cùng mọi ảnh. Trả số kỷ niệm đã xoá. */
export async function destroyMemories(db: Db, storage: StorageDriver, where: Prisma.MemoryWhereInput): Promise<number> {
    // Serializable: dòng đã đọc bị khoá tới khi xong, nên không xoá nhầm bài vừa được khôi phục cùng lúc
    const { count, keys } = await db.$transaction(async tx => {
        const ids = (await tx.memory.findMany({ where, select: { id: true } })).map(({ id }) => id);
        const media = await tx.media.findMany({ where: { memoryId: { in: ids } } });
        await deleteMediaRows(tx, media);
        const deleted = await tx.memory.deleteMany({ where: { id: { in: ids } } });
        return { count: deleted.count, keys: media.map(({ storageKey }) => storageKey) };
    }, SERIALIZABLE);
    await flushStorageDeletions(db, storage, { keys });
    return count;
}

/** Chỉ xoá hẳn được kỷ niệm đang ở thùng rác, để không mất dữ liệu vì một lần bấm nhầm */
export async function destroyMemory(db: Db, storage: StorageDriver, userId: string, id: string): Promise<void> {
    if ((await destroyMemories(db, storage, { id, userId, deletedAt: { not: null } })) === 0) throw notFound();
}

/** Mỗi bài dài tới 200 KB: đọc hết một lượt có thể làm tràn RAM của VPS */
const EXPORT_BATCH = 50;

/** Mọi kỷ niệm kể cả thùng rác, mới nhất trước, cho phần tải dữ liệu */
export async function* exportMemories(db: Db, userId: string): AsyncGenerator<ExportedMemory> {
    const keys = await db.memory.findMany({
        where: { userId },
        orderBy: [{ memoryDate: "desc" }, { id: "desc" }],
        select: { id: true },
    });
    for (let start = 0; start < keys.length; start += EXPORT_BATCH) {
        const ids = keys.slice(start, start + EXPORT_BATCH).map(({ id }) => id);
        const rows = await db.memory.findMany({ where: { userId, id: { in: ids } }, omit: { searchText: true } });
        const byId = new Map(rows.map(row => [row.id, row]));
        for (const id of ids) {
            const row = byId.get(id); // có thể vừa bị xoá hẳn
            if (row) yield toExported(row);
        }
    }
}

function toExported(row: Omit<Memory, "searchText">): ExportedMemory {
    return {
        id: row.id,
        title: row.title,
        category: row.category,
        memoryDate: toDateOnly(row.memoryDate),
        tags: tagsOf(row),
        contentHtml: row.contentHtml,
        isFavorite: row.isFavorite,
        frame: readFrame(row.frame),
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
        deletedAt: row.deletedAt?.toISOString() ?? null,
    };
}

type SortField = "memoryDate" | "createdAt" | "deletedAt";

const cursorSchema = z.tuple([z.iso.datetime(), z.string().min(1).max(40)]);
const encodeCursor = (value: Date, id: string) => Buffer.from(JSON.stringify([value.toISOString(), id])).toString("base64url");

function decodeCursor(cursor: string): { value: Date; id: string } {
    try {
        const [value, id] = cursorSchema.parse(JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")));
        return { value: new Date(value), id };
    } catch {
        throw new HttpError(400, "BAD_CURSOR", "Invalid cursor");
    }
}

/** `%`, `_` và `\` là ký tự đặc biệt của LIKE; Prisma không tự thoát nên "100%" sẽ khớp sai nếu bỏ bước này */
const escapeLike = (text: string) => text.replace(/[\\%_]/g, "\\$&");

/**
 * Danh sách kỷ niệm của một user, phân trang bằng cursor (giá trị sắp xếp + id).
 * id làm khoá phụ nên nhiều kỷ niệm cùng ngày vẫn không trùng, không sót giữa các trang.
 */
export async function listMemories(db: Db, userId: string, query: ListMemoriesQuery): Promise<MemoryPage> {
    const field: SortField = query.trash ? "deletedAt" : query.sort === "created" ? "createdAt" : "memoryDate";
    const direction = !query.trash && query.sort === "oldest" ? "asc" : "desc";
    const beyond = direction === "asc" ? "gt" : "lt";

    const and: Prisma.MemoryWhereInput[] = [];
    if (query.year) and.push({ memoryDate: { gte: fromDateOnly(`${query.year}-01-01`), lte: fromDateOnly(`${query.year}-12-31`) } });
    const needle = toSearchText(query.q ?? "");
    if (needle) and.push({ searchText: { contains: escapeLike(needle) } });
    if (query.cursor) {
        const { value, id } = decodeCursor(query.cursor);
        and.push({ OR: [{ [field]: { [beyond]: value } }, { [field]: value, id: { [beyond]: id } }] });
    }

    const rows = await db.memory.findMany({
        where: {
            userId,
            deletedAt: query.trash ? { not: null } : null,
            ...(query.category && { category: query.category }),
            ...(query.favorite && { isFavorite: true }),
            AND: and,
        },
        orderBy: [{ [field]: direction }, { id: direction }],
        take: query.limit + 1,
        ...cardColumns,
    });
    const page = rows.slice(0, query.limit);
    const last = rows.length > query.limit ? page.at(-1) : undefined;
    return {
        items: page.map(toCard),
        nextCursor: last ? encodeCursor(last[field] ?? last.createdAt, last.id) : null,
    };
}

/** Các năm có kỷ niệm (mới nhất trước), cho bộ lọc trên Tường */
export async function listYears(db: Db, userId: string): Promise<number[]> {
    const rows = await db.$queryRaw<{ year: number | bigint }[]>`
        SELECT DISTINCT YEAR(memory_date) AS year FROM memories
        WHERE user_id = ${userId} AND deleted_at IS NULL ORDER BY year DESC`;
    return rows.map(({ year }) => Number(year));
}

/** Kỷ niệm cùng ngày, cùng tháng ở các năm trước. 29/2 chỉ khớp 29/2. */
export async function onThisDay(db: Db, userId: string, date: string): Promise<MemoryCard[]> {
    const [year, month, day] = date.split("-").map(Number);
    const rows = await db.$queryRaw<{ id: string }[]>`
        SELECT id FROM memories
        WHERE user_id = ${userId} AND deleted_at IS NULL
          AND MONTH(memory_date) = ${month} AND DAYOFMONTH(memory_date) = ${day} AND YEAR(memory_date) < ${year}
        ORDER BY memory_date DESC, id DESC LIMIT 12`;
    const memories = await db.memory.findMany({
        where: { id: { in: rows.map(({ id }) => id) }, userId },
        orderBy: [{ memoryDate: "desc" }, { id: "desc" }],
        ...cardColumns,
    });
    return memories.map(toCard);
}

/** Thẻ của các kỷ niệm theo đúng thứ tự `ids`; bỏ qua id không phải của user hoặc đang ở thùng rác */
export async function getCards(db: Db, userId: string, ids: string[]): Promise<MemoryCard[]> {
    const rows = await db.memory.findMany({ where: { id: { in: ids }, userId, deletedAt: null }, ...cardColumns });
    const cards = new Map(rows.map(row => [row.id, toCard(row)]));
    return ids.flatMap(id => cards.get(id) ?? []);
}
