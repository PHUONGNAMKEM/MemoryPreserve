import type { Theme } from "@memory/shared";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ThemeContext, type ThemeContextValue } from "./theme.context";
import { applyTheme, readStoredTheme, storeTheme } from "./theme.storage";

/** Theme đêm/sáng: nhớ trong localStorage, áp lên <html data-theme>. Lần vẽ đầu do public/theme-init.js lo. */
export function ThemeProvider({ children }: { children: ReactNode }) {
    const [theme, setThemeState] = useState<Theme>(readStoredTheme);

    useEffect(() => {
        applyTheme(theme);
    }, [theme]);

    const value = useMemo<ThemeContextValue>(() => {
        const setTheme = (next: Theme) => {
            storeTheme(next);
            setThemeState(next);
        };
        return {
            theme,
            setTheme,
            toggleTheme: () => setTheme(theme === "night" ? "light" : "night"),
        };
    }, [theme]);

    return <ThemeContext value={value}>{children}</ThemeContext>;
}
