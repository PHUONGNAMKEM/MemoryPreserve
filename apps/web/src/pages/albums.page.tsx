import type { Album } from "@memory/shared";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { buttonStyles } from "../components/ui/button.styles";
import { CreateAlbumDialog } from "../features/albums/album.dialog";
import { useAlbums } from "../features/albums/albums.api";
import { MemoryFrame } from "../features/frames/memory.frame";
import { MemoryGrid, MemoryGridSkeleton } from "../features/memories/memory.grid";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { errorText } from "../lib/error.text";

/** /albums: mọi album của mình, album vừa đổi đứng đầu */
export function AlbumsPage() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const albums = useAlbums();
    const [creating, setCreating] = useState(false);
    useDocumentTitle(t("albums.title"));

    return (
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
            <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-3xl font-semibold tracking-tight">{t("albums.title")}</h1>
                <button type="button" className={buttonStyles.primary} onClick={() => setCreating(true)}>
                    {t("albums.create")}
                </button>
            </div>
            {albums.isPending ? (
                <MemoryGridSkeleton count={4} />
            ) : albums.isLoadingError ? (
                <div role="alert" className="py-16 text-center">
                    <p className="text-fg-muted">{errorText(albums.error, t)}</p>
                    <button type="button" className={`${buttonStyles.secondary} mt-4`} onClick={() => void albums.refetch()}>
                        {t("common.retry")}
                    </button>
                </div>
            ) : albums.data.length === 0 ? (
                <div className="mx-auto max-w-md py-20 text-center">
                    <h2 className="text-xl font-semibold">{t("albums.emptyTitle")}</h2>
                    <p className="mt-3 text-fg-muted">{t("albums.emptyBody")}</p>
                </div>
            ) : (
                <MemoryGrid>
                    {albums.data.map((album, index) => (
                        <li key={album.id}>
                            <AlbumCard album={album} eager={index < 4} />
                        </li>
                    ))}
                </MemoryGrid>
            )}
            {creating ? (
                <CreateAlbumDialog onClose={() => setCreating(false)} onSaved={album => void navigate(`/albums/${album.id}`)} />
            ) : null}
        </div>
    );
}

/** Hai tờ lót phía sau bìa: nhìn ra ngay đây là một xấp ảnh, không phải một kỷ niệm */
const SHEET = "absolute inset-0 rounded-lg border border-fg-muted/40 bg-canvas";

function AlbumCard({ album, eager }: { album: Album; eager: boolean }) {
    const { t } = useTranslation();
    return (
        <article className="group relative isolate">
            <div className="relative -z-10">
                {album.cover ? (
                    <>
                        <span aria-hidden="true" className={`${SHEET} rotate-4`} />
                        <span aria-hidden="true" className={`${SHEET} -rotate-3`} />
                        <MemoryFrame
                            frame={album.cover.frame}
                            photo={album.cover.thumbnail}
                            title={album.cover.title}
                            date={album.cover.memoryDate}
                            alt=""
                            sizes="(min-width: 1024px) 260px, (min-width: 640px) 30vw, 45vw"
                            eager={eager}
                        />
                    </>
                ) : (
                    <div className="relative flex aspect-4/5 items-center justify-center rounded-lg border border-dashed border-line bg-canvas p-4 text-center text-sm text-fg-muted">
                        {t("albums.noItems")}
                    </div>
                )}
            </div>
            <h2 className="mt-4 line-clamp-2 text-sm font-semibold">
                <Link
                    to={`/albums/${album.id}`}
                    className="underline-offset-4 outline-none group-hover:underline after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-ring"
                >
                    {album.title}
                </Link>
            </h2>
            <p className="mt-0.5 text-xs text-fg-muted">{t("albums.count", { count: album.count })}</p>
        </article>
    );
}
