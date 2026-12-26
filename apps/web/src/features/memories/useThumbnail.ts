import type { MediaInfo } from "@memory/shared";
import { useEffect, useRef, useState } from "react";
import { ApiError } from "../../lib/api";
import { assertUsableImage, cropThumbnail, uploadThumbnail, type CropArea } from "../../lib/image";

/** Vị trí và độ phóng lúc cắt, giữ lại để mở "Cắt lại" đúng chỗ cũ */
export type CropView = { crop: { x: number; y: number }; zoom: number };

/**
 * Ở mức 1, một chiều của ảnh vừa khít khung nên chỉ trượt được theo chiều kia.
 * Mở sẵn lớn hơn một chút để kéo được cả ngang lẫn dọc ngay từ đầu.
 */
const START_VIEW: CropView = { crop: { x: 0, y: 0 }, zoom: 1.2 };

type Picked = {
    file: File;
    /** Ảnh gốc, chỉ nằm trên máy */
    url: string;
    view: CropView;
    /** Bản đã cắt, xem được ngay trong lúc tải lên */
    previewUrl: string | null;
};

/**
 * Ảnh đại diện trong form: chọn → cắt trên máy → tải phần đã cắt lên.
 * Không bắt người dùng bấm "Dùng ảnh này": đổi khung hay lưu kỷ niệm cũng gọi `commit()`.
 */
export function useThumbnail(onChange: (thumbnail: MediaInfo) => void) {
    /** Ảnh đang cắt hoặc đang tải lên; null khi đã xong */
    const [picked, setPicked] = useState<Picked | null>(null);
    /** Ảnh gốc của thumbnail đang dùng, để "Cắt lại" */
    const [original, setOriginal] = useState<Picked | null>(null);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState<unknown>(null);
    // Vùng cắt đổi liên tục khi kéo ảnh: để trong ref, tránh vẽ lại cả form
    const selection = useRef<{ area: CropArea; view: CropView } | null>(null);
    const running = useRef<Promise<MediaInfo | null> | null>(null);
    const attempt = useRef(0);
    const urls = useRef<string[]>([]);

    useEffect(() => () => urls.current.splice(0).forEach(url => URL.revokeObjectURL(url)), []);

    function localUrl(blob: Blob) {
        const url = URL.createObjectURL(blob);
        urls.current.push(url);
        return url;
    }

    function open(file: File, view: CropView) {
        setError(null);
        selection.current = null;
        setPicked({ file, url: localUrl(file), view, previewUrl: null });
    }

    function pick(file: File | undefined) {
        if (!file) return;
        setError(null);
        try {
            assertUsableImage(file);
        } catch (reason) {
            setError(reason);
            return;
        }
        open(file, START_VIEW);
    }

    /** Bỏ ảnh đang cắt, quay lại ảnh đang dùng */
    function close() {
        attempt.current += 1;
        running.current = null;
        selection.current = null;
        setPicked(null);
        setUploading(false);
        setError(null);
    }

    async function upload({ file, url }: Picked): Promise<MediaInfo | null> {
        const mine = ++attempt.current;
        /** Người dùng đã bỏ nháp hoặc đóng ảnh này trong lúc chờ: kết quả không còn dùng nữa */
        const stale = () => attempt.current !== mine;
        setUploading(true);
        setError(null);
        try {
            const chosen = selection.current;
            if (!chosen) throw new ApiError(400, "BAD_IMAGE", "Cannot read this image");
            const blob = await cropThumbnail(file, chosen.area);
            if (stale()) return null;
            const ready: Picked = { file, url, view: chosen.view, previewUrl: localUrl(blob) };
            setPicked(ready);
            const thumbnail = await uploadThumbnail(blob);
            if (stale()) return null;
            onChange(thumbnail);
            setOriginal(ready);
            setPicked(null);
            return thumbnail;
        } catch (reason) {
            if (!stale()) setError(reason);
            return null;
        } finally {
            if (!stale()) {
                running.current = null;
                setUploading(false);
            }
        }
    }

    /** Dùng phần ảnh đang chọn. Trả null khi lỗi (lý do nằm ở `error`) hoặc không có ảnh nào đang cắt. */
    function commit(): Promise<MediaInfo | null> {
        if (!picked) return Promise.resolve(null);
        if (running.current) return running.current;
        const job = upload(picked);
        running.current = selection.current ? job : null; // chưa đọc được ảnh thì `upload` đã báo lỗi xong
        return job;
    }

    return {
        picked,
        uploading,
        error,
        /** Bản cắt trên máy của thumbnail đang dùng, hiện thay ảnh mờ trong lúc bản trên server tải về */
        localPreview: original?.previewUrl ?? null,
        pick,
        close,
        select: (area: CropArea, view: CropView) => void (selection.current = { area, view }),
        recrop: original ? () => open(original.file, original.view) : null,
        commit,
        /** Bỏ nháp: quên luôn ảnh gốc */
        reset() {
            close();
            setOriginal(null);
        },
    };
}
export type Thumbnail = ReturnType<typeof useThumbnail>;
