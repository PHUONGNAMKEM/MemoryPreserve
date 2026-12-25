// PostToolUse hook (Edit|Write): format file Claude vừa sửa bằng Prettier của dự án. Không bao giờ chặn.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join, resolve, sep } from "node:path";

const cwd = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const projectRoot = resolve(cwd).toLowerCase() + sep;
const prettierBin = join(cwd, "node_modules", "prettier", "bin", "prettier.cjs");
const FORMATTABLE = /\.(js|mjs|cjs|jsx|ts|tsx|css|json|md|html|yml|yaml)$/i;

let raw = "";
process.stdin.on("data", chunk => (raw += chunk));
process.stdin.on("end", () => {
    try {
        const file = JSON.parse(raw).tool_input?.file_path;
        // Chỉ format file trong dự án (không đụng file ngoài như ~/.claude)
        const insideProject = typeof file === "string" && resolve(file).toLowerCase().startsWith(projectRoot);
        if (insideProject && FORMATTABLE.test(file) && existsSync(prettierBin)) {
            execFileSync(process.execPath, [prettierBin, "--write", "--log-level", "silent", file], { cwd, stdio: "ignore" });
        }
    } catch {
        // Lỗi format không được chặn Claude
    }
    process.exit(0);
});
