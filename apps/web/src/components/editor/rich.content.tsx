import { useMemo } from "react";
import "./fonts.css";
import "./rich.text.css";
import { sanitizeRichHtml } from "./sanitize";

/** Hiện nội dung kỷ niệm */
export function RichContent({ html }: { html: string }) {
    const clean = useMemo(() => sanitizeRichHtml(html), [html]);
    return <div className="rich-text" dangerouslySetInnerHTML={{ __html: clean }} />;
}
