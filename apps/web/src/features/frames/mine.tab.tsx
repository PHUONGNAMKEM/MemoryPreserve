import { LIMITS, type FrameConfig, type FrameTemplate } from "@memory/shared";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { buttonStyles } from "../../components/ui/button.styles";
import { ConfirmDialog } from "../../components/ui/dialog";
import { inputStyles } from "../../components/ui/input.styles";
import { errorText } from "../../lib/error.text";
import { useMe, useUpdateMe } from "../auth/auth.api";
import { useCreateTemplate, useDeleteTemplate, useFrameTemplates, useUpdateTemplate } from "./frames.api";
import { FrameShell } from "./memory.frame";

const linkButton = "text-sm underline underline-offset-4 disabled:opacity-50";

type MineTabProps = {
    frame: FrameConfig;
    onPick: (frame: FrameConfig) => void;
    photo: ReactNode;
    /** Tên mẫu đang gõ. Hộp thoại giữ, nên đổi tab hay lỡ tay đóng không mất. */
    name: string;
    onNameChange: (name: string) => void;
};

/** Tab Mẫu của tôi: lưu khung đang chỉnh để dùng lại, và chọn khung cho mọi kỷ niệm mới */
export function MineTab({ frame, onPick, photo, name, onNameChange }: MineTabProps) {
    const { t } = useTranslation();
    const nameId = useId();
    /** Khung lúc bấm đặt hoặc bỏ mặc định: chỉnh tiếp thì chữ "Đã lưu" không còn đúng */
    const [savedFor, setSavedFor] = useState<FrameConfig | null>(null);
    const templates = useFrameTemplates();
    const create = useCreateTemplate();
    const update = useUpdateTemplate();
    const remove = useDeleteTemplate();
    const { data: me } = useMe();
    const updateMe = useUpdateMe();
    const items = templates.data?.items ?? [];
    const full = items.length >= LIMITS.frameTemplatesMax;
    const error = create.error ?? update.error ?? remove.error ?? updateMe.error ?? templates.error;
    const busy = create.isPending || update.isPending || remove.isPending || updateMe.isPending;

    /** Lỗi của thao tác trước không được che kết quả của thao tác mới */
    const clearResults = () => [create, update, remove, updateMe].forEach(mutation => mutation.reset());
    function setDefault(defaultFrame: FrameConfig | null) {
        clearResults();
        setSavedFor(frame);
        updateMe.mutate({ defaultFrame });
    }

    function save(event: FormEvent) {
        event.preventDefault();
        event.stopPropagation(); // hộp thoại nằm trong form của kỷ niệm: không gửi luôn form ngoài
        clearResults();
        create.mutate({ name: name.trim(), config: frame }, { onSuccess: () => onNameChange("") });
    }

    return (
        <div className="space-y-8">
            <section>
                <h3 className="text-sm font-semibold">{t("frames.defaultTitle")}</h3>
                <p className="mt-1 text-sm text-fg-muted">{t("frames.defaultHint")}</p>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <button type="button" className={buttonStyles.secondary} disabled={busy} onClick={() => setDefault(frame)}>
                        {t("frames.setDefault")}
                    </button>
                    {me?.defaultFrame ? (
                        <button type="button" className={linkButton} disabled={busy} onClick={() => setDefault(null)}>
                            {t("frames.clearDefault")}
                        </button>
                    ) : null}
                    <span role="status" className="text-sm text-fg-muted">
                        {updateMe.isSuccess && savedFor === frame ? t("common.saved") : ""}
                    </span>
                </div>
            </section>

            <section>
                <h3 className="text-sm font-semibold">{t("frames.saveTitle")}</h3>
                <form onSubmit={save} className="mt-3 flex flex-wrap gap-2">
                    <label htmlFor={nameId} className="sr-only">
                        {t("frames.templateName")}
                    </label>
                    <input
                        id={nameId}
                        value={name}
                        maxLength={LIMITS.frameTemplateNameMax}
                        placeholder={t("frames.templateName")}
                        onChange={event => onNameChange(event.target.value)}
                        className={`${inputStyles} min-w-40 flex-1`}
                    />
                    <button type="submit" className={buttonStyles.secondary} disabled={!name.trim() || full || busy}>
                        {t("frames.saveTemplate")}
                    </button>
                </form>
                {full ? <p className="mt-2 text-sm text-fg-muted">{t("errors.TEMPLATE_LIMIT")}</p> : null}
                {error ? (
                    <p role="alert" className="mt-2 text-sm text-heart">
                        {errorText(error, t)}
                    </p>
                ) : null}
            </section>

            {items.length > 0 ? (
                <ul aria-label={t("frames.tabs.mine")} className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
                    {items.map(template => (
                        <li key={template.id}>
                            <TemplateItem
                                template={template}
                                photo={photo}
                                busy={busy}
                                onPick={() => onPick(template.config)}
                                onReplace={() => {
                                    clearResults();
                                    update.mutate({ id: template.id, config: frame });
                                }}
                                onDelete={() => {
                                    clearResults();
                                    remove.mutate(template.id);
                                }}
                            />
                        </li>
                    ))}
                </ul>
            ) : templates.isSuccess ? (
                <p className="text-sm text-fg-muted">{t("frames.noTemplates")}</p>
            ) : null}
        </div>
    );
}

type TemplateItemProps = {
    template: FrameTemplate;
    photo: ReactNode;
    busy: boolean;
    onPick: () => void;
    onReplace: () => void;
    onDelete: () => void;
};

function TemplateItem({ template, photo, busy, onPick, onReplace, onDelete }: TemplateItemProps) {
    const { t } = useTranslation();
    const [confirming, setConfirming] = useState(false);
    return (
        <>
            <button type="button" onClick={onPick} className="block w-full rounded-lg text-left">
                <FrameShell frame={template.config}>{photo}</FrameShell>
                <span className="mt-2 block truncate text-sm font-semibold">{template.name}</span>
            </button>
            <div className="mt-1 flex flex-wrap gap-x-3 text-fg-muted">
                <button type="button" disabled={busy} onClick={onReplace} className={linkButton} title={t("frames.replaceHint")}>
                    {t("frames.replaceTemplate")}
                    <span className="sr-only"> {template.name}</span>
                </button>
                <button type="button" disabled={busy} onClick={() => setConfirming(true)} className={linkButton}>
                    {t("memories.delete")}
                    <span className="sr-only"> {template.name}</span>
                </button>
            </div>
            {confirming ? (
                <ConfirmDialog
                    message={t("frames.deleteTemplateConfirm", { name: template.name })}
                    confirmLabel={t("frames.deleteTemplate")}
                    onCancel={() => setConfirming(false)}
                    onConfirm={() => {
                        setConfirming(false);
                        onDelete();
                    }}
                />
            ) : null}
        </>
    );
}
