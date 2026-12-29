import { z } from "zod";
import { LIMITS } from "../constants";
import type { MemoryCard } from "./memory";

const title = z
    .string()
    .trim()
    .min(1)
    .max(LIMITS.albumTitleMax)
    .regex(/^[^\p{Cc}\p{Cs}]+$/u);

/** Được xuống dòng, không có ký tự điều khiển khác */
const description = z
    .string()
    .trim()
    .max(LIMITS.albumDescriptionMax)
    .regex(/^(?:[^\p{Cc}\p{Cs}]|[\r\n])*$/u)
    .transform(value => value || null)
    .nullable();

const memoryId = z.string().min(1).max(40);
const unique = (ids: string[]) => [...new Set(ids)];
const batch = z.array(memoryId).min(1).max(LIMITS.albumBatchMax).transform(unique);

/** POST /api/albums. `memoryIds`: thêm luôn các kỷ niệm đang chọn trên Tường */
export const createAlbumSchema = z.strictObject({ title, description: description.default(null), memoryIds: batch.optional() });
export type CreateAlbumInput = z.input<typeof createAlbumSchema>;
export type CreateAlbumData = z.output<typeof createAlbumSchema>;

/** PATCH /api/albums/:id. `coverMemoryId` phải đang nằm trong album; null = lấy kỷ niệm đầu tiên */
export const updateAlbumSchema = z.strictObject({ title, description, coverMemoryId: memoryId.nullable() }).partial();
export type UpdateAlbumInput = z.input<typeof updateAlbumSchema>;
export type UpdateAlbumData = z.output<typeof updateAlbumSchema>;

/** POST và DELETE /api/albums/:id/items */
export const albumItemsSchema = z.strictObject({ memoryIds: batch });
export type AlbumItemsInput = z.input<typeof albumItemsSchema>;

/** PUT /api/albums/:id/order: đủ mọi kỷ niệm đang thấy trong album, theo thứ tự mới */
export const albumOrderSchema = z.strictObject({
    memoryIds: z
        .array(memoryId)
        .max(LIMITS.albumItemsMax)
        .refine(ids => unique(ids).length === ids.length, "Duplicate memory"),
});

export type Album = {
    id: string;
    title: string;
    description: string | null;
    /** Không tính kỷ niệm đang ở thùng rác */
    count: number;
    /** Ảnh bìa đã chọn, hoặc kỷ niệm đầu tiên; null khi album trống */
    cover: MemoryCard | null;
    updatedAt: string;
};
export type AlbumsResponse = { items: Album[] };
export type AlbumDetail = Album & { items: MemoryCard[] };
export type AddAlbumItemsResponse = {
    /** Số kỷ niệm mới thêm; những cái đã có sẵn thì bỏ qua */
    added: number;
};
