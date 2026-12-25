import { DEFAULT_THEME, THEMES, type Theme } from "@memory/shared";

/** Khớp với public/theme-init.js */
export const THEME_STORAGE_KEY = "memory.theme";

/** Màu thanh trình duyệt trên điện thoại (meta theme-color) theo từng theme */
const THEME_COLORS: Record<Theme, string> = {
    night: "#001529",
    light: "#faf7f2",
};

const isTheme = (value: unknown): value is Theme => typeof value === "string" && (THEMES as readonly string[]).includes(value);

export function readStoredTheme(): Theme {
    try {
        const stored = localStorage.getItem(THEME_STORAGE_KEY);
        return isTheme(stored) ? stored : DEFAULT_THEME;
    } catch {
        return DEFAULT_THEME;
    }
}

export function storeTheme(theme: Theme) {
    try {
        localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
        // Trình duyệt chặn localStorage: chỉ là không nhớ được lựa chọn
    }
}

export function applyTheme(theme: Theme) {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[theme]);
}
