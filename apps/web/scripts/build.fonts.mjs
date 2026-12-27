// Sinh từ các gói @fontsource: src/components/editor/fonts.css (phông trong font.list.json) và src/styles/ui.fonts.css (phông giao diện).
// Chạy lại sau khi thêm phông hoặc nâng cấp gói: npm run fonts -w @memory/web
//
// Vì sao không import thẳng "@fontsource/x/400.css": file đó kéo theo cả chữ Nga, Hy Lạp, Ấn Độ...
// Ở đây chỉ lấy bộ chữ Việt và Latin, nét thường và nét đậm. Trình duyệt chỉ tải phông khi trang có chữ dùng tới nó.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const editorDir = fileURLToPath(new URL("../src/components/editor/", import.meta.url));
const uiFontsFile = fileURLToPath(new URL("../src/styles/ui.fonts.css", import.meta.url));
const fonts = JSON.parse(readFileSync(path.join(editorDir, "font.list.json"), "utf8"));

const SUBSETS = ["vietnamese", "latin"];
const WEIGHTS = [400, 700];
/** Phông giao diện, nạp trong main.tsx nên trình soạn thảo không nạp lại */
const UI_FONT = { name: "Be Vietnam Pro", id: "be-vietnam-pro", weights: [400, 500, 600, 700] };
/**
 * Poppins không có chữ Việt. Mượn của Be Vietnam Pro (dáng gần nhất); size-adjust cho chiều cao chữ bằng nhau.
 * Nếu không mượn, trình duyệt tự lấy phông hệ thống cho riêng chữ có dấu, nhìn rất lệch.
 */
const BORROW_VIETNAMESE = { poppins: { from: "be-vietnam-pro", sizeAdjust: "103%" } };

const packageDir = id => path.dirname(require.resolve(`@fontsource/${id}/package.json`));

/** Dải ký tự của một bộ chữ, đọc từ CSS gốc của gói */
function unicodeRange(id, subset, weight) {
    const css = readFileSync(path.join(packageDir(id), `${weight}.css`), "utf8");
    const block = css.split("@font-face").find(part => part.includes(`/${id}-${subset}-${weight}-normal.woff2`));
    const range = block && /unicode-range:\s*([^;]+);/.exec(block)?.[1];
    if (!range) throw new Error(`${id} has no "${subset}" subset at weight ${weight}`);
    return range.trim();
}

function fontFaces({ name, id, weights }) {
    const rules = [];
    for (const weight of weights) {
        for (const subset of SUBSETS) {
            const borrow = subset === "vietnamese" ? BORROW_VIETNAMESE[id] : undefined;
            const source = borrow?.from ?? id;
            rules.push(
                [
                    "@font-face {",
                    `    font-family: "${name}";`,
                    `    font-weight: ${weight};`,
                    "    font-style: normal;",
                    "    font-display: swap;",
                    `    src: url("@fontsource/${source}/files/${source}-${subset}-${weight}-normal.woff2") format("woff2");`,
                    ...(borrow ? [`    size-adjust: ${borrow.sizeAdjust};`] : []),
                    `    unicode-range: ${unicodeRange(source, subset, weight)};`,
                    "}",
                ].join("\n"),
            );
        }
    }
    return rules;
}

function write(file, rules) {
    const header = "/* File sinh tự động bởi scripts/build.fonts.mjs. Đừng sửa tay. */\n\n";
    writeFileSync(file, header + rules.join("\n\n") + "\n");
    console.warn(`${path.basename(file)}: ${rules.length} @font-face`);
}

write(uiFontsFile, fontFaces(UI_FONT));
write(
    path.join(editorDir, "fonts.css"),
    fonts
        .filter(({ id }) => id !== UI_FONT.id)
        // Phông chỉ có một nét (Pacifico, Lobster...) thì trình duyệt tự làm đậm
        .flatMap(font =>
            fontFaces({ ...font, weights: WEIGHTS.filter(weight => existsSync(path.join(packageDir(font.id), `${weight}.css`))) }),
        ),
);
