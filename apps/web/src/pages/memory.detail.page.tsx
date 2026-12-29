import { mediaUrl } from "@memory/shared";
import { lazy, Suspense, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { RichContent } from "../components/editor/rich.content";
import { buttonStyles } from "../components/ui/button.styles";
import { AddToAlbumDialog } from "../features/albums/add.to.album.dialog";
import { AddedNotice, type AddedToAlbum } from "../features/albums/added.notice";
import { FrameEditor } from "../features/frames/frame.editor";
import { MemoryFrame } from "../features/frames/memory.frame";
import { FavoriteButton } from "../features/memories/favorite.button";
import { useMemory, useSetFrame, useTrashMemory } from "../features/memories/memories.api";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { formatDate } from "../lib/date";
import { errorText } from "../lib/error.text";
import { NotFoundPage } from "./not.found.page";

/** Bộ vẽ PNG chỉ tải khi cần */
const ExportDialog = lazy(() => import("../features/frames/export.dialog").then(module => ({ default: module.ExportDialog })));

/** /m/:id: xem một kỷ niệm của mình */
export function MemoryDetailPage() {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const { id = "" } = useParams();
    const { data: memory, isPending, isLoadingError, error } = useMemory(id);
    const trash = useTrashMemory();
    const setFrame = useSetFrame(id);
    const [framing, setFraming] = useState(false);
    const [adding, setAdding] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [added, setAdded] = useState<AddedToAlbum | null>(null);
    const album = (useLocation().state as { album?: { id: string; title: string } } | null)?.album;
    useDocumentTitle(memory ? (memory.title ?? t("memories.untitled")) : "");

    if (isPending || isLoadingError) {
        return (
            <p className="mx-auto min-h-dvh max-w-3xl px-4 py-16 text-fg-muted sm:px-6" role={isLoadingError ? "alert" : "status"}>
                {isLoadingError ? errorText(error, t) : t("common.loading")}
            </p>
        );
    }
    if (!memory) return <NotFoundPage />;

    return (
        <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
            <Link
                to={album ? `/albums/${album.id}` : "/wall"}
                className="text-sm text-fg-muted underline-offset-4 hover:text-fg hover:underline"
            >
                {album ? t("albums.backTo", { title: album.title }) : t("memories.backToWall")}
            </Link>
            <div className="mx-auto mt-6 max-w-md">
                <MemoryFrame
                    frame={memory.frame}
                    title={memory.title}
                    date={memory.memoryDate}
                    detail
                    photo={memory.thumbnail}
                    alt={memory.title ?? ""}
                    sizes="(min-width: 480px) 448px, 92vw"
                    eager
                />
            </div>

            <header className="mt-8 text-center">
                <h1 className={`text-3xl font-semibold tracking-tight text-balance ${memory.title ? "" : "text-fg-muted italic"}`}>
                    {memory.title ?? t("memories.untitled")}
                </h1>
                <p className="mt-2 text-sm text-fg-muted">
                    {t(`categories.${memory.category}`)} ·{" "}
                    <time dateTime={memory.memoryDate}>{formatDate(memory.memoryDate, i18n.language === "en" ? "en" : "vi")}</time>
                </p>
                {memory.tags.length > 0 ? (
                    <ul className="mt-3 flex flex-wrap justify-center gap-2">
                        {memory.tags.map(tag => (
                            <li key={tag}>
                                <Link
                                    to={`/wall?q=${encodeURIComponent(tag)}`}
                                    className="inline-block rounded-full bg-surface-strong px-3 py-1 text-sm text-fg-muted transition hover:text-fg"
                                >
                                    {tag}
                                </Link>
                            </li>
                        ))}
                    </ul>
                ) : null}
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                    <FavoriteButton id={memory.id} isFavorite={memory.isFavorite} className="border border-line hover:bg-surface-strong" />
                    <Link to={`/memories/${memory.id}/edit`} className={buttonStyles.secondary}>
                        {t("memories.edit")}
                    </Link>
                    <button type="button" className={buttonStyles.secondary} onClick={() => setFraming(true)}>
                        {t("frames.open")}
                    </button>
                    <button type="button" className={buttonStyles.secondary} onClick={() => setAdding(true)}>
                        {t("albums.add")}
                    </button>
                    <button type="button" className={buttonStyles.secondary} onClick={() => setExporting(true)}>
                        {t("export.open")}
                    </button>
                    {/* Không hỏi lại: còn 30 ngày trong thùng rác và có nút Hoàn tác ngay trên Tường */}
                    <button
                        type="button"
                        className={buttonStyles.secondary}
                        disabled={trash.isPending}
                        onClick={() =>
                            trash.mutate(memory.id, { onSuccess: () => void navigate("/wall", { state: { trashedId: memory.id } }) })
                        }
                    >
                        {t("memories.delete")}
                    </button>
                </div>
                <p role="status" className="mt-3 text-sm text-fg-muted empty:mt-0">
                    {added ? <AddedNotice result={added} /> : null}
                </p>
                {trash.isError ? (
                    <p role="alert" className="mt-3 text-sm text-heart">
                        {errorText(trash.error, t)}
                    </p>
                ) : null}
            </header>
            {exporting ? (
                <Suspense fallback={null}>
                    <ExportDialog memory={memory} onClose={() => setExporting(false)} />
                </Suspense>
            ) : null}
            {adding ? (
                <AddToAlbumDialog
                    memoryIds={[memory.id]}
                    onClose={() => setAdding(false)}
                    onDone={result => {
                        setAdding(false);
                        setAdded(result);
                    }}
                />
            ) : null}
            {framing ? (
                <FrameEditor
                    value={memory.frame}
                    draftKey={`frame.${memory.id}`}
                    photoUrl={mediaUrl(memory.thumbnail.id, "thumb")}
                    title={memory.title}
                    date={memory.memoryDate}
                    busy={setFrame.isPending}
                    error={setFrame.isError ? errorText(setFrame.error, t) : null}
                    onApply={frame => setFrame.mutate(frame, { onSuccess: () => setFraming(false) })}
                    onClose={() => {
                        setFraming(false);
                        setFrame.reset();
                    }}
                />
            ) : null}

            {memory.contentHtml ? (
                <div className="mt-10 border-t border-line pt-8">
                    <RichContent html={memory.contentHtml} />
                </div>
            ) : null}
        </article>
    );
}
