import DOMPurify from "dompurify";

/** Lọc HTML của kỷ niệm lần nữa ở trình duyệt; server đã làm sạch lúc lưu */
export const sanitizeRichHtml = (html: string): string =>
    DOMPurify.sanitize(html, {
        USE_PROFILES: { html: true },
        FORBID_TAGS: ["style", "form", "input", "button", "iframe", "video", "audio"],
        ADD_ATTR: ["target"],
        ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|\/media\/)/i,
    });
