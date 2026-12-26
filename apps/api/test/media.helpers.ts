import { Readable } from "node:stream";
import type { MediaInfo, UploadKind } from "@memory/shared";
import sharp from "sharp";
import type { StorageDriver } from "../src/modules/media/storage";
import type { TestServer } from "./helpers";

/** Storage giả trong bộ nhớ. `failing` = giả lập Cloudinary lỗi mạng. */
export function fakeStorage() {
    const files = new Map<string, Buffer>();
    const state = { failing: false, puts: 0, opens: 0 };
    const check = () => {
        if (state.failing) throw new Error("fake storage is down");
    };
    const driver: StorageDriver = {
        name: "fake",
        async put(key, webp) {
            state.puts += 1;
            check();
            files.set(key, webp);
            return { bytes: webp.length + 100 }; // 100 byte giả làm các cỡ nhỏ
        },
        async open(key) {
            state.opens += 1;
            check();
            const file = files.get(key);
            return file ? { body: Readable.from([file]), length: file.length } : null;
        },
        async remove(key) {
            check();
            files.delete(key);
        },
    };
    return { driver, files, state };
}

type ImageOptions = { width?: number; height?: number; format?: "jpeg" | "png" | "webp" | "gif"; color?: string };

/** Ảnh thật sinh ngay trong test, mặc định đúng tỉ lệ 4:5 */
export function makeImage({ width = 80, height = 100, format = "jpeg", color = "#336699" }: ImageOptions = {}) {
    return sharp({ create: { width, height, channels: 3, background: color } })
        .toFormat(format)
        .toBuffer();
}

export function uploadForm(file: Buffer | null, kind?: string, type = "image/jpeg") {
    const form = new FormData();
    if (kind !== undefined) form.append("kind", kind);
    if (file) form.append("image", new Blob([new Uint8Array(file)], { type }), "photo.jpg");
    return form;
}

/** Tải một ảnh hợp lệ lên và trả thông tin ảnh */
export async function uploadImage(server: TestServer, cookie: string, kind: UploadKind = "THUMBNAIL"): Promise<MediaInfo> {
    const res = await server.call("POST", "/api/media", { cookie, form: uploadForm(await makeImage(), kind) });
    if (res.status !== 201) throw new Error(`Upload failed: ${res.status} ${JSON.stringify(res.body)}`);
    return res.body as MediaInfo;
}
