import { LIMITS, mediaUrl, type MemoryCard } from "@memory/shared";
import { lazy, Suspense, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { buttonStyles } from "../../components/ui/button.styles";
import { ApiError } from "../../lib/api";
import { popupDrafts } from "../../lib/drafts";
import { errorText } from "../../lib/error.text";
import { useBulkFrame } from "./memories.api";

/** Chỉ tải trình chỉnh khung khi cần: Tường nằm trong gói chính */
const FrameEditor = lazy(() => import("../frames/frame.editor").then(module => ({ default: module.FrameEditor })));

const BULK_DRAFT = "frame.bulk";

type SelectionBarProps = {
    selected: MemoryCard[];
    onSelectAll: () => void;
    onClear: () => void;
    /** Đã đổi khung xong cho `count` kỷ niệm */
    onDone: (count: number) => void;
};

/** Thanh nổi cuối màn hình khi đang chọn nhiều kỷ niệm trên Tường */
export function SelectionBar({ selected, onSelectAll, onClear, onDone }: SelectionBarProps) {
    const { t } = useTranslation();
    const [framing, setFraming] = useState(false);
    const bulk = useBulkFrame();
    const count = selected.length;
    // Thôi chọn nhiều thì bỏ khung chỉnh dở: lần sau là nhóm kỷ niệm khác
    useEffect(() => () => void popupDrafts.delete(BULK_DRAFT), []);
    const link = "text-sm font-semibold underline underline-offset-4 disabled:opacity-50";
    const gone = bulk.error instanceof ApiError && bulk.error.status === 404;

    return (
        <div className="sticky bottom-4 z-20 mt-10 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-line bg-canvas px-4 py-3">
            <span role="status" className="text-sm">
                {t("wall.selected", { count })}
                {count >= LIMITS.bulkFrameMax ? `. ${t("wall.selectLimit", { max: LIMITS.bulkFrameMax })}` : ""}
            </span>
            <button type="button" className={link} onClick={onSelectAll}>
                {t("wall.selectAll")}
            </button>
            <button type="button" className={link} disabled={count === 0} onClick={onClear}>
                {t("wall.clearSelection")}
            </button>
            <button
                type="button"
                className={`${buttonStyles.primary} ml-auto`}
                disabled={count === 0}
                onClick={() => {
                    bulk.reset();
                    setFraming(true);
                }}
            >
                {t("frames.open")}
            </button>
            {framing && selected[0] ? (
                <Suspense fallback={null}>
                    <FrameEditor
                        draftKey={BULK_DRAFT}
                        value={selected[0].frame}
                        photoUrl={mediaUrl(selected[0].thumbnail.id, "thumb")}
                        title={selected[0].title}
                        date={selected[0].memoryDate}
                        applyLabel={t("frames.bulkApply", { count })}
                        busy={bulk.isPending}
                        error={gone ? t("wall.bulkGone") : bulk.isError ? errorText(bulk.error, t) : null}
                        onApply={frame => bulk.mutate({ ids: selected.map(({ id }) => id), frame }, { onSuccess: () => onDone(count) })}
                        onClose={() => setFraming(false)}
                    />
                </Suspense>
            ) : null}
        </div>
    );
}
