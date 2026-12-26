import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { buttonStyles } from "../../components/ui/button.styles";
import { localToday } from "../../lib/date";
import { downloadBlob } from "../../lib/download";
import { errorText } from "../../lib/error.text";
import type { ArchiveProgress } from "./data.archive";

type State =
    | { step: "idle" }
    | { step: "working"; progress: ArchiveProgress | null }
    | { step: "done"; missing: string[] }
    | { step: "failed"; error: unknown };

/** Nút "Tải dữ liệu của tôi" trong Cài đặt, có tiến độ và huỷ được */
export function DataExportPanel() {
    const { t, i18n } = useTranslation();
    const [state, setState] = useState<State>({ step: "idle" });
    const controller = useRef<AbortController | null>(null);
    useEffect(() => () => controller.current?.abort(), []);

    async function start() {
        const current = new AbortController();
        controller.current = current;
        setState({ step: "working", progress: null });
        try {
            // Bộ đóng gói chỉ tải khi cần
            const { buildArchive } = await import("./data.archive");
            const { blob, missing } = await buildArchive({
                t,
                locale: i18n.language === "en" ? "en" : "vi",
                signal: current.signal,
                onProgress: progress => {
                    if (!current.signal.aborted) setState({ step: "working", progress });
                },
            });
            downloadBlob(blob, `memory-${localToday()}.zip`);
            setState({ step: "done", missing });
        } catch (error) {
            if (current.signal.aborted) return;
            setState({ step: "failed", error });
            current.abort(); // dừng các ảnh còn đang tải
        }
    }

    if (state.step === "working") {
        const { progress } = state;
        return (
            <div className="mt-4">
                <progress
                    aria-label={t("dataExport.working")}
                    value={progress?.done}
                    max={progress ? Math.max(1, progress.total) : undefined}
                    className="h-2 w-full overflow-hidden rounded-full accent-accent"
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-fg-muted">
                        {progress ? t("dataExport.progress", { done: progress.done, total: progress.total }) : t("dataExport.preparing")}
                    </p>
                    <button
                        type="button"
                        className={buttonStyles.secondary}
                        onClick={() => {
                            controller.current?.abort();
                            setState({ step: "idle" });
                        }}
                    >
                        {t("common.cancel")}
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="mt-4">
            <button type="button" className={buttonStyles.secondary} onClick={() => void start()}>
                {t(state.step === "failed" ? "common.retry" : "dataExport.start")}
            </button>
            {state.step === "failed" ? (
                <p role="alert" className="mt-3 text-sm text-heart">
                    {errorText(state.error, t)}
                </p>
            ) : state.step === "done" ? (
                <div role="status" className="mt-3 text-sm text-fg-muted">
                    <p>{t("dataExport.done")}</p>
                    {state.missing.length > 0 ? (
                        <>
                            <p className="mt-2 text-fg">{t("dataExport.missing", { count: state.missing.length })}</p>
                            <ul className="mt-1 max-h-40 list-disc overflow-y-auto pl-5">
                                {state.missing.map(name => (
                                    <li key={name} className="break-all">
                                        {name}
                                    </li>
                                ))}
                            </ul>
                        </>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}
