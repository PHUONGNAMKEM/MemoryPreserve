import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";
import { buttonStyles } from "../components/ui/button.styles";
import { ConfirmDialog } from "../components/ui/dialog";
import { EditAlbumDialog } from "../features/albums/album.dialog";
import { AlbumSorter } from "../features/albums/album.sorter";
import { useAlbum, useDeleteAlbum } from "../features/albums/albums.api";
import { MemoryCard } from "../features/memories/memory.card";
import { MemoryGrid, MemoryGridSkeleton } from "../features/memories/memory.grid";
import { usePhotoOrder } from "../features/frames/usePhotoOrder";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { errorText } from "../lib/error.text";
import { NotFoundPage } from "./not.found.page";

/** /albums/:id */
export function AlbumDetailPage() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { id = "" } = useParams();
    const { data: album, isPending, isLoadingError, error } = useAlbum(id);
    const remove = useDeleteAlbum();
    const photoOrder = usePhotoOrder();
    const [arranging, setArranging] = useState(false);
    const [popup, setPopup] = useState<"edit" | "delete" | null>(null);
    useDocumentTitle(album?.title ?? "");

    if (album === null) return <NotFoundPage />;
    if (isLoadingError) {
        return (
            <p role="alert" className="mx-auto max-w-6xl px-4 py-16 text-fg-muted sm:px-6">
                {errorText(error, t)}
            </p>
        );
    }

    return (
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
            <Link to="/albums" className="text-sm text-fg-muted underline-offset-4 hover:text-fg hover:underline">
                {t("albums.back")}
            </Link>
            {isPending ? (
                <div className="mt-8">
                    <MemoryGridSkeleton count={4} />
                </div>
            ) : (
                <>
                    <header className="mt-4 mb-10">
                        <h1 className="text-3xl font-semibold tracking-tight wrap-break-word">{album.title}</h1>
                        {album.description ? (
                            <p className="mt-3 max-w-2xl wrap-break-word whitespace-pre-line text-fg-muted">{album.description}</p>
                        ) : null}
                        <p className="mt-2 text-sm text-fg-muted">{t("albums.count", { count: album.count })}</p>
                        <div className="mt-6 flex flex-wrap gap-2">
                            <Link to="/wall" state={{ addTo: { id: album.id, title: album.title } }} className={buttonStyles.primary}>
                                {t("albums.addFromWall")}
                            </Link>
                            {album.items.length > 0 ? (
                                <button
                                    type="button"
                                    aria-pressed={arranging}
                                    className={buttonStyles.secondary}
                                    onClick={() => setArranging(!arranging)}
                                >
                                    {t(arranging ? "albums.sort.done" : "albums.sort.start")}
                                </button>
                            ) : null}
                            <button type="button" className={buttonStyles.secondary} onClick={() => setPopup("edit")}>
                                {t("albums.edit")}
                            </button>
                            <button
                                type="button"
                                className={buttonStyles.secondary}
                                disabled={remove.isPending}
                                onClick={() => setPopup("delete")}
                            >
                                {t("albums.delete")}
                            </button>
                        </div>
                        {remove.isError ? (
                            <p role="alert" className="mt-3 text-sm text-heart">
                                {errorText(remove.error, t)}
                            </p>
                        ) : null}
                    </header>

                    {album.items.length === 0 ? (
                        <p className="py-16 text-center text-fg-muted">{t("albums.noItemsHint")}</p>
                    ) : arranging ? (
                        <AlbumSorter album={album} />
                    ) : (
                        <MemoryGrid>
                            {album.items.map((memory, index) => (
                                <li key={memory.id}>
                                    <MemoryCard
                                        memory={memory}
                                        photoLoading={photoOrder(index)}
                                        album={{ id: album.id, title: album.title }}
                                    />
                                </li>
                            ))}
                        </MemoryGrid>
                    )}

                    {popup === "edit" ? (
                        <EditAlbumDialog album={album} onClose={() => setPopup(null)} />
                    ) : popup === "delete" ? (
                        <ConfirmDialog
                            message={t("albums.deleteConfirm", { title: album.title })}
                            confirmLabel={t("albums.delete")}
                            onCancel={() => setPopup(null)}
                            onConfirm={() => {
                                setPopup(null);
                                remove.mutate(album.id, { onSuccess: () => void navigate("/albums") });
                            }}
                        />
                    ) : null}
                </>
            )}
        </div>
    );
}
