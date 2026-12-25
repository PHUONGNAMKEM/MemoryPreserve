import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ThemeProvider } from "../features/theme/theme.provider";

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
    return (
        <QueryClientProvider client={queryClient}>
            <ThemeProvider>{children}</ThemeProvider>
        </QueryClientProvider>
    );
}
