import { THUMBNAIL_ASPECT } from "@memory/shared";
import sharp from "sharp";
import { HttpError } from "../../lib/http.error";

/** Cạnh dài nhất của bản lưu */
const MAX_SIDE = 2000;
/** Chặn "ảnh bom": file nhỏ nhưng giải nén ra khổng lồ */
export const MAX_INPUT_PIXELS = 40_000_000;
const ASPECT_TOLERANCE = 0.01;

// VPS ít RAM: mỗi ảnh dùng một luồng, không giữ cache giữa các ảnh
sharp.concurrency(1);
sharp.cache(false);

export type ProcessedImage = { webp: Buffer; width: number; height: number; lqip: string };

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Nhận dạng bằng những byte đầu của file. Không tin tên file hay Content-Type do client gửi. */
export function sniffImage(data: Buffer): "jpeg" | "png" | "webp" | null {
    if (data.length < 12) return null;
    if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return "jpeg";
    if (data.subarray(0, 8).equals(PNG_SIGNATURE)) return "png";
    if (data.toString("latin1", 0, 4) === "RIFF" && data.toString("latin1", 8, 12) === "WEBP") return "webp";
    return null;
}

let queue: Promise<unknown> = Promise.resolve();

/** Xử lý lần lượt từng ảnh, để nhiều người tải lên cùng lúc không làm hết RAM */
function oneAtATime<T>(task: () => Promise<T>): Promise<T> {
    const result = queue.then(task);
    queue = result.catch(() => undefined);
    return result;
}

async function encode(input: Buffer, maxSide: number): Promise<ProcessedImage> {
    const { data, info } = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" })
        .rotate() // xoay theo EXIF trước, vì bản lưu không còn EXIF (sharp mặc định bỏ mọi metadata, gồm cả GPS)
        .resize({ width: maxSide, height: maxSide, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true });
    const tiny = await sharp(data).resize({ width: 16, height: 32, fit: "inside" }).webp({ quality: 40 }).toBuffer();
    return { webp: data, width: info.width, height: info.height, lqip: `data:image/webp;base64,${tiny.toString("base64")}` };
}

/** Kiểm và mã hoá lại ảnh thành WebP sạch. File không phải ảnh hoặc hỏng → 400 BAD_IMAGE. */
export async function processImage(
    input: Buffer,
    options: { requireThumbnailAspect?: boolean; maxSide?: number } = {},
): Promise<ProcessedImage> {
    const badImage = () => new HttpError(400, "BAD_IMAGE", "Not a valid JPEG, PNG or WebP image");
    if (!sniffImage(input)) throw badImage();
    const image = await oneAtATime(() => encode(input, options.maxSide ?? MAX_SIDE)).catch(() => {
        throw badImage();
    });
    if (options.requireThumbnailAspect && Math.abs(image.width / image.height / THUMBNAIL_ASPECT - 1) > ASPECT_TOLERANCE) {
        throw new HttpError(400, "BAD_ASPECT", "Thumbnail must have a 4:5 aspect ratio");
    }
    return image;
}
