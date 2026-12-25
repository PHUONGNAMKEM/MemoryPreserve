// Đóng gói API thành dist/server.js (ESM, Node 22).
// Thư viện trong "dependencies" để nguyên (Node nạp từ node_modules lúc chạy);
// riêng @memory/* là mã TypeScript trong monorepo nên được gộp thẳng vào bản build.
import { readFile } from "node:fs/promises";
import { build } from "esbuild";

const pkg = JSON.parse(await readFile(new URL("./package.json", import.meta.url), "utf8"));
const external = Object.keys(pkg.dependencies ?? {}).filter(name => !name.startsWith("@memory/"));

await build({
    entryPoints: ["src/server.ts"],
    outfile: "dist/server.js",
    bundle: true,
    platform: "node",
    target: "node22",
    format: "esm",
    sourcemap: true,
    external,
    logLevel: "info",
});
