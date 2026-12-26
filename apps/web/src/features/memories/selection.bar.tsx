import { LIMITS, mediaUrl, type MemoryCard } from "@memory/shared";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { buttonStyles } from "../../components/ui/button.styles";
import { ApiError } from "../../lib/api";
import { popupDrafts } from "../../lib/drafts";
import { errorText } from "../../lib/error.text";
import { AddToAlbumDialog } from "../albums/add.to.album.dialog";
import { AddedNotice } from "../albums/added.notice";
import { useAddToAlbum } from "../albums/albums.api";
import { useBulkFrame } from "./memories.api";

/** Chỉ tải trình chỉnh khung khi cần: Tường nằm trong gói chính */
const FrameEditor = lazy(() => import("../frames/frame.editor").then(module => ({ default: module.FrameEditor })));

const BULK_DRAFT = "frame.bulk";

type SelectionBarProps = {
    selected: MemoryCard[];
    /** Đi từ một album sang để chọn kỷ niệm: nút chính thêm thẳng vào album đó */
    addTo?: { id: string; title: string };
    onSelectAll: () => void;
    onClear: () => void;
    /** Xong việc với các kỷ niệm đã chọn; `notice` là câu báo kết quả */
    onDone: (notice: ReactNode) => void;
};

/** Thanh nổi cuối màn hình khi đang chọn nhiều kỷ niệm trên Tường */
export function SelectionBar({ selected, addTo, onSelectAll, onClear, onDone }: SelectionBarProps) {
    const { t } = useTranslation();
    const [popup, setPopup] = useState<"frame" | "album" | null>(null);
    const bulk = useBulkFrame();
    const add = useAddToAlbum();
    const count = selected.length;
    const ids = selected.map(({ id }) => id);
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
            <div className="ml-auto flex min-w-0 flex-wrap justify-end gap-2">
                {addTo ? (
                    <button
                        type="button"
                        className={`${buttonStyles.primary} max-w-full shrink`}
                        disabled={count === 0 || add.isPending}
                        onClick={() =>
                            add.mutate(
                                { albumId: addTo.id, memoryIds: ids },
                                { onSuccess: ({ added }) => onDone(<AddedNotice result={{ ...addTo, added }} />) },
                            )
                        }
                    >
                        <span className="truncate">{t("albums.addTo", { title: addTo.title })}</span>
                    </button>
                ) : (
                    <>
                        <button
                            type="button"
                            className={buttonStyles.secondary}
                            disabled={count === 0}
                            onClick={() => {
                                bulk.reset();
                                setPopup("frame");
                            }}
                        >
                            {t("frames.open")}
                        </button>
                        <button type="button" className={buttonStyles.primary} disabled={count === 0} onClick={() => setPopup("album")}>
                            {t("albums.add")}
                        </button>
                    </>
                )}
            </div>
            {add.isError ? (
                <p role="alert" className="w-full text-sm text-heart">
                    {errorText(add.error, t)}
                </p>
            ) : null}
            {popup === "frame" && selected[0] ? (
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
                        onApply={frame => bulk.mutate({ ids, frame }, { onSuccess: () => onDone(t("wall.frameChanged", { count })) })}
                        onClose={() => setPopup(null)}
                    />
                </Suspense>
            ) : popup === "album" && count > 0 ? (
                <AddToAlbumDialog
                    memoryIds={ids}
                    onClose={() => setPopup(null)}
                    onDone={result => onDone(<AddedNotice result={result} />)}
                />
            ) : null}
        </div>
    );
}
