import type { FrameConfig } from "../frames/config";
import type { MemoryCategory } from "../constants";
import type { FrameTemplate } from "./frame";

export const EXPORT_VERSION = 1;

export type ExportedMemory = {
    id: string;
    title: string | null;
    category: MemoryCategory;
    /** YYYY-MM-DD */
    memoryDate: string;
    tags: string[];
    contentHtml: string;
    isFavorite: boolean;
    frame: FrameConfig | null;
    createdAt: string;
    updatedAt: string;
    /** Có giá trị = đang ở thùng rác */
    deletedAt: string | null;
};

export type ExportedMedia = {
    id: string;
    kind: "THUMBNAIL" | "CONTENT" | "AVATAR" | "FRAME_TEXTURE";
    /** Kỷ niệm chứa ảnh; null với ảnh đại diện, hoa văn và ảnh tải lên mà chưa dùng */
    memoryId: string | null;
    width: number;
    height: number;
};

/** GET /api/me/export: mọi dữ liệu của người dùng, trừ file ảnh (tải riêng qua /media) */
export type DataExport = {
    version: typeof EXPORT_VERSION;
    exportedAt: string;
    user: {
        displayName: string;
        email: string | null;
        createdAt: string;
        accounts: { provider: string; email: string | null }[];
        defaultFrame: FrameConfig | null;
    };
    memories: ExportedMemory[];
    /** `memoryIds` theo thứ tự trong album, tính cả kỷ niệm ở thùng rác */
    albums: {
        id: string;
        title: string;
        description: string | null;
        coverMemoryId: string | null;
        memoryIds: string[];
        createdAt: string;
    }[];
    frameTemplates: FrameTemplate[];
    media: ExportedMedia[];
};
