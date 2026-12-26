import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import {
    AlignCenter,
    AlignJustify,
    AlignLeft,
    AlignRight,
    Baseline,
    Bold,
    Code,
    Highlighter,
    Image,
    Italic,
    Link,
    List,
    ListOrdered,
    Minus,
    Quote,
    Redo2,
    RemoveFormatting,
    SquareCode,
    Strikethrough,
    Underline,
    Undo2,
    type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ACCEPTED_IMAGES } from "../../lib/image";
import { buttonStyles } from "../ui/button.styles";
import { inputStyles } from "../ui/input.styles";
import { changeCase, type TextCase } from "./change.case";
import { FONT_GROUPS, FONTS, fontNameOf } from "./fonts";
import { TEMPLATE_IDS, TEMPLATES, type TemplateId } from "./templates";

const SIZES = [14, 16, 18, 20, 24, 30, 36, 48];
const HEADINGS = [2, 3, 4] as const;
const ALIGNS = [
    { name: "left", label: "alignLeft", icon: AlignLeft },
    { name: "center", label: "alignCenter", icon: AlignCenter },
    { name: "right", label: "alignRight", icon: AlignRight },
    { name: "justify", label: "alignJustify", icon: AlignJustify },
] as const;

/** Màu gợi ý cho người viết, chọn loại đọc được trên cả nền đêm lẫn nền giấy. Đây là dữ liệu của bài, không phải màu giao diện. */
const TEXT_COLORS = ["#e5484d", "#e8710a", "#b8860b", "#2f9e44", "#0c8599", "#3b82f6", "#8b5cf6", "#d6409f", "#808898"];
const HIGHLIGHTS = ["#fde68a", "#fecaca", "#bbf7d0", "#bae6fd", "#ddd6fe", "#fbcfe8"];
/** Chữ trên nền tô sáng phải tối, nếu không theme đêm sẽ là chữ sáng trên nền sáng */
const HIGHLIGHT_TEXT = "#1f2430";

type ColorPanel = "text" | "highlight";

type ToolbarProps = {
    editor: Editor;
    uploading: boolean;
    onPickImages: (files: File[]) => void;
};

export function EditorToolbar({ editor, uploading, onPickImages }: ToolbarProps) {
    const { t, i18n } = useTranslation();
    const fileInput = useRef<HTMLInputElement>(null);
    const toolbarRef = useRef<HTMLDivElement>(null);
    const [linkOpen, setLinkOpen] = useState(false);
    /** Địa chỉ đang gõ. Lỡ đóng ô liên kết thì mở lại vẫn còn. */
    const [link, setLink] = useState("");
    const [panel, setPanel] = useState<ColorPanel | null>(null);
    const anyOpen = linkOpen || panel !== null;

    // Bảng màu và ô liên kết: bấm ra ngoài hoặc nhấn Esc thì đóng. Bấm vào bài viết KHÔNG đóng, vì hay tô màu nhiều chỗ liền nhau.
    // Nghe "click" chứ không phải "pointerdown": đóng làm trang dồn lên, đóng sớm thì cú bấm vào nút Lưu sẽ trượt.
    useEffect(() => {
        if (!anyOpen) return;
        const close = () => {
            setPanel(null);
            setLinkOpen(false);
        };
        const onClick = (event: MouseEvent) => {
            const inside = toolbarRef.current?.closest(".editor") ?? toolbarRef.current;
            if (inside && !event.composedPath().includes(inside)) close();
        };
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") close();
        };
        document.addEventListener("click", onClick);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("click", onClick);
            document.removeEventListener("keydown", onKey);
        };
    }, [anyOpen]);

    // Đọc lại sau mỗi lần nội dung hoặc con trỏ thay đổi
    const state = useEditorState({
        editor,
        selector: ({ editor: current }) => {
            const style = current.getAttributes("textStyle") as Record<string, string | null | undefined>;
            return {
                bold: current.isActive("bold"),
                italic: current.isActive("italic"),
                underline: current.isActive("underline"),
                strike: current.isActive("strike"),
                code: current.isActive("code"),
                link: current.isActive("link"),
                bulletList: current.isActive("bulletList"),
                orderedList: current.isActive("orderedList"),
                blockquote: current.isActive("blockquote"),
                codeBlock: current.isActive("codeBlock"),
                image: current.isActive("image"),
                alt: (current.getAttributes("image").alt as string | null) ?? "",
                heading: HEADINGS.find(level => current.isActive("heading", { level })) ?? 0,
                align: ALIGNS.find(({ name }) => current.isActive({ textAlign: name }))?.name ?? "left",
                font: fontNameOf(style.fontFamily),
                size: style.fontSize ?? "",
                color: style.color ?? "",
                highlight: style.backgroundColor ?? "",
                noSelection: current.state.selection.empty,
                canUndo: current.can().undo(),
                canRedo: current.can().redo(),
            };
        },
    });
    const chain = () => editor.chain().focus();

    const button = (label: string, Icon: LucideIcon, onClick: () => void, extra: { active?: boolean; disabled?: boolean } = {}) => (
        <button
            type="button"
            className="editor-button"
            title={label}
            aria-label={label}
            aria-pressed={extra.active}
            disabled={extra.disabled}
            onMouseDown={event => event.preventDefault()} // giữ phần chữ đang chọn
            onClick={onClick}
        >
            <Icon aria-hidden="true" className="size-4.5" />
        </button>
    );

    const panelButton = (name: ColorPanel, label: string, Icon: LucideIcon) => (
        <button
            type="button"
            className="editor-button"
            title={label}
            aria-label={label}
            aria-expanded={panel === name}
            onMouseDown={event => event.preventDefault()}
            onClick={() => setPanel(current => (current === name ? null : name))}
        >
            <Icon aria-hidden="true" className="size-4.5" />
        </button>
    );

    function setHeading(level: number) {
        const heading = HEADINGS.find(value => value === level);
        if (heading) chain().setHeading({ level: heading }).run();
        else chain().setParagraph().run();
    }

    function setColor(name: ColorPanel, color: string | null) {
        if (name === "text") {
            if (color) chain().setColor(color).run();
            else chain().unsetColor().run();
        } else if (color) {
            chain().setBackgroundColor(color).setColor(HIGHLIGHT_TEXT).run();
        } else {
            chain().unsetBackgroundColor().unsetColor().run();
        }
    }

    function saveLink() {
        const typed = link.trim();
        const href = typed && !/^(https?:|mailto:)/i.test(typed) ? `https://${typed}` : typed;
        if (!href) {
            chain().extendMarkRange("link").unsetLink().run();
        } else if (state.noSelection && !state.link) {
            chain()
                .insertContent({ type: "text", text: typed, marks: [{ type: "link", attrs: { href } }] })
                .run();
        } else {
            chain().extendMarkRange("link").setLink({ href }).run();
        }
        setLink("");
        setLinkOpen(false);
    }

    return (
        <div ref={toolbarRef} className="editor-toolbar" role="toolbar" aria-label={t("editor.toolbar")}>
            <div className="editor-row">
                {button(t("editor.undo"), Undo2, () => chain().undo().run(), { disabled: !state.canUndo })}
                {button(t("editor.redo"), Redo2, () => chain().redo().run(), { disabled: !state.canRedo })}

                <select
                    className="editor-select"
                    aria-label={t("editor.style")}
                    value={state.heading}
                    onChange={event => setHeading(Number(event.target.value))}
                >
                    <option value={0}>{t("editor.paragraph")}</option>
                    {HEADINGS.map(level => (
                        <option key={level} value={level}>
                            {t("editor.heading", { level: level - 1 })}
                        </option>
                    ))}
                </select>

                <select
                    className="editor-select"
                    aria-label={t("editor.font")}
                    value={state.font}
                    onChange={event => {
                        const font = FONTS.find(({ name }) => name === event.target.value);
                        if (font) chain().setFontFamily(font.value).run();
                        else chain().unsetFontFamily().run();
                    }}
                >
                    <option value="">{t("editor.font")}</option>
                    {FONT_GROUPS.map(({ id, fonts }) => (
                        <optgroup key={id} label={t(`editor.fontGroups.${id}`)}>
                            {fonts.map(({ name, value }) => (
                                <option key={name} value={name} style={{ fontFamily: value }}>
                                    {name}
                                </option>
                            ))}
                        </optgroup>
                    ))}
                </select>
                <select
                    className="editor-select"
                    aria-label={t("editor.size")}
                    value={state.size}
                    onChange={event => {
                        if (event.target.value) chain().setFontSize(event.target.value).run();
                        else chain().unsetFontSize().run();
                    }}
                >
                    <option value="">{t("editor.size")}</option>
                    {SIZES.map(size => (
                        <option key={size} value={`${size}px`}>
                            {size}
                        </option>
                    ))}
                </select>

                {button(t("editor.bold"), Bold, () => chain().toggleBold().run(), { active: state.bold })}
                {button(t("editor.italic"), Italic, () => chain().toggleItalic().run(), { active: state.italic })}
                {button(t("editor.underline"), Underline, () => chain().toggleUnderline().run(), { active: state.underline })}
                {button(t("editor.strike"), Strikethrough, () => chain().toggleStrike().run(), { active: state.strike })}
                {panelButton("text", t("editor.textColor"), Baseline)}
                {panelButton("highlight", t("editor.highlight"), Highlighter)}

                <select
                    className="editor-select w-16"
                    aria-label={t("editor.changeCase")}
                    title={t("editor.changeCase")}
                    value=""
                    disabled={state.noSelection}
                    onChange={event => changeCase(editor, event.target.value as TextCase)}
                >
                    <option value="" disabled>
                        Aa
                    </option>
                    <option value="upper">{t("editor.upper")}</option>
                    <option value="lower">{t("editor.lower")}</option>
                    <option value="title">{t("editor.titleCase")}</option>
                </select>

                {ALIGNS.map(({ name, label, icon }) => (
                    <span key={name}>
                        {button(t(`editor.${label}`), icon, () => chain().setTextAlign(name).run(), { active: state.align === name })}
                    </span>
                ))}

                {button(t("editor.bulletList"), List, () => chain().toggleBulletList().run(), { active: state.bulletList })}
                {button(t("editor.orderedList"), ListOrdered, () => chain().toggleOrderedList().run(), { active: state.orderedList })}
                {button(t("editor.quote"), Quote, () => chain().toggleBlockquote().run(), { active: state.blockquote })}
                {button(t("editor.code"), Code, () => chain().toggleCode().run(), { active: state.code })}
                {button(t("editor.codeBlock"), SquareCode, () => chain().toggleCodeBlock().run(), { active: state.codeBlock })}
                {button(
                    t("editor.link"),
                    Link,
                    () => {
                        // Đang đứng trong một liên kết có sẵn thì sửa liên kết đó, không thì gõ tiếp địa chỉ lần trước
                        const href = editor.getAttributes("link").href as string | undefined;
                        if (!linkOpen && href) setLink(href);
                        setLinkOpen(!linkOpen);
                    },
                    { active: state.link },
                )}
                {button(t("editor.image"), Image, () => fileInput.current?.click(), { disabled: uploading })}
                {button(t("editor.line"), Minus, () => chain().setHorizontalRule().run())}
                {button(t("editor.clear"), RemoveFormatting, () => chain().unsetAllMarks().clearNodes().run())}

                <select
                    className="editor-select"
                    aria-label={t("editor.template")}
                    value=""
                    onChange={event => {
                        const html = TEMPLATES[event.target.value as TemplateId][i18n.language === "en" ? "en" : "vi"];
                        chain().insertContent(html).run();
                    }}
                >
                    <option value="" disabled>
                        {t("editor.template")}
                    </option>
                    {TEMPLATE_IDS.map(id => (
                        <option key={id} value={id}>
                            {t(`editor.templates.${id}`)}
                        </option>
                    ))}
                </select>
            </div>

            <input
                ref={fileInput}
                type="file"
                hidden
                multiple
                accept={ACCEPTED_IMAGES}
                data-testid="editor-image-input"
                onChange={event => {
                    const files = [...(event.target.files ?? [])];
                    event.target.value = ""; // để chọn lại đúng file vừa rồi vẫn được
                    if (files.length > 0) onPickImages(files);
                }}
            />

            {uploading ? (
                <p role="status" className="editor-extra text-fg-muted">
                    {t("editor.uploading")}
                </p>
            ) : null}

            {panel ? (
                <div className="editor-extra" role="group" aria-label={t(panel === "text" ? "editor.textColor" : "editor.highlight")}>
                    {(panel === "text" ? TEXT_COLORS : HIGHLIGHTS).map(color => (
                        <button
                            key={color}
                            type="button"
                            className="editor-swatch"
                            style={{ backgroundColor: color }}
                            aria-label={color}
                            title={color}
                            aria-pressed={(panel === "text" ? state.color : state.highlight) === color}
                            onMouseDown={event => event.preventDefault()}
                            onClick={() => setColor(panel, color)}
                        />
                    ))}
                    <label className="flex items-center gap-2 text-fg-muted">
                        {t("editor.customColor")}
                        <input
                            type="color"
                            className="h-8 w-10 cursor-pointer rounded bg-transparent"
                            value={/^#[0-9a-f]{6}$/i.test(state.color) && panel === "text" ? state.color : "#808898"}
                            onChange={event => setColor(panel, event.target.value)}
                        />
                    </label>
                    <button
                        type="button"
                        className="rounded-md px-2 py-1 text-fg-muted underline underline-offset-4 hover:text-fg"
                        onMouseDown={event => event.preventDefault()}
                        onClick={() => setColor(panel, null)}
                    >
                        {t("editor.noColor")}
                    </button>
                </div>
            ) : null}

            {/* Không dùng <form>: trình soạn thảo đã nằm trong form của trang */}
            {linkOpen ? (
                <div className="editor-extra">
                    <input
                        className={`${inputStyles} flex-1`}
                        autoFocus
                        value={link}
                        placeholder="https://"
                        aria-label={t("editor.linkAddress")}
                        onChange={event => setLink(event.target.value)}
                        onKeyDown={event => {
                            if (event.key !== "Enter") return;
                            event.preventDefault();
                            saveLink();
                        }}
                    />
                    <button type="button" className={buttonStyles.secondary} onClick={saveLink}>
                        {t("editor.applyLink")}
                    </button>
                </div>
            ) : null}

            {state.image ? (
                <label className="editor-extra">
                    <span className="shrink-0 text-fg-muted">{t("editor.alt")}</span>
                    <input
                        className={`${inputStyles} flex-1`}
                        value={state.alt}
                        maxLength={200}
                        onKeyDown={event => {
                            if (event.key === "Enter") event.preventDefault();
                        }}
                        onChange={event => editor.commands.updateAttributes("image", { alt: event.target.value })}
                    />
                </label>
            ) : null}
        </div>
    );
}
