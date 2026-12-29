import type { DataExport, ExportedMemory, Locale } from "@memory/shared";
import type { TFunction } from "i18next";
import { sanitizeRichHtml } from "../../components/editor/sanitize";
import { formatDate, localToday } from "../../lib/date";
import { fileSlug } from "../../lib/download";

/** Tên file của từng ảnh trong ZIP, dễ đọc: images/2024-07-15-da-lat-mua-mua.webp */
export function imagePaths({ memories, media }: DataExport): Map<string, string> {
    const byId = new Map(memories.map(memory => [memory.id, memory]));
    const used = new Set<string>();
    return new Map(
        media.map(({ id, kind, memoryId }) => {
            const memory = byId.get(memoryId ?? "");
            const base = memory
                ? `${memory.memoryDate}-${fileSlug(memory.title ?? "", "memory")}${kind === "CONTENT" ? "-story" : ""}`
                : { AVATAR: "avatar", FRAME_TEXTURE: "frame-texture", THUMBNAIL: "unused", CONTENT: "unused" }[kind];
            let name = base;
            for (let copy = 2; used.has(name); copy++) name = `${base}-${copy}`;
            used.add(name);
            return [id, `images/${name}.webp`];
        }),
    );
}

const escapeHtml = (text: string) =>
    text.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);

/** Ảnh trong bài trỏ về file cạnh trang này thay cho /media trên server; ảnh không tải được thì ghi một dòng thay chỗ */
function localStory(html: string, paths: Map<string, string>, missing: string): string {
    const { body } = new DOMParser().parseFromString(sanitizeRichHtml(html), "text/html");
    for (const image of body.querySelectorAll("img")) {
        const path = paths.get(/^\/media\/([^/]+)\//.exec(image.getAttribute("src") ?? "")?.[1] ?? "");
        if (path) {
            image.setAttribute("src", path);
            image.removeAttribute("srcset");
        } else {
            image.replaceWith(`[${missing}]`);
        }
    }
    return body.innerHTML;
}

const STYLE = `
:root{color-scheme:light;--line:#ddd5c7;--muted:#6b6357}
*{box-sizing:border-box}
body{margin:0;padding:3rem 1.25rem 6rem;background:#faf7f2;color:#1d1b26;font:1rem/1.7 system-ui,"Segoe UI",Roboto,sans-serif}
main,header{max-width:44rem;margin:0 auto}
h1{font-size:2rem;line-height:1.2;margin:0}
h2{font-size:1.4rem;margin:3.5rem 0 1rem;padding-top:1.5rem;border-top:1px solid var(--line)}
h3{font-size:1.25rem;line-height:1.35;margin:1.25rem 0 0}
a{color:inherit;text-underline-offset:3px}
.muted{color:var(--muted);font-size:.9rem;margin:.25rem 0 0}
.wall{display:grid;grid-template-columns:repeat(auto-fill,minmax(9rem,1fr));gap:1.25rem;padding:0;margin:1.25rem 0 0;list-style:none}
.wall a{display:block;text-decoration:none;font-size:.9rem;font-weight:600;line-height:1.35}
.photo{display:block;width:100%;aspect-ratio:4/5;object-fit:cover;border:5px solid #fff;outline:1px solid var(--line);margin-bottom:.6rem}
.missing{display:grid;place-items:center;padding:1rem;text-align:center;color:var(--muted);font-size:.85rem;font-weight:400}
article{padding:3rem 0;border-top:1px solid var(--line)}
article:first-of-type{border-top:0}
article .photo{width:min(100%,24rem);border-width:8px;margin:0 auto}
.story{margin-top:1.25rem;overflow-wrap:break-word}
.story img{display:block;max-width:100%;height:auto;margin:1rem auto}
.story p{min-height:1.7em;margin:.75rem 0}
.story blockquote{margin:1rem 0;padding-left:1rem;border-left:3px solid var(--line);color:var(--muted)}
.story pre{overflow-x:auto;padding:1rem;background:#f1ebe1}
`;

/** Trang xem không cần mạng. Không có script nào; chữ của người dùng đều được thoát, HTML bài viết được lọc lại. */
export function archivePage(data: DataExport, paths: Map<string, string>, t: TFunction, locale: Locale): string {
    const cover = new Map(data.media.filter(({ kind }) => kind === "THUMBNAIL").map(({ id, memoryId }) => [memoryId, paths.get(id)]));
    const photo = (memory: ExportedMemory) => {
        const path = cover.get(memory.id);
        return path
            ? `<img class="photo" src="${path}" alt="" loading="lazy">`
            : `<span class="photo missing">${escapeHtml(t("dataExport.page.noPhoto"))}</span>`;
    };
    const titleOf = (memory: ExportedMemory) => escapeHtml(memory.title ?? t("memories.untitled"));
    const byId = new Map(data.memories.map(memory => [memory.id, memory]));
    const kept = data.memories.filter(({ deletedAt }) => !deletedAt);
    const trashed = data.memories.filter(({ deletedAt }) => deletedAt);

    const wall = (memories: ExportedMemory[]) =>
        `<ul class="wall">${memories
            .map(memory => `<li><a href="#${memory.id}">${photo(memory)}${titleOf(memory)}</a></li>`)
            .join("")}</ul>`;
    const article = (memory: ExportedMemory) => {
        const facts = [t(`categories.${memory.category}`), formatDate(memory.memoryDate, locale), ...memory.tags.map(tag => `#${tag}`)];
        return `<article id="${memory.id}">${photo(memory)}
<h3>${titleOf(memory)}</h3><p class="muted">${facts.map(escapeHtml).join(" · ")}</p>
<div class="story">${localStory(memory.contentHtml, paths, t("dataExport.page.noPhoto"))}</div></article>`;
    };
    const section = (heading: string, body: string) => `<h2>${escapeHtml(heading)}</h2>${body}`;

    const heading = escapeHtml(t("dataExport.page.title", { name: data.user.displayName, interpolation: { escapeValue: false } }));
    const exported = escapeHtml(
        t("dataExport.page.exported", { date: formatDate(localToday(new Date(data.exportedAt)), locale), count: data.memories.length }),
    );
    return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${heading}</title>
<style>${STYLE}</style>
</head>
<body>
<header><h1>${heading}</h1><p class="muted">${exported}</p></header>
<main>
${wall(kept)}
${data.albums
    .map(album =>
        section(
            `${t("albums.title")}: ${album.title}`,
            `${album.description ? `<p>${escapeHtml(album.description).replace(/\r?\n/g, "<br>")}</p>` : ""}${wall(
                album.memoryIds.flatMap(id => {
                    const memory = byId.get(id);
                    return memory && !memory.deletedAt ? [memory] : [];
                }),
            )}`,
        ),
    )
    .join("\n")}
${kept.length > 0 ? section(t("dataExport.page.memories"), kept.map(article).join("\n")) : ""}
${trashed.length > 0 ? section(t("trash.title"), trashed.map(article).join("\n")) : ""}
</main>
</body>
</html>
`;
}
