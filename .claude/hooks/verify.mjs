// Stop hook: khi Claude định kết thúc lượt, chạy kiểm tra nhanh (typecheck + lint).
// Thất bại → exit 2 + stderr → Claude nhận lỗi và phải sửa tiếp.
// Muốn tắt: xoá mục "Stop" trong .claude/settings.json.
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

// Chỉ để lệnh NHANH (tổng dưới ~60 giây). Test đầy đủ chạy bằng /gate và CI.
const CHECKS = ["npm run typecheck --silent", "npm run lint --silent"];
const cwd = process.env.CLAUDE_PROJECT_DIR || process.cwd();

let raw = "";
process.stdin.on("data", chunk => (raw += chunk));
process.stdin.on("end", () => {
    let input = {};
    try {
        input = JSON.parse(raw || "{}");
    } catch {
        // input hỏng: coi như không có
    }

    // Claude đang sửa tiếp do hook này chặn lần trước → cho dừng, tránh vòng lặp vô hạn
    if (input.stop_hook_active) process.exit(0);

    // Chưa cài dependency thì chưa kiểm được
    if (!existsSync(join(cwd, "node_modules"))) process.exit(0);

    // Lượt chỉ hỏi đáp, không đổi file → bỏ qua
    try {
        if (!execSync("git status --porcelain", { cwd, encoding: "utf8" }).trim()) process.exit(0);
    } catch {
        process.exit(0);
    }

    for (const command of CHECKS) {
        try {
            execSync(command, { cwd, stdio: "pipe", encoding: "utf8" });
        } catch (error) {
            const output = `${error.stdout ?? ""}${error.stderr ?? ""}`.slice(-4000);
            process.stderr.write(`Kiểm tra thất bại: ${command}\n${output}\nHãy sửa trước khi kết thúc.`);
            process.exit(2);
        }
    }
    process.exit(0);
});
