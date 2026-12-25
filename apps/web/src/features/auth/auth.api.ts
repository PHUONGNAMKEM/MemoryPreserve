import type { AuthProvidersResponse, DevLoginInput, Me, OAuthProvider, UpdateMeInput } from "@memory/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiFetch } from "../../lib/api";

export const ME_QUERY_KEY = ["me"] as const;

/** Người dùng hiện tại; null = chưa đăng nhập (API trả 401) */
export function useMe() {
    return useQuery({
        queryKey: ME_QUERY_KEY,
        queryFn: async (): Promise<Me | null> => {
            try {
                return await apiFetch<Me>("/api/me");
            } catch (error) {
                if (error instanceof ApiError && error.status === 401) return null;
                throw error;
            }
        },
        staleTime: 5 * 60_000,
    });
}

export function useAuthProviders() {
    return useQuery({
        queryKey: ["auth", "providers"],
        queryFn: () => apiFetch<AuthProvidersResponse>("/api/auth/providers"),
        staleTime: Infinity,
    });
}

/** Link bắt đầu đăng nhập (đi thẳng tới API, không qua router). mode "link" = liên kết thêm từ trang Cài đặt. */
export function oauthStartUrl(provider: OAuthProvider, redirect: string, mode?: "link") {
    const params = new URLSearchParams({ redirect });
    if (mode) params.set("mode", mode);
    return `/api/auth/${provider}/start?${params.toString()}`;
}

export function useUpdateMe() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (input: UpdateMeInput) => apiFetch<Me>("/api/me", { method: "PATCH", body: input }),
        onSuccess: me => queryClient.setQueryData(ME_QUERY_KEY, me),
    });
}

export function useUnlinkAccount() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (provider: OAuthProvider) => apiFetch<Me>(`/api/me/accounts/${provider}`, { method: "DELETE" }),
        onSuccess: me => queryClient.setQueryData(ME_QUERY_KEY, me),
    });
}

/** Sau khi đăng xuất hoặc xoá tài khoản: bỏ mọi dữ liệu cũ trong bộ nhớ đệm, đánh dấu chưa đăng nhập */
function useSignedOut() {
    const queryClient = useQueryClient();
    return () => {
        queryClient.removeQueries({ predicate: query => query.queryKey[0] !== "auth" });
        queryClient.setQueryData(ME_QUERY_KEY, null);
    };
}

export function useLogout() {
    const signedOut = useSignedOut();
    return useMutation({
        mutationFn: () => apiFetch<void>("/api/auth/logout", { method: "POST" }),
        onSuccess: signedOut,
    });
}

export function useDeleteAccount() {
    const signedOut = useSignedOut();
    return useMutation({
        mutationFn: () => apiFetch<void>("/api/me", { method: "DELETE", body: { confirm: "DELETE" } }),
        onSuccess: signedOut,
    });
}

export function useDevLogin() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (input: DevLoginInput) => apiFetch<void>("/api/auth/dev-login", { method: "POST", body: input }),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY }),
    });
}
