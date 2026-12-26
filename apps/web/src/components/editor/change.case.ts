import type { Editor } from "@tiptap/core";
import { TextSelection } from "@tiptap/pm/state";

export type TextCase = "upper" | "lower" | "title";

export const CHANGE_CASE: Record<TextCase, (text: string) => string> = {
    upper: text => text.toLocaleUpperCase("vi"),
    lower: text => text.toLocaleLowerCase("vi"),
    title: text =>
        text
            .toLocaleLowerCase("vi")
            .replace(/(^|[\s("'“‘-])(\p{L})/gu, (_match, before: string, letter: string) => before + letter.toLocaleUpperCase("vi")),
};

/** Đổi hoa/thường phần đang chọn, như nút "Aa" của Word. Đậm, link, phông chữ giữ nguyên. */
export const changeCase = (editor: Editor, to: TextCase) =>
    editor
        .chain()
        .focus()
        .command(({ tr, state }) => {
            const { from, to: end, empty } = tr.selection;
            if (empty) return false;

            const parts: { start: number; stop: number; text: string; marks: (typeof state.doc)["marks"] }[] = [];
            tr.doc.nodesBetween(from, end, (node, position) => {
                if (!node.isText || !node.text) return;
                const start = Math.max(from, position);
                const stop = Math.min(end, position + node.nodeSize);
                parts.push({ start, stop, text: CHANGE_CASE[to](node.text.slice(start - position, stop - position)), marks: node.marks });
            });
            // Thay từ cuối về đầu để các vị trí phía trước vẫn đúng
            for (const { start, stop, text, marks } of parts.reverse()) tr.replaceWith(start, stop, state.schema.text(text, marks));
            tr.setSelection(TextSelection.create(tr.doc, from, Math.min(tr.doc.content.size, end)));
            return true;
        })
        .run();
