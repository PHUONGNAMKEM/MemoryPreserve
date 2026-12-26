import type { AdminSettings, SiteInfo, UpdateSiteSettingsInput } from "@memory/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "../../lib/api";
import { ME_QUERY_KEY } from "../auth/auth.api";

const SITE = ["site"] as const;
const ADMIN_SETTINGS = ["admin", "settings"] as const;

/** Thông tin chủ trang tự đặt: ủng hộ, liên hệ, thông báo chung */
export function useSite() {
    return useQuery({ queryKey: SITE, queryFn: () => apiFetch<SiteInfo>("/api/site"), staleTime: 5 * 60_000 });
}

export function useAdminSettings() {
    return useQuery({ queryKey: ADMIN_SETTINGS, queryFn: () => apiFetch<AdminSettings>("/api/admin/settings") });
}

/** Sửa xong thì trang Ủng hộ, thông báo và hạn mức của chính admin cũng đổi theo */
function useSettingsChanged() {
    const queryClient = useQueryClient();
    return (settings: AdminSettings) => {
        queryClient.setQueryData(ADMIN_SETTINGS, settings);
        void queryClient.invalidateQueries({ queryKey: SITE });
        void queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
    };
}

export function useUpdateSettings() {
    return useMutation({
        mutationFn: (input: UpdateSiteSettingsInput) => apiFetch<AdminSettings>("/api/admin/settings", { method: "PATCH", body: input }),
        onSuccess: useSettingsChanged(),
    });
}

/** null = gỡ mã QR */
export function useReplaceDonateQr() {
    return useMutation({
        mutationFn: (file: File | null) => {
            if (!file) return apiFetch<AdminSettings>("/api/admin/donate-qr", { method: "DELETE" });
            const form = new FormData();
            form.append("image", file);
            return apiFetch<AdminSettings>("/api/admin/donate-qr", { method: "PUT", body: form });
        },
        onSuccess: useSettingsChanged(),
    });
}
