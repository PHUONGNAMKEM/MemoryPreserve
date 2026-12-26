import { z } from "zod";
import { DEFAULT_CATEGORY, LIMITS, MEMORY_CATEGORIES, type MemoryCategory } from "../constants";
import { frameConfigSchema, type FrameConfig } from "../frames/config";
import type { MediaInfo } from "./media";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Ngày dạng YYYY-MM-DD và có thật trên lịch (2025-02-29 bị từ chối) */
export function isCalendarDate(value: string): boolean {
    if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

const calendarDate = z.string().refine(isCalendarDate, "Invalid date");

/** Cho phép tới ngày mai theo giờ UTC: người ở múi giờ sớm hơn máy chủ vẫn chọn được "hôm nay" của họ */
const memoryDate = calendarDate.refine(value => Date.parse(value) <= Date.now() + DAY_MS, "Date is in the future");

/** Không xuống dòng, không ký tự điều khiển, không nửa emoji (Cs: chuỗi bị cắt giữa một ký tự ghép) */
const ONE_LINE = /^[^\p{Cc}\p{Cs}]*$/u;

const title = z
    .string()
    .trim()
    .max(LIMITS.titleMax)
    .regex(ONE_LINE)
    .transform(value => value || null)
    .nullable();

/** Bỏ dấu # đầu và khoảng trắng thừa */
export const cleanTag = (value: string) =>
    value
        .replace(/^[\s#]+/, "")
        .replace(/\s+/g, " ")
        .trim();

/** Tag trùng nhau (không phân biệt hoa/thường) thì giữ một */
const tags = z
    .array(z.string().max(200).transform(cleanTag).pipe(z.string().min(1).max(LIMITS.tagMax).regex(ONE_LINE)))
    .max(100)
    .transform(list => [...new Map(list.map(tag => [tag.toLowerCase(), tag])).values()])
    .pipe(z.array(z.string()).max(LIMITS.tagsMax));

const fields = {
    thumbnailId: z.string().min(1).max(40),
    title,
    category: z.enum(MEMORY_CATEGORIES),
    memoryDate,
    tags,
    contentHtml: z.string().max(LIMITS.contentMax),
    /** null = khung mặc định Nét mảnh */
    frame: frameConfigSchema.nullable(),
};

/** POST /api/memories */
export const createMemorySchema = z
    .object({
        ...fields,
        title: title.default(null),
        category: fields.category.default(DEFAULT_CATEGORY),
        tags: tags.default([]),
        contentHtml: fields.contentHtml.default(""),
        frame: fields.frame.default(null),
    })
    .strict();
export type CreateMemoryInput = z.input<typeof createMemorySchema>;
export type CreateMemoryData = z.output<typeof createMemorySchema>;

/**
 * PATCH /api/memories/:id: trường nào gửi lên thì sửa trường đó.
 * `baseUpdatedAt`: `updatedAt` của bản mà người dùng đang sửa; đã có bản mới hơn thì API trả 409 CONFLICT thay vì ghi đè.
 */
export const updateMemorySchema = z
    .object({ ...fields, isFavorite: z.boolean(), baseUpdatedAt: z.iso.datetime() })
    .partial()
    .strict();
export type UpdateMemoryInput = z.input<typeof updateMemorySchema>;
export type UpdateMemoryData = z.output<typeof updateMemorySchema>;

/** newest/oldest theo ngày kỷ niệm; created theo lúc lưu vào Memory */
export const MEMORY_SORTS = ["newest", "oldest", "created"] as const;
export type MemorySort = (typeof MEMORY_SORTS)[number];

const flag = z
    .enum(["0", "1"])
    .default("0")
    .transform(value => value === "1");

/** Query của GET /api/memories */
export const listMemoriesSchema = z.object({
    cursor: z.string().max(200).optional(),
    limit: z.coerce.number().int().min(1).max(48).default(24),
    category: z.enum(MEMORY_CATEGORIES).optional(),
    favorite: flag,
    year: z.coerce.number().int().min(1000).max(9999).optional(),
    q: z.string().trim().max(100).optional(),
    sort: z.enum(MEMORY_SORTS).default("newest"),
    trash: flag,
});
export type ListMemoriesQuery = z.output<typeof listMemoriesSchema>;

export const onThisDaySchema = z.object({ date: calendarDate });

/** Thẻ trên Tường */
export type MemoryCard = {
    id: string;
    title: string | null;
    category: MemoryCategory;
    /** YYYY-MM-DD */
    memoryDate: string;
    isFavorite: boolean;
    thumbnail: MediaInfo;
    frame: FrameConfig | null;
    createdAt: string;
    /** Có giá trị khi đang ở thùng rác */
    deletedAt: string | null;
};

export type MemoryDetail = MemoryCard & {
    tags: string[];
    contentHtml: string;
    updatedAt: string;
};

export type MemoryPage = { items: MemoryCard[]; nextCursor: string | null };
