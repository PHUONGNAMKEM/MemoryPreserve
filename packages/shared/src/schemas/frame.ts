import { z } from "zod";
import { LIMITS } from "../constants";
import { frameConfigSchema, type FrameConfig } from "../frames/config";
import type { MediaInfo } from "./media";

const name = z
    .string()
    .trim()
    .min(1)
    .max(LIMITS.frameTemplateNameMax)
    .regex(/^[^\p{Cc}\p{Cs}]+$/u);

/** POST /api/frame-templates */
export const createFrameTemplateSchema = z.strictObject({ name, config: frameConfigSchema });
export type CreateFrameTemplateInput = z.infer<typeof createFrameTemplateSchema>;

/** PATCH /api/frame-templates/:id */
export const updateFrameTemplateSchema = createFrameTemplateSchema.partial();
export type UpdateFrameTemplateInput = z.infer<typeof updateFrameTemplateSchema>;

/** PATCH /api/memories/frame: đổi khung nhiều kỷ niệm, tất cả hoặc không gì cả */
export const bulkFrameSchema = z.strictObject({
    ids: z
        .array(z.string().min(1).max(40))
        .min(1)
        .max(LIMITS.bulkFrameMax)
        .transform(ids => [...new Set(ids)]),
    frame: frameConfigSchema.nullable(),
});
export type BulkFrameInput = z.infer<typeof bulkFrameSchema>;

/** Mẫu khung người dùng tự lưu */
export type FrameTemplate = { id: string; name: string; config: FrameConfig };
export type FrameTemplatesResponse = { items: FrameTemplate[] };
export type FrameTexturesResponse = { items: MediaInfo[] };
