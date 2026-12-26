import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { popupDrafts } from "../lib/drafts";
import { mockApi } from "./api.mock";

// jsdom chưa có matchMedia, scrollTo, canvas 2D và hộp thoại <dialog>: thay bằng bản giả tối thiểu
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

HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
};
HTMLDialogElement.prototype.close = function close() {
    this.open = false;
};

// jsdom chưa có scrollIntoView. Chrome mới trả về Promise: effect lỡ trả giá trị này cho React sẽ làm sập trang (L-011)
Element.prototype.scrollIntoView = (() => Promise.resolve()) as unknown as typeof Element.prototype.scrollIntoView;

// Mặc định mọi test chạy với API giả "chưa đăng nhập"; test cần khác thì gọi mockApi(...) lại
beforeEach(() => {
    mockApi();
});

afterEach(() => {
    vi.unstubAllGlobals();
    cleanup();
    localStorage.clear();
    popupDrafts.clear();
});
