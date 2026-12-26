/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// API chạy ở cổng 3003. Vite chuyển tiếp /api và /media để web và API chung một origin, giống production.
const apiTarget = process.env.MEMORY_API_URL ?? "http://127.0.0.1:3003";
const proxy = { "/api": apiTarget, "/media": apiTarget };

export default defineConfig({
    plugins: [react(), tailwindcss()],
    build: {
        // Phông để riêng thành file: nhúng vào CSS thì ai cũng phải tải, và CSP phải mở thêm data: cho phông
        assetsInlineLimit: file => (file.endsWith(".woff2") ? false : undefined),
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
    },
    test: {
        name: "web",
        environment: "jsdom",
        setupFiles: ["./src/test/setup.ts"],
        restoreMocks: true,
    },
});
