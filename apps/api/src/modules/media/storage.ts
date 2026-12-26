import type { Readable } from "node:stream";
import type { MediaVariant } from "@memory/shared";

export type StoredFile = { body: Readable; length?: number };

/** Nơi giữ file ảnh. Khoá dạng `u_<userId>/<ngẫu nhiên>`; driver tự thêm thư mục gốc của nó. */
export type StorageDriver = {
    readonly name: string;
    /** Lưu ảnh WebP và các cỡ nhỏ. Trả tổng dung lượng thật của mọi bản. */
    put(key: string, webp: Buffer): Promise<{ bytes: number }>;
    /** null khi không có file. `signal` huỷ tải khi trình duyệt đóng kết nối. */
    open(key: string, variant: MediaVariant, signal?: AbortSignal): Promise<StoredFile | null>;
    /** Xoá mọi bản của ảnh. Ảnh không tồn tại không phải là lỗi. */
    remove(key: string): Promise<void>;
};
