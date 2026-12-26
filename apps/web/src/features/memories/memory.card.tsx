import type { MemoryCard as MemoryCardData } from "@memory/shared";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { formatDate } from "../../lib/date";
import { FavoriteButton } from "./favorite.button";
import { FramedPhoto } from "./framed.photo";

/** Khớp với lưới trên Tường: 2 cột, 3 cột, 4 cột */
const SIZES = "(min-width: 1024px) 260px, (min-width: 640px) 30vw, 45vw";

export function MemoryCard({ memory, eager }: { memory: MemoryCardData; eager?: boolean }) {
    const { t, i18n } = useTranslation();
    const title = memory.title ?? t("memories.untitled");
    const date = formatDate(memory.memoryDate, i18n.language === "en" ? "en" : "vi");
    return (
        <article className="relative">
            <Link to={`/m/${memory.id}`} className="group block rounded-xl">
                <FramedPhoto photo={memory.thumbnail} alt="" sizes={SIZES} eager={eager} />
                <h3
                    className={`mt-3 line-clamp-2 text-sm font-semibold underline-offset-4 group-hover:underline ${memory.title ? "" : "text-fg-muted italic"}`}
                >
                    {title}
                </h3>
                <p className="mt-0.5 text-xs text-fg-muted">
                    {t(`categories.${memory.category}`)} · <time dateTime={memory.memoryDate}>{date}</time>
                </p>
            </Link>
            {/* Nằm ngoài <Link>: nút lồng trong link là HTML sai và bàn phím không dùng được */}
            <FavoriteButton
                id={memory.id}
                isFavorite={memory.isFavorite}
                className="absolute top-3 right-3 bg-canvas/70 text-fg backdrop-blur-sm hover:bg-canvas"
            />
        </article>
    );
}
