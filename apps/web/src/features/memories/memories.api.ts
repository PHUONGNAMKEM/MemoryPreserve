import type {
    AlbumDetail,
    BulkFrameInput,
    CreateMemoryInput,
    FrameConfig,
    MemoryCard,
    MemoryCategory,
    MemoryDetail,
    MemoryPage,
    MemorySort,
    UpdateMemoryInput,
} from "@memory/shared";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { ApiError, apiFetch } from "../../lib/api";
import { ALBUM_DETAILS_KEY, ALBUMS_KEY } from "../albums/album.keys";
import { ME_QUERY_KEY } from "../auth/auth.api";

export type MemoryFilters = {
    q?: string;
    category?: MemoryCategory;
    favorite?: boolean;
    year?: number;
    sort?: MemorySort;
    trash?: boolean;
};

const ALL = ["memories"] as const;
const LISTS = [...ALL, "list"] as const;
const detailKey = (id: string) => [...ALL, "detail", id] as const;

function listPath(filters: MemoryFilters, cursor: string | null) {
    const params = new URLSearchParams();
    if (filters.q) params.set("q", filters.q);
    if (filters.category) params.set("category", filters.category);
    if (filters.favorite) params.set("favorite", "1");
    if (filters.year) params.set("year", String(filters.year));
    if (filters.sort) params.set("sort", filters.sort);
    if (filters.trash) params.set("trash", "1");
    if (cursor) params.set("cursor", cursor);
    const query = params.toString();
    return `/api/memories${query ? `?${query}` : ""}`;
}

export function useMemories(filters: MemoryFilters) {
    return useInfiniteQuery({
        queryKey: [...LISTS, filters],
        queryFn: ({ pageParam }) => apiFetch<MemoryPage>(listPath(filters, pageParam)),
        initialPageParam: null as string | null,
        getNextPageParam: page => page.nextCursor,
        placeholderData: previous => previous, // đổi bộ lọc thì giữ danh sách cũ tới khi có kết quả, đỡ nháy
    });
}

/**
 * null = không có kỷ niệm này (đã xoá, sai đường dẫn hoặc của người khác).
 * `refetchOnMount: "always"` cho trang sửa, vì sửa trên bản cũ trong bộ nhớ đệm sẽ mất thay đổi từ máy khác.
 */
export function useMemory(id: string, { refetchOnMount }: { refetchOnMount?: "always" } = {}) {
    return useQuery({
        refetchOnMount,
        queryKey: detailKey(id),
        queryFn: async (): Promise<MemoryDetail | null> => {
            try {
                return await apiFetch<MemoryDetail>(`/api/memories/${encodeURIComponent(id)}`);
            } catch (error) {
                if (error instanceof ApiError && error.status === 404) return null;
                throw error;
            }
        },
    });
}

export function useMemoryYears() {
    return useQuery({ queryKey: [...ALL, "years"], queryFn: () => apiFetch<{ years: number[] }>("/api/memories/years") });
}

export function useOnThisDay(date: string, enabled: boolean) {
    return useQuery({
        queryKey: [...ALL, "onThisDay", date],
        queryFn: () => apiFetch<{ items: MemoryCard[] }>(`/api/memories/on-this-day?date=${date}`),
        enabled,
    });
}

/** Sau khi thêm, sửa, xoá: tải lại danh sách; dung lượng trong Cài đặt cũng có thể đổi */
function useRefresh() {
    const queryClient = useQueryClient();
    return () => {
        const isDetail = (key: readonly unknown[]) => key[1] === "detail";
        void queryClient.invalidateQueries({ queryKey: ALL, predicate: query => !isDetail(query.queryKey) });
        // Trang chi tiết chỉ đánh dấu là cũ: vừa xoá xong mà tải lại ngay thì nhận 404 và nháy "không tìm thấy" trước khi về Tường
        void queryClient.invalidateQueries({ queryKey: ALL, predicate: query => isDetail(query.queryKey), refetchType: "none" });
        // Kỷ niệm trong album cũng đổi theo: khung, tên, vào hoặc ra khỏi thùng rác
        void queryClient.invalidateQueries({ queryKey: ALBUMS_KEY });
        void queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
    };
}

export function useSaveMemory(id?: string) {
    const queryClient = useQueryClient();
    const refresh = useRefresh();
    return useMutation({
        mutationFn: (input: CreateMemoryInput & Pick<UpdateMemoryInput, "baseUpdatedAt">) =>
            id
                ? apiFetch<MemoryDetail>(`/api/memories/${id}`, { method: "PATCH", body: input satisfies UpdateMemoryInput })
                : apiFetch<MemoryDetail>("/api/memories", { method: "POST", body: input }),
        onSuccess: memory => {
            queryClient.setQueryData(detailKey(memory.id), memory);
            refresh();
        },
    });
}

/** Đổi khung của một kỷ niệm ngay từ trang chi tiết */
export function useSetFrame(id: string) {
    const queryClient = useQueryClient();
    const refresh = useRefresh();
    return useMutation({
        mutationFn: (frame: FrameConfig) =>
            apiFetch<MemoryDetail>(`/api/memories/${id}`, { method: "PATCH", body: { frame } satisfies UpdateMemoryInput }),
        onSuccess: memory => {
            queryClient.setQueryData(detailKey(memory.id), memory);
            refresh();
        },
    });
}

/** Đổi khung nhiều kỷ niệm: tất cả hoặc không gì cả */
export function useBulkFrame() {
    const refresh = useRefresh();
    return useMutation({
        mutationFn: (input: BulkFrameInput) => apiFetch<void>("/api/memories/frame", { method: "PATCH", body: input }),
        onSuccess: refresh,
        // Có kỷ niệm đã bị xoá ở nơi khác: tải lại Tường để thấy đúng những gì còn
        onError: error => {
            if (error instanceof ApiError && error.status === 404) refresh();
        },
    });
}

/** Tim đổi ngay khi bấm; API lỗi thì trả về như cũ */
export function useToggleFavorite() {
    const queryClient = useQueryClient();
    const apply = (id: string, isFavorite: boolean) => {
        const patch = <T extends MemoryCard>(memory: T): T => (memory.id === id ? { ...memory, isFavorite } : memory);
        queryClient.setQueriesData<InfiniteData<MemoryPage>>({ queryKey: LISTS }, data =>
            data ? { ...data, pages: data.pages.map(page => ({ ...page, items: page.items.map(patch) })) } : data,
        );
        queryClient.setQueryData<MemoryDetail | null>(detailKey(id), memory => (memory ? patch(memory) : memory));
        queryClient.setQueriesData<AlbumDetail | null>({ queryKey: ALBUM_DETAILS_KEY }, album =>
            album ? { ...album, items: album.items.map(patch) } : album,
        );
    };
    return useMutation({
        mutationFn: ({ id, isFavorite }: { id: string; isFavorite: boolean }) =>
            apiFetch<MemoryDetail>(`/api/memories/${id}`, { method: "PATCH", body: { isFavorite } satisfies UpdateMemoryInput }),
        onMutate: async ({ id, isFavorite }) => {
            await Promise.all([LISTS, detailKey(id), ALBUM_DETAILS_KEY].map(queryKey => queryClient.cancelQueries({ queryKey })));
            apply(id, isFavorite);
        },
        onError: (_error, { id, isFavorite }) => apply(id, !isFavorite),
        onSettled: () => queryClient.invalidateQueries({ queryKey: LISTS }),
    });
}

export function useTrashMemory() {
    const refresh = useRefresh();
    return useMutation({
        mutationFn: (id: string) => apiFetch<void>(`/api/memories/${id}`, { method: "DELETE" }),
        onSuccess: refresh,
    });
}

export function useRestoreMemory() {
    const refresh = useRefresh();
    return useMutation({
        mutationFn: (id: string) => apiFetch<void>(`/api/memories/${id}/restore`, { method: "POST" }),
        onSuccess: refresh,
    });
}

export function useDestroyMemory() {
    const refresh = useRefresh();
    return useMutation({
        mutationFn: (id: string) => apiFetch<void>(`/api/memories/${id}/permanent`, { method: "DELETE" }),
        onSuccess: refresh,
    });
}
