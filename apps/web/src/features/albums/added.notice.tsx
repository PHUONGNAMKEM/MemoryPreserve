import { useTranslation } from "react-i18next";
import { Link } from "react-router";

export type AddedToAlbum = {
    /** Album vừa thêm vào */
    id: string;
    title: string;
    /** Không tính những kỷ niệm đã có sẵn trong album */
    added: number;
};

/** Câu báo sau khi thêm, kèm đường tới album */
export function AddedNotice({ result: { id, title, added } }: { result: AddedToAlbum }) {
    const { t } = useTranslation();
    return (
        <>
            {added > 0 ? t("albums.added", { count: added, title }) : t("albums.alreadyIn", { title })}{" "}
            <Link to={`/albums/${id}`} className="font-semibold text-fg underline underline-offset-4">
                {t("albums.open")}
            </Link>
        </>
    );
}
