import { MEDIA_URL_PATTERN, mediaUrl } from "@memory/shared";
import type { Editor } from "@tiptap/core";
import ImageExtension from "@tiptap/extension-image";
import { TextAlign } from "@tiptap/extension-text-align";
import { BackgroundColor, Color, FontFamily, FontSize, TextStyle } from "@tiptap/extension-text-style";
import { Placeholder } from "@tiptap/extensions";
import { Selection, type Transaction } from "@tiptap/pm/state";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "../../lib/api";
import { errorText } from "../../lib/error.text";
import { uploadContentImage } from "../../lib/image";
import { EditorToolbar } from "./editor.toolbar";
import "./editor.css";
import "./fonts.css";
import "./rich.text.css";

type RichEditorProps = {
    /** Chỉ đọc lúc mở. Muốn nạp nội dung khác thì đổi `key` của component. */
    initialHtml: string;
    onChange: (html: string) => void;
    label: string;
    /** Đang tải ảnh lên: lưu lúc này thì bài thiếu ảnh */
    onUploadingChange: (uploading: boolean) => void;
};

const FILE_PROBLEMS = new Set(["BAD_IMAGE", "FILE_TOO_LARGE"]);

const imagesOf = (data: DataTransfer | null) => [...(data?.files ?? [])].filter(file => file.type.startsWith("image/"));

/** Bỏ các đoạn trống ở cuối: Tiptap tự thêm một đoạn khi bài kết thúc bằng ảnh, đó không phải người dùng sửa */
const htmlOf = (editor: Editor) => (editor.isEmpty ? "" : editor.getHTML().replace(/(?:<p><\/p>)+$/, ""));

/** HTML dán vào chỉ là một tấm ảnh ("Sao chép hình ảnh" trên trình duyệt), không kèm chữ */
function isSingleImage(html: string) {
    const { body } = new DOMParser().parseFromString(html, "text/html");
    return body.querySelectorAll("img").length === 1 && !body.textContent?.trim();
}

/** Ảnh trỏ sang trang khác sẽ bị server gỡ khi lưu: bỏ ngay lúc dán để người dùng thấy, thay vì mất sau đó */
function dropExternalImages(html: string) {
    const { body } = new DOMParser().parseFromString(html, "text/html");
    const images = body.querySelectorAll("img");
    if (images.length === 0) return { html, dropped: false };
    let dropped = false;
    for (const image of images) {
        // image.src đã là địa chỉ đầy đủ; ảnh chép từ chính trang này đưa về dạng /media/…
        const { origin } = window.location;
        const path = image.src.startsWith(`${origin}/`) ? image.src.slice(origin.length) : "";
        if (MEDIA_URL_PATTERN.test(path)) {
            image.setAttribute("src", path);
        } else {
            image.remove();
            dropped = true;
        }
    }
    return { html: body.innerHTML, dropped };
}

/** Đặt con trỏ vào chỗ gõ được sau ảnh. Để ảnh ở trạng thái đang chọn thì chữ gõ tiếp hoặc ảnh chèn tiếp sẽ thay mất nó. */
function moveCursorAfterImage(tr: Transaction, src: string) {
    let end = 0;
    tr.doc.descendants((node, position) => {
        if (node.type.name === "image" && node.attrs.src === src) end = position + node.nodeSize;
    });
    const next = Selection.findFrom(tr.doc.resolve(end), 1, true);
    if (next) {
        tr.setSelection(next);
        return;
    }
    const paragraph = tr.doc.type.schema.nodes.paragraph;
    if (paragraph) tr.insert(tr.doc.content.size, paragraph.create());
    tr.setSelection(Selection.atEnd(tr.doc));
}

/** Trình soạn thảo kiểu Word (port từ portfolio). HTML được server lọc lại khi lưu. */
export function RichEditor({ initialHtml, onChange, label, onUploadingChange }: RichEditorProps) {
    const { t, i18n } = useTranslation();
    const [uploading, setUploading] = useState(false);
    const [failure, setFailure] = useState<{ names: string[]; reason: unknown } | null>(null);
    const [externalDropped, setExternalDropped] = useState(false);
    const lastHtml = useRef(initialHtml);
    // Các hàm xử lý dán/thả được tạo một lần, trước khi editor tồn tại
    const editorRef = useRef<Editor | null>(null);

    async function insertImages(files: File[], position?: number) {
        setFailure(null);
        setExternalDropped(false);
        setUploading(true);
        onUploadingChange(true);
        const images: { type: "image"; attrs: { src: string; alt: string } }[] = [];
        const failed: string[] = [];
        for (const [index, file] of files.entries()) {
            try {
                const { id } = await uploadContentImage(file);
                images.push({ type: "image", attrs: { src: mediaUrl(id, "md"), alt: "" } });
            } catch (reason) {
                // Chỉ riêng file này hỏng thì tải tiếp các file sau; hết dung lượng, mất mạng... thì dừng luôn
                const onlyThisFile = reason instanceof ApiError && FILE_PROBLEMS.has(reason.code);
                failed.push(...(onlyThisFile ? [file] : files.slice(index)).map(({ name }) => name));
                setFailure({ names: [...failed], reason });
                if (!onlyThisFile) break;
            }
        }
        // Chèn một lần cho đúng thứ tự; ảnh nào tải xong trước khi có lỗi thì vẫn vào bài
        const current = editorRef.current;
        const last = images.at(-1);
        if (current && !current.isDestroyed && last) {
            // Người dùng có thể đã xoá bớt chữ trong lúc tải: vị trí thả không được vượt quá cuối bài
            const at = Math.min(position ?? current.state.selection.to, current.state.doc.content.size);
            current
                .chain()
                .focus()
                .insertContentAt(at, images, { updateSelection: false })
                .command(({ tr }) => {
                    moveCursorAfterImage(tr, last.attrs.src);
                    return true;
                })
                .run();
        }
        setUploading(false);
        onUploadingChange(false);
    }

    const editor = useEditor({
        extensions: [
            StarterKit.configure({
                heading: { levels: [2, 3, 4] },
                link: { openOnClick: false, defaultProtocol: "https", protocols: ["mailto"] },
            }),
            TextAlign.configure({ types: ["heading", "paragraph"] }),
            ImageExtension.configure({ resize: { enabled: true, alwaysPreserveAspectRatio: true, minWidth: 80, minHeight: 40 } }),
            Placeholder.configure({ placeholder: () => i18n.t("editor.placeholder") }),
            TextStyle,
            FontFamily,
            FontSize,
            Color,
            BackgroundColor,
        ],
        content: initialHtml,
        onCreate: ({ editor: current }) => void (lastHtml.current = htmlOf(current)),
        onUpdate: ({ editor: current }) => {
            const html = htmlOf(current);
            if (html === lastHtml.current) return;
            lastHtml.current = html;
            onChange(html);
        },
        editorProps: {
            attributes: { class: "rich-text editor-text", role: "textbox", "aria-multiline": "true", "aria-label": label },
            handlePaste: (_view, event) => {
                const files = imagesOf(event.clipboardData);
                const html = event.clipboardData?.getData("text/html") ?? "";
                // Chữ chép từ Word mang theo cả ảnh chụp của chính nó: khi đó lấy phần chữ
                if (files.length === 0 || (html && !isSingleImage(html))) return false;
                void insertImages(files);
                return true;
            },
            transformPastedHTML: html => {
                const result = dropExternalImages(html);
                setExternalDropped(result.dropped);
                return result.html;
            },
            handleDrop: (view, event, _slice, moved) => {
                const files = moved ? [] : imagesOf(event.dataTransfer);
                if (files.length === 0) return false;
                event.preventDefault();
                void insertImages(files, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos);
                return true;
            },
        },
    });
    useEffect(() => {
        editorRef.current = editor;
    }, [editor]);

    if (!editor) return null;

    return (
        <div className="editor">
            <EditorToolbar editor={editor} uploading={uploading} onPickImages={files => void insertImages(files)} />
            {failure ? (
                <p role="alert" className="px-4 pt-3 text-sm wrap-anywhere text-heart">
                    {t("editor.uploadFailed", {
                        names: failure.names.map(name => `“${name}”`).join(", "),
                        reason: errorText(failure.reason, t),
                    })}
                </p>
            ) : null}
            {externalDropped ? (
                <p role="status" className="px-4 pt-3 text-sm text-fg-muted">
                    {t("editor.externalImages")}
                </p>
            ) : null}
            <EditorContent editor={editor} />
        </div>
    );
}
