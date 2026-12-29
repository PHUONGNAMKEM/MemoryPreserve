import { DEFAULT_FRAME, FRAME_GROUPS, FRAME_PRESET_IDS, FRAME_PRESETS, type FrameConfig, type FramePresetId } from "@memory/shared";
import { X } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import demoScene from "../../assets/demo/travel.svg";
import { buttonStyles } from "../../components/ui/button.styles";
import { Dialog } from "../../components/ui/dialog";
import { popupDrafts } from "../../lib/drafts";
import { BorderTab } from "./border.tab";
import { DecorTab, EffectTab } from "./look.tabs";
import { FrameShell } from "./memory.frame";
import { MineTab } from "./mine.tab";
import { useTextureLibrary, withoutTexture } from "./useTextureLibrary";

const TABS = ["presets", "border", "effects", "decor", "mine"] as const;
type Tab = (typeof TABS)[number];

/** Phần chỉnh dở khi hộp thoại bị đóng mà chưa bấm dùng hay huỷ. `frame` null: chưa đổi gì. */
type FrameDraft = { frame: FrameConfig | null; tab: Tab; templateName: string };

const sameFrame = (a: FrameConfig, b: FrameConfig) => JSON.stringify(a) === JSON.stringify(b);

export type FrameEditorProps = {
    /** Tên để nhớ phần chỉnh dở, mỗi kỷ niệm một tên */
    draftKey: string;
    value: FrameConfig | null;
    /** Ảnh của người dùng để xem trước mọi mẫu; chưa chọn ảnh thì dùng ảnh minh hoạ */
    photoUrl: string | null;
    title?: string | null;
    date?: string;
    /** Chữ trên nút xác nhận, ví dụ "Đổi khung cho 5 kỷ niệm" */
    applyLabel?: string;
    busy?: boolean;
    /** Câu báo lỗi khi lưu */
    error?: string | null;
    onApply: (frame: FrameConfig) => void;
    onClose: () => void;
    /** Hoa văn đã bị xoá thật trên server, kể cả khi sau đó người dùng bấm Huỷ */
    onTextureDeleted?: (id: string) => void;
};

/** Hộp thoại chọn và chỉnh khung. Chỉ báo kết quả qua `onApply`; nơi gọi lo việc lưu. */
export function FrameEditor(props: FrameEditorProps) {
    const { draftKey, value, photoUrl, title, date, applyLabel, busy = false, error, onApply, onClose, onTextureDeleted } = props;
    const { t } = useTranslation();
    const id = useId();
    const panelRef = useRef<HTMLDivElement>(null);
    const current = value ?? DEFAULT_FRAME;
    const [draft] = useState(() => popupDrafts.get(draftKey) as FrameDraft | undefined);
    const [frame, setFrame] = useState<FrameConfig>(draft?.frame ?? current);
    const [tab, setTab] = useState<Tab>(draft?.tab ?? "presets");
    const [templateName, setTemplateName] = useState(draft?.templateName ?? "");
    const [resumed, setResumed] = useState(Boolean(draft?.frame));
    const customized = Object.keys(frame).length > 2; // nhiều hơn { v, preset }

    const textures = useTextureLibrary({
        onUploaded: mediaId => change({ border: { kind: "texture", mediaId } }),
        onDeleted: mediaId => {
            setFrame(shown => withoutTexture(shown, mediaId));
            onTextureDeleted?.(mediaId);
        },
    });

    // Mẫu đang dùng có thể nằm cuối danh sách. Giữ dấu ngoặc nhọn: scrollIntoView trả về Promise ở Chrome mới (L-011)
    useEffect(() => {
        panelRef.current?.querySelector("input:checked")?.scrollIntoView({ block: "center" });
    }, []);

    /** Đóng mà chưa chọn: nút X, Esc, bấm ra ngoài. Nhớ lại để lần sau mở ra làm tiếp. */
    function dismiss() {
        popupDrafts.set(draftKey, { frame: sameFrame(frame, current) ? null : frame, tab, templateName } satisfies FrameDraft);
        onClose();
    }
    /** Nút Huỷ: bỏ hẳn phần đang chỉnh */
    function discard() {
        popupDrafts.delete(draftKey);
        onClose();
    }
    function apply() {
        popupDrafts.delete(draftKey);
        onApply(frame);
    }

    /** `undefined` thì bỏ hẳn trường đó, để khung lại theo mẫu */
    function change(part: Partial<FrameConfig>) {
        setFrame(shown => {
            const next = { ...shown, ...part };
            return Object.fromEntries(Object.entries(next).filter(([, item]) => item !== undefined)) as FrameConfig;
        });
    }

    function moveTab(event: KeyboardEvent) {
        const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
        if (!step) return;
        event.preventDefault();
        const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length]!;
        setTab(next);
        document.getElementById(`${id}-${next}`)?.focus();
    }

    const image = <img src={photoUrl ?? demoScene} alt="" decoding="async" />;

    return (
        <Dialog
            labelledBy={`${id}-title`}
            onDismiss={dismiss}
            busy={busy}
            // Đang tải hoa văn mà lỡ tay đóng thì viền không nhận được hoa văn đó
            keepOnOutsideClick={textures.isUploading || textures.isRemoving}
            className="h-dvh max-h-dvh w-full max-w-5xl sm:h-[min(46rem,92dvh)] sm:rounded-2xl"
        >
            <div className="flex h-full flex-col">
                <header className="flex items-center justify-between gap-4 border-b border-line px-4 py-3 sm:px-6">
                    <h2 id={`${id}-title`} className="text-lg font-semibold">
                        {t("frames.title")}
                    </h2>
                    <button type="button" aria-label={t("common.close")} disabled={busy} onClick={dismiss} className={buttonStyles.icon}>
                        <X aria-hidden="true" className="size-5" />
                    </button>
                </header>

                <div className="flex min-h-0 flex-1 flex-col md:flex-row">
                    <div className="flex shrink-0 items-center gap-4 border-b border-line px-6 py-5 md:w-80 md:flex-col md:justify-center md:border-r md:border-b-0 md:px-12">
                        <div className="w-28 shrink-0 sm:w-36 md:w-full" data-testid="frame-preview">
                            <FrameShell frame={frame} title={title} date={date} detail>
                                {image}
                            </FrameShell>
                        </div>
                        <div className="min-w-0 md:mt-4 md:text-center">
                            <p className="font-semibold" aria-live="polite">
                                {t(`frames.presets.${frame.preset}`)}
                            </p>
                            {customized ? (
                                <button
                                    type="button"
                                    onClick={() => setFrame({ v: 1, preset: frame.preset })}
                                    className="mt-1 text-sm text-fg-muted underline underline-offset-4 hover:text-fg"
                                >
                                    {t("frames.reset")}
                                </button>
                            ) : null}
                            {photoUrl ? null : <p className="mt-1 text-sm text-fg-muted">{t("frames.demoPhoto")}</p>}
                            {resumed && !sameFrame(frame, current) ? (
                                <p role="status" className="mt-2 text-sm text-fg-muted">
                                    {t("frames.resumed")}{" "}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setFrame(current);
                                            setResumed(false);
                                        }}
                                        className="underline underline-offset-4 hover:text-fg"
                                    >
                                        {t("frames.backToCurrent")}
                                    </button>
                                </p>
                            ) : null}
                        </div>
                    </div>

                    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                        <div
                            role="tablist"
                            aria-label={t("frames.title")}
                            onKeyDown={moveTab}
                            className="flex shrink-0 gap-1 overflow-x-auto border-b border-line px-3 sm:px-5"
                        >
                            {TABS.map(item => (
                                <button
                                    key={item}
                                    id={`${id}-${item}`}
                                    type="button"
                                    role="tab"
                                    aria-selected={tab === item}
                                    aria-controls={`${id}-panel`}
                                    tabIndex={tab === item ? 0 : -1}
                                    onClick={() => setTab(item)}
                                    className={`shrink-0 border-b-2 px-3 py-3 text-sm font-semibold transition focus-visible:-outline-offset-2 ${
                                        tab === item ? "border-fg text-fg" : "border-transparent text-fg-muted hover:text-fg"
                                    }`}
                                >
                                    {t(`frames.tabs.${item}`)}
                                </button>
                            ))}
                        </div>
                        <div
                            ref={panelRef}
                            id={`${id}-panel`}
                            role="tabpanel"
                            aria-labelledby={`${id}-${tab}`}
                            className="relative min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6"
                        >
                            {tab === "presets" ? (
                                <PresetTab selected={frame.preset} onSelect={preset => setFrame({ v: 1, preset })} photo={image} />
                            ) : tab === "border" ? (
                                <BorderTab frame={frame} change={change} textures={textures} />
                            ) : tab === "effects" ? (
                                <EffectTab frame={frame} change={change} />
                            ) : tab === "decor" ? (
                                <DecorTab frame={frame} change={change} />
                            ) : (
                                <MineTab frame={frame} onPick={setFrame} photo={image} name={templateName} onNameChange={setTemplateName} />
                            )}
                        </div>
                    </div>
                </div>

                <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-4 py-3 sm:px-6">
                    {error ? (
                        <p role="alert" className="mr-auto text-sm text-heart">
                            {error}
                        </p>
                    ) : null}
                    <button type="button" className={buttonStyles.secondary} disabled={busy} onClick={discard}>
                        {t("common.cancel")}
                    </button>
                    <button type="button" className={buttonStyles.primary} disabled={busy} onClick={apply}>
                        {busy ? t("memories.form.saving") : (applyLabel ?? t("frames.apply"))}
                    </button>
                </footer>
            </div>
        </Dialog>
    );
}

type PresetTabProps = { selected: FramePresetId; onSelect: (preset: FramePresetId) => void; photo: ReactNode };

function PresetTab({ selected, onSelect, photo }: PresetTabProps) {
    const { t } = useTranslation();
    const name = useId();
    return (
        <div className="space-y-8">
            {FRAME_GROUPS.map(group => (
                <section key={group} aria-labelledby={`${name}-${group}`}>
                    <h3 id={`${name}-${group}`} className="mb-4 text-sm font-semibold">
                        {t(`frames.groups.${group}`)}
                    </h3>
                    <div className="grid grid-cols-3 gap-x-4 gap-y-5 sm:grid-cols-4 sm:gap-x-5">
                        {FRAME_PRESET_IDS.filter(preset => FRAME_PRESETS[preset].group === group).map(preset => (
                            <label key={preset} className="group/preset cursor-pointer">
                                <input
                                    type="radio"
                                    name={name}
                                    className="peer sr-only"
                                    checked={preset === selected}
                                    onChange={() => onSelect(preset)}
                                />
                                <span className="block rounded-md outline-offset-6 peer-checked:outline-2 peer-checked:outline-fg peer-focus-visible:outline-2 peer-focus-visible:outline-ring">
                                    <FrameShell frame={{ v: 1, preset }}>{photo}</FrameShell>
                                </span>
                                <span className="mt-3 block text-center text-xs text-fg-muted peer-checked:font-semibold peer-checked:text-fg">
                                    {t(`frames.presets.${preset}`)}
                                </span>
                            </label>
                        ))}
                    </div>
                </section>
            ))}
        </div>
    );
}
