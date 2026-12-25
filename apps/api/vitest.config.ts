import { defineProject } from "vitest/config";

export default defineProject({
    test: {
        name: "api",
        environment: "node",
        include: ["test/**/*.test.ts"],
        // Kiểm DB test + áp migration một lần; mọi file dùng chung một DB nên chạy tuần tự
        globalSetup: ["./test/global-setup.ts"],
        setupFiles: ["./test/setup.ts"],
        fileParallelism: false,
    },
});
