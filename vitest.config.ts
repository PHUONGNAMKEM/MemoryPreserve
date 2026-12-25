import { defineConfig } from "vitest/config";

// Mỗi workspace là một project Vitest (cấu hình riêng nằm trong thư mục của nó)
export default defineConfig({
    test: {
        projects: ["packages/shared", "apps/api", "apps/web"],
    },
});
