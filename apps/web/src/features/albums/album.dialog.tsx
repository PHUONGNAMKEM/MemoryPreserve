import { LIMITS, type AlbumDetail } from "@memory/shared";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { buttonStyles } from "../../components/ui/button.styles";
import { Dialog } from "../../components/ui/dialog";
import { inputStyles } from "../../components/ui/input.styles";
import { popupDrafts } from "../../lib/drafts";
import { errorText } from "../../lib/error.text";
import { useCreateAlbum, useUpdateAlbum } from "./albums.api";

type Fields = { title: string; description: string };

/** Tạo album trống */
export function CreateAlbumDialog({ onClose, onSaved }: { onClose: () => void; onSaved: (album: AlbumDetail) => void }) {
    const { t } = useTranslation();
    const create = useCreateAlbum();
    return (
        <AlbumForm
            heading={t("albums.create")}
            submitLabel={t("albums.create")}
            draftKey="album.new"
            saved={{ title: "", description: "" }}
            busy={create.isPending}
            error={create.error}
            onSubmit={(fields, done) =>
                create.mutate(fields, {
                    onSuccess: album => {
                        done();
                        onSaved(album);
                    },
                })
            }
            onClose={onClose}
        />
    );
}

/** Sửa tên và mô tả */
export function EditAlbumDialog({ album, onClose }: { album: AlbumDetail; onClose: () => void }) {
    const { t } = useTranslation();
    const update = useUpdateAlbum(album.id);
    return (
        <AlbumForm
            heading={t("albums.editTitle")}
            submitLabel={t("common.save")}
            draftKey={`album.${album.id}`}
            saved={{ title: album.title, description: album.description ?? "" }}
            busy={update.isPending}
            error={update.error}
            // Chỉ gửi phần đã sửa, để không ghi đè phần vừa đổi ở máy khác
            onSubmit={(_fields, done, changes) =>
                update.mutate(changes, {
                    onSuccess: () => {
                        done();
                        onClose();
                    },
                })
            }
            onClose={onClose}
        />
    );
}

type AlbumFormProps = {
    heading: string;
    submitLabel: string;
    draftKey: string;
    saved: Fields;
    busy: boolean;
    error: unknown;
    /** Gọi `done` khi đã lưu xong để bỏ phần đang gõ dở. `changes` chỉ có những ô khác với `saved`. */
    onSubmit: (fields: Fields, done: () => void, changes: Partial<Fields>) => void;
    onClose: () => void;
};

/** Lỡ tay đóng thì mở lại vẫn còn chữ đang gõ (D-034) */
function AlbumForm({ heading, submitLabel, draftKey, saved, busy, error, onSubmit, onClose }: AlbumFormProps) {
    const { t } = useTranslation();
    const id = useId();
    const [changes, setChanges] = useState(() => (popupDrafts.get(draftKey) as Partial<Fields> | undefined) ?? {});
    const fields = { ...saved, ...changes };
    const forget = () => void popupDrafts.delete(draftKey);

    function edit(patch: Partial<Fields>) {
        const next = { ...changes, ...patch };
        if (next.title === saved.title) delete next.title;
        if (next.description === saved.description) delete next.description;
        setChanges(next);
        if (Object.keys(next).length === 0) forget();
        else popupDrafts.set(draftKey, next);
    }

    return (
        <Dialog labelledBy={id} onDismiss={onClose} busy={busy} className="w-[min(30rem,calc(100vw-2rem))] rounded-2xl">
            <form
                className="p-6"
                onSubmit={event => {
                    event.preventDefault();
                    onSubmit(fields, forget, changes);
                }}
            >
                <h2 id={id} className="text-xl font-semibold">
                    {heading}
                </h2>
                <label className="mt-5 block text-sm font-semibold">
                    {t("albums.name")}
                    <input
                        type="text"
                        required
                        // Chỉ có khoảng trắng thì chưa phải là tên
                        pattern=".*\S.*"
                        maxLength={LIMITS.albumTitleMax}
                        value={fields.title}
                        placeholder={t("albums.namePlaceholder")}
                        onChange={event => edit({ title: event.target.value })}
                        className={`${inputStyles} mt-1.5 font-normal`}
                    />
                </label>
                <label className="mt-4 block text-sm font-semibold">
                    {t("albums.description")}
                    <textarea
                        rows={3}
                        maxLength={LIMITS.albumDescriptionMax}
                        value={fields.description}
                        onChange={event => edit({ description: event.target.value })}
                        className={`${inputStyles} mt-1.5 block font-normal`}
                    />
                </label>
                {error ? (
                    <p role="alert" className="mt-4 text-sm text-heart">
                        {errorText(error, t)}
                    </p>
                ) : null}
                <div className="mt-6 flex flex-wrap justify-end gap-2">
                    <button
                        type="button"
                        className={buttonStyles.secondary}
                        disabled={busy}
                        onClick={() => {
                            forget();
                            onClose();
                        }}
                    >
                        {t("common.cancel")}
                    </button>
                    <button type="submit" className={buttonStyles.primary} disabled={busy}>
                        {busy ? t("common.saving") : submitLabel}
                    </button>
                </div>
            </form>
        </Dialog>
    );
}
