import { cleanTag, LIMITS } from "@memory/shared";
import { X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { inputStyles } from "../../components/ui/input.styles";

type TagInputProps = { id: string; value: string[]; onChange: (tags: string[]) => void };

/** Gõ tag rồi nhấn Enter hoặc dấu phẩy; rời ô nhập cũng tính là thêm */
export function TagInput({ id, value, onChange }: TagInputProps) {
    const { t } = useTranslation();
    const [text, setText] = useState("");
    const full = value.length >= LIMITS.tagsMax;

    function add(raw: string) {
        const next = [...value];
        for (const part of raw.split(",")) {
            // Cắt trúng giữa một emoji thì bỏ luôn nửa còn lại
            const tag = cleanTag(part)
                .slice(0, LIMITS.tagMax)
                .replace(/\p{Cs}$/u, "")
                .trim();
            const exists = next.some(item => item.toLowerCase() === tag.toLowerCase());
            if (tag && !exists && next.length < LIMITS.tagsMax) next.push(tag);
        }
        setText("");
        if (next.length !== value.length) onChange(next);
    }

    return (
        <div>
            <input
                id={id}
                value={text}
                disabled={full}
                maxLength={200}
                placeholder={full ? t("memories.form.tagsFull", { max: LIMITS.tagsMax }) : t("memories.form.tagsPlaceholder")}
                className={inputStyles}
                onChange={event => (event.target.value.includes(",") ? add(event.target.value) : setText(event.target.value))}
                onBlur={() => add(text)}
                onKeyDown={event => {
                    // isComposing: Enter lúc đang gõ dấu bằng bộ gõ chỉ để chốt chữ
                    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                        event.preventDefault();
                        add(text);
                    } else if (event.key === "Backspace" && text === "" && value.length > 0) {
                        onChange(value.slice(0, -1));
                    }
                }}
            />
            {value.length > 0 ? (
                <ul className="mt-2 flex flex-wrap gap-2">
                    {value.map(tag => (
                        <li key={tag} className="inline-flex items-center gap-1 rounded-full bg-surface-strong py-1 pr-1 pl-3 text-sm">
                            {tag}
                            <button
                                type="button"
                                aria-label={t("memories.form.removeTag", { tag })}
                                onClick={() => onChange(value.filter(item => item !== tag))}
                                className="inline-flex size-6 items-center justify-center rounded-full text-fg-muted hover:bg-line hover:text-fg"
                            >
                                <X aria-hidden="true" className="size-3.5" />
                            </button>
                        </li>
                    ))}
                </ul>
            ) : null}
        </div>
    );
}
