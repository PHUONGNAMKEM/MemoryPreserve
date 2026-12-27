import { LIMITS } from "@memory/shared";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { buttonStyles } from "../../components/ui/button.styles";
import { Dialog } from "../../components/ui/dialog";
import { inputStyles } from "../../components/ui/input.styles";
import { popupDrafts } from "../../lib/drafts";
import { errorText } from "../../lib/error.text";
import type { AddedToAlbum } from "./added.notice";
import { useAddToAlbum, useAlbums, useCreateAlbum } from "./albums.api";

/** Tên album mới đang gõ dở */
const DRAFT = "album.quick";

type AddToAlbumDialogProps = {
    memoryIds: string[];
    onClose: () => void;
    onDone: (result: AddedToAlbum) => void;
};

/** Chọn một album để thêm vào (bấm là thêm luôn), hoặc gõ tên tạo album mới */
export function AddToAlbumDialog({ memoryIds, onClose, onDone }: AddToAlbumDialogProps) {
    const { t } = useTranslation();
    const id = useId();
    const albums = useAlbums();
    const add = useAddToAlbum();
    const create = useCreateAlbum();
    const [title, setTitle] = useState(() => (popupDrafts.get(DRAFT) as string | undefined) ?? "");
    const busy = add.isPending || create.isPending;
    const error = add.error ?? create.error;

    return (
        <Dialog labelledBy={id} onDismiss={onClose} busy={busy} className="w-[min(28rem,calc(100vw-2rem))] rounded-2xl">
            <div className="flex max-h-[85dvh] flex-col p-6">
                <h2 id={id} className="text-xl font-semibold">
                    {t("albums.addTitle", { count: memoryIds.length })}
                </h2>
                {albums.isPending ? (
                    <p role="status" className="mt-5 text-sm text-fg-muted">
                        {t("common.loading")}
                    </p>
                ) : albums.isLoadingError ? (
                    <p role="alert" className="mt-5 text-sm text-heart">
                        {errorText(albums.error, t)}
                    </p>
                ) : albums.data.length > 0 ? (
                    <ul className="-mx-3 mt-4 min-h-0 overflow-y-auto">
                        {albums.data.map(album => (
                            <li key={album.id}>
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => {
                                        create.reset();
                                        add.mutate(
                                            { albumId: album.id, memoryIds },
                                            { onSuccess: ({ added }) => onDone({ id: album.id, title: album.title, added }) },
                                        );
                                    }}
                                    className="flex w-full items-baseline justify-between gap-4 rounded-lg px-3 py-2.5 text-left transition hover:bg-surface-strong disabled:opacity-50"
                                >
                                    <span className="min-w-0 truncate font-semibold">{album.title}</span>
                                    <span className="shrink-0 text-sm text-fg-muted">{t("albums.count", { count: album.count })}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                ) : null}

                <form
                    className="mt-5 border-t border-line pt-5"
                    onSubmit={event => {
                        event.preventDefault();
                        add.reset();
                        create.mutate(
                            { title, memoryIds },
                            {
                                onSuccess: album => {
                                    popupDrafts.delete(DRAFT);
                                    onDone({ id: album.id, title: album.title, added: album.count });
                                },
                            },
                        );
                    }}
                >
                    <label className="block text-sm font-semibold" htmlFor={`${id}-new`}>
                        {t("albums.newAlbum")}
                    </label>
                    <div className="mt-1.5 flex gap-2">
                        <input
                            id={`${id}-new`}
                            type="text"
                            required
                            pattern=".*\S.*"
                            maxLength={LIMITS.albumTitleMax}
                            value={title}
                            placeholder={t("albums.namePlaceholder")}
                            onChange={event => {
                                setTitle(event.target.value);
                                popupDrafts.set(DRAFT, event.target.value);
                            }}
                            className={inputStyles}
                        />
                        <button type="submit" className={buttonStyles.secondary} disabled={busy}>
                            {t("albums.createAndAdd")}
                        </button>
                    </div>
                </form>
                {error ? (
                    <p role="alert" className="mt-4 text-sm text-heart">
                        {errorText(error, t)}
                    </p>
                ) : null}
                <button type="button" className={`${buttonStyles.pill} mt-4 -mr-3 -mb-2 self-end`} disabled={busy} onClick={onClose}>
                    {t("common.close")}
                </button>
            </div>
        </Dialog>
    );
}
