import {
    frameConfigSchema,
    frameTextureId,
    LIMITS,
    type CreateFrameTemplateInput,
    type FrameConfig,
    type FrameTemplate,
    type MediaInfo,
    type UpdateFrameTemplateInput,
} from "@memory/shared";
import { Prisma } from "@prisma/client";
import type { Db } from "../../lib/db";
import { HttpError } from "../../lib/http.error";
import { deleteMediaRows, flushStorageDeletions, toMediaInfo, type Tx } from "../media/media.service";
import type { StorageDriver } from "../media/storage";

/** Khung đọc từ DB. Bản lưu không còn hợp lệ thì coi như chưa chọn khung, không làm hỏng cả trang. */
export const readFrame = (value: Prisma.JsonValue): FrameConfig | null => frameConfigSchema.safeParse(value).data ?? null;

export const writeFrame = (frame: FrameConfig | null) => frame ?? Prisma.DbNull;

/**
 * Hoa văn trong khung phải là của chính user. Khoá dòng để hoa văn không bị xoá giữa chừng.
 * Gọi TRƯỚC khi khoá kỷ niệm hay user trong cùng transaction: `deleteTexture` cũng khoá ảnh trước, nên không khoá chéo.
 */
export async function assertOwnTexture(tx: Tx, userId: string, frame: FrameConfig | null | undefined): Promise<void> {
    const id = frameTextureId(frame);
    if (!id) return;
    const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM media WHERE id = ${id} AND owner_id = ${userId} AND kind = 'FRAME_TEXTURE' FOR SHARE`;
    if (rows.length === 0) throw new HttpError(400, "BAD_TEXTURE", "Frame texture not found");
}

type TemplateRow = { id: string; name: string; config: Prisma.JsonValue };

const templateNotFound = () => new HttpError(404, "NOT_FOUND", "Frame template not found");

function toTemplate({ id, name, config }: TemplateRow): FrameTemplate[] {
    const frame = readFrame(config);
    return frame ? [{ id, name, config: frame }] : [];
}

export async function listTemplates(db: Db, userId: string): Promise<FrameTemplate[]> {
    const rows = await db.frameTemplate.findMany({ where: { userId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
    return rows.flatMap(toTemplate);
}

export async function createTemplate(db: Db, userId: string, input: CreateFrameTemplateInput): Promise<FrameTemplate> {
    return db.$transaction(async tx => {
        await assertOwnTexture(tx, userId, input.config);
        // Khoá user để nhiều request song song không vượt được giới hạn
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
        if ((await tx.frameTemplate.count({ where: { userId } })) >= LIMITS.frameTemplatesMax) {
            throw new HttpError(409, "TEMPLATE_LIMIT", `At most ${LIMITS.frameTemplatesMax} frame templates`);
        }
        const { id, name } = await tx.frameTemplate.create({ data: { userId, name: input.name, config: input.config } });
        return { id, name, config: input.config };
    });
}

export async function updateTemplate(db: Db, userId: string, id: string, input: UpdateFrameTemplateInput): Promise<FrameTemplate> {
    return db.$transaction(async tx => {
        await assertOwnTexture(tx, userId, input.config);
        await tx.frameTemplate.updateMany({ where: { id, userId }, data: { name: input.name, config: input.config } });
        const row = await tx.frameTemplate.findFirst({ where: { id, userId } });
        const [template] = row ? toTemplate(row) : [];
        if (!template) throw templateNotFound();
        return template;
    });
}

export async function deleteTemplate(db: Db, userId: string, id: string): Promise<void> {
    const { count } = await db.frameTemplate.deleteMany({ where: { id, userId } });
    if (count === 0) throw templateNotFound();
}

export async function listTextures(db: Db, userId: string): Promise<MediaInfo[]> {
    const rows = await db.media.findMany({ where: { ownerId: userId, kind: "FRAME_TEXTURE" }, orderBy: { createdAt: "desc" } });
    return rows.map(toMediaInfo);
}

/** Xoá hoa văn. Khung nào đang dùng nó thì viền quay về viền của mẫu, các phần khác giữ nguyên. */
export async function deleteTexture(db: Db, storage: StorageDriver, userId: string, id: string): Promise<void> {
    const storageKey = await db.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM media WHERE id = ${id} AND owner_id = ${userId} FOR UPDATE`;
        const media = await tx.media.findFirst({ where: { id, ownerId: userId, kind: "FRAME_TEXTURE" } });
        if (!media) throw new HttpError(404, "NOT_FOUND", "Frame texture not found");
        await tx.$executeRaw`
            UPDATE memories SET frame = JSON_REMOVE(frame, '$.border')
            WHERE user_id = ${userId} AND JSON_UNQUOTE(JSON_EXTRACT(frame, '$.border.mediaId')) = ${id}`;
        await tx.$executeRaw`
            UPDATE frame_templates SET config = JSON_REMOVE(config, '$.border')
            WHERE user_id = ${userId} AND JSON_UNQUOTE(JSON_EXTRACT(config, '$.border.mediaId')) = ${id}`;
        await tx.$executeRaw`
            UPDATE users SET default_frame = JSON_REMOVE(default_frame, '$.border')
            WHERE id = ${userId} AND JSON_UNQUOTE(JSON_EXTRACT(default_frame, '$.border.mediaId')) = ${id}`;
        await deleteMediaRows(tx, [media]);
        return media.storageKey;
    });
    await flushStorageDeletions(db, storage, { keys: [storageKey] });
}
