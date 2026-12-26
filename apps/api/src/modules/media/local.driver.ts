import { createReadStream } from "node:fs";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { MEDIA_VARIANTS, MEDIA_WIDTHS } from "@memory/shared";
import sharp from "sharp";
import type { StorageDriver } from "./storage";

/** Lưu ảnh trên đĩa cho máy dev và CI chưa có Cloudinary. Production không dùng tới (loadEnv bắt buộc có Cloudinary). */
export function createLocalDriver(root: string): StorageDriver {
    function fileOf(key: string, variant: string) {
        // Khoá do server tạo, vẫn kiểm để không bao giờ ra ngoài thư mục gốc
        if (!/^[\w-]+\/[\w-]+$/.test(key)) throw new Error("Invalid storage key");
        return path.join(root, `${key}.${variant}.webp`);
    }

    return {
        name: "local",

        async put(key, webp) {
            await mkdir(path.dirname(fileOf(key, "lg")), { recursive: true });
            const files = [{ variant: "lg", data: webp }];
            for (const [variant, width] of Object.entries(MEDIA_WIDTHS)) {
                files.push({
                    variant,
                    data: await sharp(webp).resize({ width, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer(),
                });
            }
            await Promise.all(files.map(({ variant, data }) => writeFile(fileOf(key, variant), data)));
            return { bytes: files.reduce((total, { data }) => total + data.length, 0) };
        },

        async open(key, variant) {
            const file = fileOf(key, variant);
            const info = await stat(file).catch(() => null);
            return info ? { body: createReadStream(file), length: info.size } : null;
        },

        async remove(key) {
            await Promise.all(MEDIA_VARIANTS.map(variant => rm(fileOf(key, variant), { force: true })));
        },
    };
}
