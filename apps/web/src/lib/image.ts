import { LIMITS, THUMBNAIL_ASPECT, type MediaInfo, type UploadKind } from "@memory/shared";
import { ApiError, apiFetch } from "./api";

export const ACCEPTED_IMAGES = "image/jpeg,image/png,image/webp";
/** File gốc được phép lớn hơn giới hạn của API, vì ảnh được thu nhỏ trên máy trước khi gửi */
const MAX_ORIGINAL_BYTES = 40 * 1024 * 1024;
const MAX_SIDE = 2000;
const MAX_THUMBNAIL_WIDTH = 1600;
/** Hoa văn chỉ hiện ở viền mảnh nên không cần lớn */
const MAX_TEXTURE_SIDE = 1200;
const QUALITY = 0.86;

export type CropArea = { x: number; y: number; width: number; height: number };

const badImage = () => new ApiError(400, "BAD_IMAGE", "Cannot read this image");

export function assertUsableImage(file: File) {
    if (!ACCEPTED_IMAGES.split(",").includes(file.type)) throw badImage();
    if (file.size > MAX_ORIGINAL_BYTES) throw new ApiError(413, "FILE_TOO_LARGE", "Image is too large");
}

/** Kích thước ảnh xuất ra: đúng tỉ lệ 4:5, không phóng to vùng cắt nhỏ */
export function thumbnailSize(area: Pick<CropArea, "width">) {
    const width = Math.max(4, Math.min(MAX_THUMBNAIL_WIDTH, Math.round(area.width)));
    return { width, height: Math.round(width / THUMBNAIL_ASPECT) };
}

/** Thu cạnh dài về tối đa MAX_SIDE, giữ tỉ lệ, không phóng to */
export function fitSize(width: number, height: number, maxSide = MAX_SIDE) {
    const scale = Math.min(1, maxSide / Math.max(width, height));
    return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

const toBlob = (canvas: HTMLCanvasElement, type: string) => new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, QUALITY));

/** Vẽ lại ảnh: bản mới nhỏ hơn và không còn GPS hay thông tin máy ảnh, trước cả khi rời khỏi máy người dùng */
async function draw(source: ImageBitmap, area: CropArea, size: { width: number; height: number }): Promise<Blob> {
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) throw badImage();
    context.imageSmoothingQuality = "high";
    context.drawImage(source, area.x, area.y, area.width, area.height, 0, 0, size.width, size.height);
    // Safari cũ không ghi được WebP và lặng lẽ trả PNG: dùng JPEG
    let blob = await toBlob(canvas, "image/webp");
    if (blob?.type !== "image/webp") blob = await toBlob(canvas, "image/jpeg");
    if (!blob) throw badImage();
    if (blob.size > LIMITS.uploadMaxMB * 1024 * 1024) throw new ApiError(413, "FILE_TOO_LARGE", "Image is too large");
    return blob;
}

async function withBitmap<T>(file: File, run: (bitmap: ImageBitmap) => Promise<T>): Promise<T> {
    assertUsableImage(file);
    const bitmap = await createImageBitmap(file).catch(() => {
        throw badImage();
    });
    try {
        return await run(bitmap);
    } finally {
        bitmap.close();
    }
}

async function upload(kind: UploadKind, blob: Blob): Promise<MediaInfo> {
    const form = new FormData();
    form.append("kind", kind);
    form.append("image", blob, "image");
    return apiFetch<MediaInfo>("/api/media", { method: "POST", body: form });
}

/** Cắt 4:5 theo vùng đã chọn, ngay trên máy */
export const cropThumbnail = (file: File, area: CropArea) => withBitmap(file, bitmap => draw(bitmap, area, thumbnailSize(area)));

export const uploadThumbnail = (cropped: Blob) => upload("THUMBNAIL", cropped);

const shrink = (file: File, maxSide: number) =>
    withBitmap(file, bitmap =>
        draw(bitmap, { x: 0, y: 0, width: bitmap.width, height: bitmap.height }, fitSize(bitmap.width, bitmap.height, maxSide)),
    );

/** Thu nhỏ rồi tải lên làm ảnh trong bài */
export const uploadContentImage = async (file: File) => upload("CONTENT", await shrink(file, MAX_SIDE));

/** Thu nhỏ rồi tải lên thư viện hoa văn của khung */
export const uploadTexture = async (file: File) => upload("FRAME_TEXTURE", await shrink(file, MAX_TEXTURE_SIDE));
