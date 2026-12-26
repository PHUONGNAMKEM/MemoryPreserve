import { Readable } from "node:stream";
import type { ReadableStream } from "node:stream/web";
import { MEDIA_WIDTHS } from "@memory/shared";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import type { CloudinaryConfig } from "../../config/env";
import type { StorageDriver } from "./storage";

/** Cloudinary tạo các cỡ nhỏ ngay trong lúc nhận ảnh, mạng chậm có lúc mất hơn 20 giây. Phải dưới 60 giây của nginx. */
const TIMEOUT_MS = 50_000;

/**
 * Ảnh lưu kiểu "authenticated": chỉ URL có chữ ký mới tải được, và chữ ký chỉ tạo ở server.
 * Strict transformations đang bật nên cỡ nhỏ phải khai trong `eager` lúc upload; `open` dùng đúng các biến đổi đó.
 */
const transformation = (width: number) => ({ width, crop: "limit", quality: "auto:good" });

/** Thông báo lỗi của Cloudinary có thể chứa key hoặc secret (ví dụ "Invalid api_key ..."): che trước khi vào log */
export function redactCredentials(message: string, { apiKey, apiSecret }: Pick<CloudinaryConfig, "apiKey" | "apiSecret">): string {
    return message.replaceAll(apiSecret, "[redacted]").replaceAll(apiKey, "[redacted]");
}

export function createCloudinaryDriver(config: CloudinaryConfig): StorageDriver {
    cloudinary.config({ cloud_name: config.cloudName, api_key: config.apiKey, api_secret: config.apiSecret, secure: true });
    const publicId = (key: string) => `${config.folder}/${key}`;
    // Tạo lỗi mới thay vì ném lỗi gốc: lỗi gốc mang theo cả thông tin request
    const failure = (action: string, error: unknown) => {
        const message = (error as { message?: unknown } | undefined)?.message;
        return new Error(`Cloudinary ${action} failed: ${typeof message === "string" ? redactCredentials(message, config) : "no details"}`);
    };

    return {
        name: "cloudinary",

        async put(key, webp) {
            const result = await new Promise<UploadApiResponse>((resolve, reject) => {
                const stream = cloudinary.uploader.upload_stream(
                    {
                        public_id: publicId(key),
                        type: "authenticated",
                        resource_type: "image",
                        overwrite: false,
                        eager: Object.values(MEDIA_WIDTHS).map(width => ({ ...transformation(width), format: "webp" })),
                        timeout: TIMEOUT_MS,
                    },
                    (error, response) => {
                        if (response && !error) resolve(response);
                        else reject(failure("upload", error));
                    },
                );
                stream.end(webp);
            });
            const eager = (result.eager ?? []) as { bytes?: number }[];
            return { bytes: eager.reduce((total, entry) => total + (entry.bytes ?? 0), result.bytes) };
        },

        async open(key, variant, signal) {
            const url = cloudinary.url(publicId(key), {
                type: "authenticated",
                resource_type: "image",
                sign_url: true,
                secure: true,
                format: "webp",
                ...(variant !== "lg" && { transformation: [transformation(MEDIA_WIDTHS[variant])] }),
            });
            const timeout = AbortSignal.timeout(TIMEOUT_MS);
            const response = await fetch(url, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
            if (response.status === 404) return null;
            // Không đưa URL vào thông báo lỗi: có URL đã ký là xem được ảnh
            if (!response.ok || !response.body) throw new Error(`Cloudinary delivery failed with ${response.status}`);
            const length = Number(response.headers.get("content-length"));
            return { body: Readable.fromWeb(response.body as ReadableStream), ...(length > 0 && { length }) };
        },

        async remove(key) {
            const options = { type: "authenticated", resource_type: "image", invalidate: true };
            const result = (await cloudinary.uploader.destroy(publicId(key), options).catch((error: unknown) => {
                throw failure("destroy", error);
            })) as { result?: string };
            if (result.result !== "ok" && result.result !== "not found") {
                throw new Error(`Cloudinary destroy failed: ${result.result ?? "no result"}`);
            }
        },
    };
}
