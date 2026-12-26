import DOMPurify from "dompurify";
import { useMemo } from "react";
import "./fonts.css";
import "./rich.text.css";

/** Hiện nội dung kỷ niệm. Server đã làm sạch lúc lưu; ở đây lọc thêm lần nữa trước khi đưa vào trang. */
export function RichContent({ html }: { html: string }) {
    const clean = useMemo(
        () =>
            DOMPurify.sanitize(html, {
                USE_PROFILES: { html: true },
                FORBID_TAGS: ["style", "form", "input", "button", "iframe", "video", "audio"],
                ADD_ATTR: ["target"],
                ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|\/media\/)/i,
            }),
        [html],
    );
    return <div className="rich-text" dangerouslySetInnerHTML={{ __html: clean }} />;
}
