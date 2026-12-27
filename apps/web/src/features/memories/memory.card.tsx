import type { MemoryCard as MemoryCardData } from "@memory/shared";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { formatDate } from "../../lib/date";
import { MemoryFrame } from "../frames/memory.frame";
import { FavoriteButton } from "./favorite.button";
import type { PhotoLoading } from "../frames/usePhotoOrder";

/** Khớp với lưới trên Tường: 2 cột, 3 cột, 4 cột */
const SIZES = "(min-width: 1024px) 260px, (min-width: 640px) 30vw, 45vw";

type MemoryCardProps = {
    memory: MemoryCardData;
    /** Từ `usePhotoOrder` */
    photoLoading?: PhotoLoading;
    /** Đang xem trong album này: trang chi tiết có đường quay lại album */
    album?: { id: string; title: string };
    /** Đang chọn nhiều: cả thẻ thành một ô chọn thay cho link */
    selection?: { checked: boolean; disabled: boolean; onChange: (checked: boolean) => void };
};

export function MemoryCard({ memory, photoLoading, album, selection }: MemoryCardProps) {
    const { t, i18n } = useTranslation();
    const title = memory.title ?? t("memories.untitled");
    const date = formatDate(memory.memoryDate, i18n.language === "en" ? "en" : "vi");
    return (
        <article className="group relative isolate rounded-xl outline-offset-4 sm:outline-offset-8 has-[input:checked]:outline-2 has-[input:checked]:outline-fg">
            {/* Nằm dưới phần chữ, để quầng sáng của khung không ám lên tên */}
            <div className="mf-slot relative -z-10">
                <MemoryFrame
                    frame={memory.frame}
                    photo={memory.thumbnail}
                    title={memory.title}
                    date={memory.memoryDate}
                    alt=""
                    sizes={SIZES}
                    {...photoLoading}
                />
            </div>
            <div className="mt-3 flex items-start justify-between gap-1">
                <div className="min-w-0">
                    <h2 className={`line-clamp-2 text-sm font-semibold ${memory.title ? "" : "text-fg-muted italic"}`}>
                        {/* Lớp phủ after: bấm chỗ nào trên thẻ cũng mở kỷ niệm mà vẫn chỉ có một link */}
                        {selection ? (
                            <label
                                className={`after:absolute after:inset-0 ${selection.disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
                            >
                                <input
                                    type="checkbox"
                                    aria-label={t("wall.selectItem", { title })}
                                    checked={selection.checked}
                                    disabled={selection.disabled}
                                    onChange={event => selection.onChange(event.target.checked)}
                                    className="absolute top-3 left-3 z-10 size-6 accent-accent"
                                />
                                {title}
                            </label>
                        ) : (
                            <Link
                                to={`/m/${memory.id}`}
                                state={album ? { album } : undefined}
                                className="underline-offset-4 outline-none group-hover:underline after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-ring"
                            >
                                {title}
                            </Link>
                        )}
                    </h2>
                    <p className="mt-0.5 text-xs text-fg-muted">
                        {t(`categories.${memory.category}`)} · <time dateTime={memory.memoryDate}>{date}</time>
                    </p>
                </div>
                {/* Cạnh tên chứ không đè lên ảnh, để không che khung và sticker */}
                {selection ? null : (
                    <FavoriteButton
                        id={memory.id}
                        isFavorite={memory.isFavorite}
                        className="relative z-10 -mt-2 -mr-2 text-fg-muted hover:bg-surface-strong hover:text-fg"
                    />
                )}
            </div>
        </article>
    );
}
