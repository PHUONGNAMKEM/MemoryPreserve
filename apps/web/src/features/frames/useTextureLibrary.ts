import type { FrameConfig } from "@memory/shared";
import { useDeleteTexture, useFrameTextures, useUploadTexture } from "./frames.api";

/** Bỏ viền hoa văn `id` khỏi khung, để viền về theo mẫu. Khung không dùng hoa văn đó thì trả lại y nguyên. */
export function withoutTexture<T extends FrameConfig | null>(frame: T, id: string): T {
    if (frame?.border?.kind !== "texture" || frame.border.mediaId !== id) return frame;
    const next = { ...frame };
    delete next.border;
    return next;
}

type Handlers = { onUploaded: (id: string) => void; onDeleted: (id: string) => void };

/**
 * Thư viện hoa văn. Gọi ở FrameEditor chứ không ở tab: tải ảnh có lúc mất hơn 20 giây,
 * người dùng đổi tab trong lúc chờ thì kết quả và lỗi vẫn phải còn.
 */
export function useTextureLibrary({ onUploaded, onDeleted }: Handlers) {
    const list = useFrameTextures();
    const uploading = useUploadTexture();
    const removing = useDeleteTexture();
    return {
        items: list.data?.items ?? [],
        loadError: list.isLoadingError ? list.error : null,
        reload: () => void list.refetch(),
        error: uploading.error ?? removing.error,
        isUploading: uploading.isPending,
        isRemoving: removing.isPending,
        upload(file: File) {
            removing.reset();
            uploading.mutate(file, { onSuccess: ({ id }) => onUploaded(id) });
        },
        remove(id: string) {
            if (!uploading.isPending) uploading.reset();
            removing.mutate(id, { onSuccess: () => onDeleted(id) });
        },
    };
}
export type TextureLibrary = ReturnType<typeof useTextureLibrary>;
