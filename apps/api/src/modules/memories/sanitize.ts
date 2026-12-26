import { MEDIA_URL_PATTERN } from "@memory/shared";
import sanitizeHtml from "sanitize-html";

const TAGS = [
    "p",
    "br",
    "h2",
    "h3",
    "h4",
    "strong",
    "em",
    "u",
    "s",
    "a",
    "ul",
    "ol",
    "li",
    "blockquote",
    "pre",
    "code",
    "hr",
    "img",
    "span",
];

const ALIGN = { "text-align": [/^(left|center|right|justify)$/] };
const COLOR = [/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i, /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/];
const TEXT_STYLE = {
    "font-family": [/^[\w\s,'"-]{1,80}$/], // không có dấu ngoặc nên không thể chứa url()
    "font-size": [/^[1-5][0-9]px$/],
    color: COLOR,
    "background-color": COLOR,
};

const digits = (value: string | undefined) => (value && /^\d{1,4}$/.test(value) ? value : undefined);

/**
 * Chỉ giữ những gì trình soạn thảo tạo ra được. Script, sự kiện, iframe, link javascript:, ảnh từ trang khác... bị gỡ.
 * Chạy mỗi lần lưu: chữ dán từ trang khác cũng có thể mang mã độc.
 */
export const sanitizeContent = (html: string) =>
    sanitizeHtml(html, {
        allowedTags: TAGS,
        allowedAttributes: {
            a: ["href", "target", "rel"],
            img: ["src", "alt", "width", "height", "loading"],
            ol: ["start"],
            p: ["style"],
            h2: ["style"],
            h3: ["style"],
            h4: ["style"],
            span: ["style"],
        },
        allowedClasses: { code: [/^language-[\w-]{1,30}$/] },
        allowedStyles: { "*": ALIGN, span: TEXT_STYLE },
        allowedSchemes: ["https", "http", "mailto"],
        allowProtocolRelative: false,
        transformTags: {
            b: "strong",
            i: "em",
            a: (tagName, attribs) => ({ tagName, attribs: { ...attribs, target: "_blank", rel: "noopener noreferrer nofollow" } }),
            img: (tagName, attribs) => {
                const width = digits(attribs.width);
                const height = digits(attribs.height);
                return {
                    tagName,
                    attribs: {
                        src: attribs.src ?? "",
                        alt: attribs.alt ?? "",
                        ...(width && { width }),
                        ...(height && { height }),
                        loading: "lazy",
                    },
                };
            },
        },
        exclusiveFilter: ({ tag, attribs }) => tag === "img" && !MEDIA_URL_PATTERN.test(attribs.src ?? ""),
    });

/** Id các ảnh nằm trong nội dung đã sanitize */
export function mediaIdsIn(html: string): string[] {
    const ids = new Set<string>();
    for (const [, src = ""] of html.matchAll(/<img\b[^>]*?\ssrc="([^"]*)"/g)) {
        const id = MEDIA_URL_PATTERN.exec(src)?.[1];
        if (id) ids.add(id);
    }
    return [...ids];
}

/** Chữ thuần của nội dung, trên một dòng */
export const toPlainText = (html: string) =>
    sanitizeHtml(html.replace(/<(\/p|\/h\d|\/li|\/pre|br\s*\/?)>/gi, " "), { allowedTags: [], allowedAttributes: {} })
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, "&")
        .replace(/\s+/g, " ")
        .trim();
