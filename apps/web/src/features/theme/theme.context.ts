import type { Theme } from "@memory/shared";
import { createContext, useContext } from "react";

export type ThemeContextValue = {
    theme: Theme;
    setTheme: (theme: Theme) => void;
    toggleTheme: () => void;
};

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme(): ThemeContextValue {
    const value = useContext(ThemeContext);
    if (!value) throw new Error("useTheme must be used inside <ThemeProvider>");
    return value;
}
