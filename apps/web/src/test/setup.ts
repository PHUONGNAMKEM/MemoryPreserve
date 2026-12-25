import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// jsdom chưa có matchMedia, scrollTo và canvas 2D: thay bằng bản giả tối thiểu
Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string): MediaQueryList => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
    }),
});

window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;

// Trả null như trình duyệt không hỗ trợ canvas 2D: trời sao tự bỏ qua, test không bị ồn
HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext;

afterEach(() => {
    cleanup();
    localStorage.clear();
});
