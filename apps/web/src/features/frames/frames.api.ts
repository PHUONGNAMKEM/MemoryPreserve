import type {
    CreateFrameTemplateInput,
    FrameTemplate,
    FrameTemplatesResponse,
    FrameTexturesResponse,
    MediaInfo,
    UpdateFrameTemplateInput,
} from "@memory/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../../lib/api";
import { uploadTexture } from "../../lib/image";
import { ME_QUERY_KEY } from "../auth/auth.api";

const TEMPLATES = ["frames", "templates"] as const;
const TEXTURES = ["frames", "textures"] as const;

export function useFrameTemplates() {
    return useQuery({ queryKey: TEMPLATES, queryFn: () => apiFetch<FrameTemplatesResponse>("/api/frame-templates") });
}

export function useCreateTemplate() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (input: CreateFrameTemplateInput) => apiFetch<FrameTemplate>("/api/frame-templates", { method: "POST", body: input }),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: TEMPLATES }),
    });
}

export function useUpdateTemplate() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ id, ...input }: UpdateFrameTemplateInput & { id: string }) =>
            apiFetch<FrameTemplate>(`/api/frame-templates/${id}`, { method: "PATCH", body: input }),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: TEMPLATES }),
    });
}

export function useDeleteTemplate() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => apiFetch<void>(`/api/frame-templates/${id}`, { method: "DELETE" }),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: TEMPLATES }),
    });
}

export function useFrameTextures() {
    return useQuery({ queryKey: TEXTURES, queryFn: () => apiFetch<FrameTexturesResponse>("/api/frame-textures") });
}

export function useUploadTexture() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (file: File): Promise<MediaInfo> => uploadTexture(file),
        onSuccess: () =>
            Promise.all([queryClient.invalidateQueries({ queryKey: TEXTURES }), queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY })]),
    });
}

/** Server gỡ hoa văn khỏi mọi khung đang dùng nó, nên kỷ niệm, mẫu và khung mặc định đều phải tải lại */
export function useDeleteTexture() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => apiFetch<void>(`/api/frame-textures/${id}`, { method: "DELETE" }),
        onSuccess: () =>
            Promise.all(
                [["frames"], ["memories"], ME_QUERY_KEY].map(queryKey => queryClient.invalidateQueries({ queryKey: [...queryKey] })),
            ),
    });
}
