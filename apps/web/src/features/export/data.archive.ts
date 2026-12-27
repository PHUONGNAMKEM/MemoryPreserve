import { mediaUrl, type DataExport, type Locale } from "@memory/shared";
import { downloadZip } from "client-zip";
import type { TFunction } from "i18next";
import { ApiError, apiFetch } from "../../lib/api";
import { archivePage, imagePaths } from "./archive.page";

const CONCURRENCY = 4;
const RETRY_DELAYS_MS = [500, 2000];

const wait = (ms: number, signal: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, ms);
        signal.addEventListener(
            "abort",
            () => {
                clearTimeout(timer);
                reject(signal.reason as Error);
            },
            { once: true },
        );
    });

/**
 * null = ảnh không còn trên kho hoặc kho lỗi: bỏ qua ảnh này và ghi lại.
 * Mất mạng hay hết phiên thì ném lỗi, vì các ảnh sau cũng sẽ hỏng theo.
 */
async function fetchImage(id: string, signal: AbortSignal): Promise<Blob | null> {
    for (let attempt = 0; ; attempt++) {
        const delay = RETRY_DELAYS_MS[attempt];
        try {
            const response = await fetch(mediaUrl(id, "lg"), { credentials: "same-origin", signal });
            if (response.ok) return await response.blob();
            // Hết phiên thì mọi ảnh đều 404 như ảnh không có thật: hỏi thẳng API để phân biệt
            if (response.status === 404) {
                await apiFetch("/api/me");
                return null;
            }
            if (delay === undefined) return null;
        } catch (error) {
            if (signal.aborted || error instanceof ApiError) throw error;
            if (delay === undefined) throw new ApiError(0, "NETWORK", "Network request failed");
        }
        await wait(delay, signal);
    }
}

export type ArchiveProgress = { done: number; total: number };
export type Archive = { blob: Blob; /** Tên file những ảnh không tải được */ missing: string[] };

type Options = { t: TFunction; locale: Locale; signal: AbortSignal; onProgress: (progress: ArchiveProgress) => void };

/** Đóng gói mọi dữ liệu thành ZIP ngay trên trình duyệt: server ít RAM nên chỉ trả JSON và từng ảnh */
export async function buildArchive({ t, locale, signal, onProgress }: Options): Promise<Archive> {
    const data = await apiFetch<DataExport>("/api/me/export", { signal });
    signal.throwIfAborted();
    const paths = imagePaths(data);
    const total = data.media.length;
    const missing: string[] = [];
    let done = 0;
    let failure: unknown;
    onProgress({ done, total });

    async function load({ id }: { id: string }) {
        const blob = await fetchImage(id, signal);
        const name = paths.get(id)!;
        if (!blob) {
            missing.push(name);
            paths.delete(id);
        }
        onProgress({ done: ++done, total });
        return blob && { name, input: blob };
    }

    // ZIP ghi lần lượt từng file; tải sẵn vài ảnh kế tiếp cho nhanh
    async function* files() {
        const queue: ReturnType<typeof load>[] = [];
        let next = 0;
        while (next < total || queue.length > 0) {
            while (queue.length < CONCURRENCY && next < total) {
                const loading = load(data.media[next++]!);
                loading.catch(() => {}); // lỗi được ném ra ở `await` bên dưới
                queue.push(loading);
            }
            const file = await queue.shift()!.catch((error: unknown) => {
                failure = error;
                throw error;
            });
            if (file) yield file;
        }
        // Ghi sau cùng, khi đã biết ảnh nào thiếu
        const media = data.media.map(item => ({ ...item, file: paths.get(item.id) ?? null }));
        yield { name: "memories.json", input: JSON.stringify({ ...data, media }, null, 2) };
        yield { name: "index.html", input: archivePage(data, paths, t, locale) };
    }

    const blob = await downloadZip(files())
        .blob()
        .catch((error: unknown) => {
            // Trình duyệt đổi lỗi trong luồng thành "network error" chung chung: trả lại lỗi gốc
            throw failure ?? error;
        });
    signal.throwIfAborted();
    return { blob, missing };
}
