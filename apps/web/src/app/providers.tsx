import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { markSessionExpired } from "../features/auth/auth.api";
import { ThemeProvider } from "../features/theme/theme.provider";
import { setUnauthorizedHandler } from "../lib/api";

function createQueryClient() {
    return new QueryClient({
        defaultOptions: {
            queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
        },
    });
}

/** Các provider bọc ngoài router: dữ liệu server (TanStack Query) và theme */
export function AppProviders({ children }: { children: ReactNode }) {
    const [queryClient] = useState(createQueryClient);
    // Phiên hết hạn giữa chừng: RequireAuth sẽ chuyển tới trang đăng nhập kèm đường quay lại. Nháp trên máy được giữ.
    useEffect(() => setUnauthorizedHandler(() => markSessionExpired(queryClient)), [queryClient]);
    return (
        <QueryClientProvider client={queryClient}>
            <ThemeProvider>{children}</ThemeProvider>
        </QueryClientProvider>
    );
}
