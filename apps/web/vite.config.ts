/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

// API chạy ở cổng 3003. Vite chuyển tiếp /api và /media để web và API chung một origin, giống production.
const apiTarget = process.env.MEMORY_API_URL ?? "http://127.0.0.1:3003";
const proxy = { "/api": apiTarget, "/media": apiTarget };

/**
 * CSP của trang web. nginx ở production phải đặt đúng như vậy (Phase 6); `vite preview` đặt sẵn để E2E bản build kiểm được.
 * style 'unsafe-inline': màu, phông, cỡ chữ trong kỷ niệm nằm ở thuộc tính style. script-src không nới (D-020).
 */
const CSP = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://res.cloudinary.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
].join("; ");

/** Phông của chữ thường và tiêu đề */
const PRELOADED_FONTS = ["latin-400", "vietnamese-400", "latin-600", "vietnamese-600"].map(name => `be-vietnam-pro-${name}-normal`);

/**
 * Tải phông chính cùng lúc với JavaScript. Để trình duyệt tự tìm thì phải chờ trang vẽ xong mới biết cần phông nào,
 * rồi dàn lại cả trang thêm một lần. Tên file có mã băm nên phải chèn lúc build.
 */
function preloadFonts(): Plugin {
    return {
        name: "memory:preload-fonts",
        transformIndexHtml: {
            order: "post",
            handler(_html, { bundle }) {
                if (!bundle) return;
                const files = Object.keys(bundle);
                return PRELOADED_FONTS.map(font => {
                    const file = files.find(name => name.includes(`/${font}-`) && name.endsWith(".woff2"));
                    if (!file) throw new Error(`Font to preload is not in the bundle: ${font}`);
                    return {
                        tag: "link",
                        attrs: { rel: "preload", as: "font", type: "font/woff2", crossorigin: true, href: `/${file}` },
                        injectTo: "head",
                    };
                });
            },
        },
    };
}

export default defineConfig({
    plugins: [react(), tailwindcss(), preloadFonts()],
    build: {
        // Phông để riêng thành file: nhúng vào CSS thì ai cũng phải tải, và CSP phải mở thêm data: cho phông
        assetsInlineLimit: file => (file.endsWith(".woff2") ? false : undefined),
        rolldownOptions: {
            output: {
                codeSplitting: {
                    groups: [
                        // Thư viện ít đổi: để file riêng thì mỗi lần deploy người dùng không phải tải lại
                        { name: "react", test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/, priority: 1 },
                        // Mọi thứ cần ngay lúc mở trang vào một file. Để tự chia thì thành hơn chục file cỡ 1 kB, mỗi file một lượt chờ mạng.
                        { name: "app", tags: ["$initial"] },
                    ],
                },
            },
        },
    },
    server: {
        port: 5173,
        strictPort: true,
        proxy,
    },
    preview: {
        port: 4173,
        strictPort: true,
        proxy,
        headers: { "Content-Security-Policy": CSP },
    },
    test: {
        name: "web",
        environment: "jsdom",
        setupFiles: ["./src/test/setup.ts"],
        restoreMocks: true,
    },
});
