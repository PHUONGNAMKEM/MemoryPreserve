import type {
    AddAlbumItemsResponse,
    AlbumDetail,
    AlbumItemsInput,
    AlbumsResponse,
    CreateAlbumInput,
    UpdateAlbumInput,
} from "@memory/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiFetch } from "../../lib/api";
import { ALBUM_DETAILS_KEY, ALBUMS_KEY } from "./album.keys";

const LIST = [...ALBUMS_KEY, "list"] as const;
const detailKey = (id: string) => [...ALBUM_DETAILS_KEY, id] as const;

export function useAlbums() {
    return useQuery({ queryKey: LIST, queryFn: async () => (await apiFetch<AlbumsResponse>("/api/albums")).items });
}

/** null = không có album này (đã xoá, sai đường dẫn hoặc của người khác) */
export function useAlbum(id: string) {
    return useQuery({
        queryKey: detailKey(id),
        queryFn: async (): Promise<AlbumDetail | null> => {
            try {
                return await apiFetch<AlbumDetail>(`/api/albums/${encodeURIComponent(id)}`);
            } catch (error) {
                if (error instanceof ApiError && error.status === 404) return null;
                throw error;
            }
        },
    });
}

/** API trả về cả album: dùng luôn, khỏi tải lại */
function useStoreAlbum() {
    const queryClient = useQueryClient();
    return (album: AlbumDetail) => {
        queryClient.setQueryData(detailKey(album.id), album);
        void queryClient.invalidateQueries({ queryKey: LIST });
    };
}

const patchAlbum = (id: string, body: UpdateAlbumInput) => apiFetch<AlbumDetail>(`/api/albums/${id}`, { method: "PATCH", body });

export function useCreateAlbum() {
    return useMutation({
        mutationFn: (body: CreateAlbumInput) => apiFetch<AlbumDetail>("/api/albums", { method: "POST", body }),
        onSuccess: useStoreAlbum(),
    });
}

export function useUpdateAlbum(id: string) {
    return useMutation({ mutationFn: (input: UpdateAlbumInput) => patchAlbum(id, input), onSuccess: useStoreAlbum() });
}

export function useDeleteAlbum() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => apiFetch<void>(`/api/albums/${id}`, { method: "DELETE" }),
        // Không tải lại trang chi tiết: album đã mất, sẽ nháy "không tìm thấy" trước khi về danh sách
        onSuccess: () => void queryClient.invalidateQueries({ queryKey: LIST }),
    });
}

export function useAddToAlbum() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ albumId, memoryIds }: { albumId: string; memoryIds: string[] }) =>
            apiFetch<AddAlbumItemsResponse>(`/api/albums/${albumId}/items`, {
                method: "POST",
                body: { memoryIds } satisfies AlbumItemsInput,
            }),
        // Cả khi lỗi: album hoặc kỷ niệm có thể vừa bị xoá ở nơi khác
        onSettled: () => void queryClient.invalidateQueries({ queryKey: ALBUMS_KEY }),
    });
}

export function useRemoveFromAlbum(id: string) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (memoryIds: string[]) =>
            apiFetch<void>(`/api/albums/${id}/items`, { method: "DELETE", body: { memoryIds } satisfies AlbumItemsInput }),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ALBUMS_KEY }),
    });
}

/** Thứ tự đổi ngay khi thả tay. Các lần kéo liền nhau gửi lần lượt; API lỗi thì lấy lại thứ tự đang lưu. */
export function useReorderAlbum(id: string) {
    const queryClient = useQueryClient();
    const mutationKey = [...detailKey(id), "order"];
    const mutation = useMutation({
        mutationKey,
        scope: { id: mutationKey.join(".") },
        mutationFn: (memoryIds: string[]) => apiFetch<void>(`/api/albums/${id}/order`, { method: "PUT", body: { memoryIds } }),
        onSettled: () => {
            // Còn lần kéo khác đang chờ gửi thì chưa tải lại, kẻo thứ tự nhảy về bản cũ
            if (queryClient.isMutating({ mutationKey }) <= 1) void queryClient.invalidateQueries({ queryKey: ALBUMS_KEY });
        },
    });
    return {
        error: mutation.error,
        reorder(memoryIds: string[]) {
            // Lần tải lại đang chạy (nếu có) mang thứ tự cũ
            void queryClient.cancelQueries({ queryKey: detailKey(id) });
            queryClient.setQueryData<AlbumDetail | null>(detailKey(id), album => {
                if (!album) return album;
                const cards = new Map(album.items.map(card => [card.id, card]));
                return { ...album, items: memoryIds.flatMap(memoryId => cards.get(memoryId) ?? []) };
            });
            mutation.mutate(memoryIds);
        },
    };
}
