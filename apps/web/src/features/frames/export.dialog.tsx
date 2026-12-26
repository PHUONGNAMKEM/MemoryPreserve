import { mediaUrl, resolveFrame, type MemoryDetail } from "@memory/shared";
import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { buttonStyles } from "../../components/ui/button.styles";
import { Dialog } from "../../components/ui/dialog";
import { downloadBlob, fileSlug } from "../../lib/download";
import { popupDrafts } from "../../lib/drafts";
import { Choices } from "./editor.controls";
import { EXPORT_BACKGROUNDS, type ExportBackground } from "./export.background";
import { ExportStage } from "./export.stage";
import { renderPng } from "./render.png";

/** Lựa chọn lần trước, dùng lại cho kỷ niệm sau */
const DRAFT = "export";
type Options = { background: ExportBackground; showTitle: boolean };

type ExportDialogProps = {
    memory: Pick<MemoryDetail, "title" | "memoryDate" | "frame" | "thumbnail">;
    onClose: () => void;
};

/** Tải kỷ niệm về thành ảnh PNG có khung. Tờ ảnh đang xem trước cũng chính là tờ được chụp. */
export function ExportDialog({ memory, onClose }: ExportDialogProps) {
    const { t } = useTranslation();
    const id = useId();
    const stage = useRef<HTMLDivElement>(null);
    const [options, setOptions] = useState<Options>(
        () =>
            (popupDrafts.get(DRAFT) as Options | undefined) ?? {
                background: "night",
                // Khung đã có tên (ảnh lấy liền) thì khỏi ghi hai lần
                showTitle: resolveFrame(memory.frame).caption.source !== "title",
            },
    );
    const [state, setState] = useState<"idle" | "working" | "done" | "failed">("idle");
    const working = state === "working";

    function change(patch: Partial<Options>) {
        const next = { ...options, ...patch };
        popupDrafts.set(DRAFT, next);
        setOptions(next);
        setState("idle");
    }

    async function download() {
        if (!stage.current) return;
        setState("working");
        try {
            const blob = await renderPng(stage.current);
            downloadBlob(blob, `${fileSlug(memory.title ?? "", `memory-${memory.memoryDate}`)}.png`);
            setState("done");
        } catch (error) {
            console.warn("PNG export failed", error);
            setState("failed");
        }
    }

    return (
        <Dialog
            labelledBy={id}
            onDismiss={onClose}
            busy={working}
            className="max-h-[calc(100dvh-1rem)] w-[min(44rem,calc(100vw-1.5rem))] rounded-2xl"
        >
            <div className="flex max-h-[calc(100dvh-1rem)] flex-col gap-6 overflow-y-auto p-5 sm:flex-row sm:p-6">
                {/* Nền ca-rô chỉ thấy khi chọn trong suốt */}
                <div className="mx-auto h-[337.5px] w-[270px] shrink-0 overflow-hidden rounded-lg bg-[repeating-conic-gradient(var(--mem-surface-strong)_0_25%,transparent_0_50%)] bg-size-[20px_20px] sm:mx-0 sm:h-[450px] sm:w-[360px]">
                    <div className="origin-top-left scale-75 sm:scale-100">
                        <ExportStage
                            ref={stage}
                            frame={memory.frame}
                            photoUrl={mediaUrl(memory.thumbnail.id, "lg")}
                            title={memory.title}
                            date={memory.memoryDate}
                            background={options.background}
                            showTitle={options.showTitle}
                        />
                    </div>
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                    <h2 id={id} className="text-xl font-semibold">
                        {t("export.title")}
                    </h2>
                    <p className="mt-2 mb-6 text-sm text-fg-muted">{t("export.lead")}</p>
                    <Choices
                        legend={t("export.background")}
                        options={EXPORT_BACKGROUNDS.map(value => ({ value, label: t(`export.backgrounds.${value}`) }))}
                        value={options.background}
                        onChange={background => change({ background })}
                    />
                    {memory.title ? (
                        <label className="mt-6 flex items-center gap-2.5 text-sm">
                            <input
                                type="checkbox"
                                checked={options.showTitle}
                                onChange={event => change({ showTitle: event.target.checked })}
                                className="size-4 accent-accent"
                            />
                            {t("export.showTitle")}
                        </label>
                    ) : null}
                    <div className="mt-6 sm:mt-auto">
                        <p role={state === "failed" ? "alert" : "status"} className="mb-4 text-sm text-fg-muted empty:hidden">
                            {state === "failed" ? t("export.failed") : state === "done" ? t("export.done") : null}
                        </p>
                        <div className="flex flex-wrap justify-end gap-2">
                            <button type="button" className={buttonStyles.secondary} disabled={working} onClick={onClose}>
                                {t("common.close")}
                            </button>
                            <button type="button" className={buttonStyles.primary} disabled={working} onClick={() => void download()}>
                                {t(working ? "export.working" : "export.download")}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </Dialog>
    );
}
