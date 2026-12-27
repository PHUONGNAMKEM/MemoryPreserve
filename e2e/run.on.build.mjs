// `npm run test:e2e:build -- [tham số của Playwright]`: chạy E2E trên bản build (xem playwright.config.ts).
// Dùng file này vì cú pháp `BIEN=1 lệnh` không chạy được trên Windows.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("cli.js", import.meta.resolve("@playwright/test")));
const { status } = spawnSync(process.execPath, [cli, "test", ...process.argv.slice(2)], {
    stdio: "inherit",
    env: { ...process.env, E2E_BUILD: "1" },
});
process.exit(status ?? 1);
