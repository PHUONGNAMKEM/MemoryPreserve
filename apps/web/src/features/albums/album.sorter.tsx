import type { AlbumDetail, MemoryCard } from "@memory/shared";
import {
    closestCenter,
    DndContext,
    KeyboardSensor,
    MouseSensor,
    TouchSensor,
    useSensor,
    useSensors,
    type Announcements,
    type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useTranslation } from "react-i18next";
import { errorText } from "../../lib/error.text";
import { MemoryFrame } from "../frames/memory.frame";
import { MemoryGrid } from "../memories/memory.grid";
import { useRemoveFromAlbum, useReorderAlbum, useUpdateAlbum } from "./albums.api";

/** Chế độ sắp xếp của album: kéo ảnh để đổi chỗ, chọn ảnh bìa, bỏ bớt. Mọi thay đổi được lưu ngay. */
export function AlbumSorter({ album }: { album: AlbumDetail }) {
    const { t } = useTranslation();
    const { reorder, error: orderError } = useReorderAlbum(album.id);
    const setCover = useUpdateAlbum(album.id);
    const remove = useRemoveFromAlbum(album.id);
    const ids = album.items.map(({ id }) => id);
    const error = orderError ?? setCover.error ?? remove.error;

    const sensors = useSensors(
        useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
        // Giữ một nhịp mới kéo, để vuốt trên ảnh vẫn cuộn trang được
        useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
    );

    const titleOf = (id: UniqueIdentifier) => album.items.find(memory => memory.id === id)?.title ?? t("memories.untitled");
    const place = (id: UniqueIdentifier) => ({ title: titleOf(id), total: ids.length });
    const position = (id: UniqueIdentifier) => ids.indexOf(String(id)) + 1;
    const announcements: Announcements = {
        onDragStart: ({ active }) => t("albums.sort.picked", { ...place(active.id), position: position(active.id) }),
        onDragOver: ({ active, over }) => (over ? t("albums.sort.moved", { ...place(active.id), position: position(over.id) }) : undefined),
        onDragEnd: ({ active, over }) => t("albums.sort.dropped", { ...place(active.id), position: position((over ?? active).id) }),
        onDragCancel: ({ active }) => t("albums.sort.cancelled", { title: titleOf(active.id) }),
    };

    return (
        <>
            <p className="mb-6 text-sm text-fg-muted">{t("albums.sort.hint")}</p>
            {error ? (
                <p role="alert" className="mb-6 text-sm text-heart">
                    {errorText(error, t)}
                </p>
            ) : null}
            <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                accessibility={{ announcements, screenReaderInstructions: { draggable: t("albums.sort.instructions") } }}
                onDragEnd={({ active, over }) => {
                    if (!over || active.id === over.id) return;
                    reorder(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
                }}
            >
                <SortableContext items={ids} strategy={rectSortingStrategy}>
                    <MemoryGrid>
                        {album.items.map(memory => (
                            <SortableItem
                                key={memory.id}
                                memory={memory}
                                isCover={memory.id === album.cover?.id}
                                busy={setCover.isPending || remove.isPending}
                                onCover={() => setCover.mutate({ coverMemoryId: memory.id })}
                                onRemove={() => remove.mutate([memory.id])}
                            />
                        ))}
                    </MemoryGrid>
                </SortableContext>
            </DndContext>
        </>
    );
}

type SortableItemProps = {
    memory: MemoryCard;
    isCover: boolean;
    busy: boolean;
    onCover: () => void;
    onRemove: () => void;
};

function SortableItem({ memory, isCover, busy, onCover, onRemove }: SortableItemProps) {
    const { t } = useTranslation();
    const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: memory.id });
    const title = memory.title ?? t("memories.untitled");
    const link = "text-sm underline underline-offset-4 disabled:opacity-50";

    return (
        <li
            ref={setNodeRef}
            style={{ transform: CSS.Translate.toString(transform), transition }}
            className={isDragging ? "relative z-10 opacity-80" : undefined}
        >
            <div
                ref={setActivatorNodeRef}
                {...attributes}
                {...listeners}
                aria-roledescription={t("albums.sort.role")}
                aria-label={title}
                className="cursor-grab touch-manipulation rounded-xl select-none [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:outline-offset-4 active:cursor-grabbing [&_img]:pointer-events-none"
            >
                <MemoryFrame
                    frame={memory.frame}
                    photo={memory.thumbnail}
                    title={memory.title}
                    date={memory.memoryDate}
                    alt=""
                    sizes="(min-width: 1024px) 260px, (min-width: 640px) 30vw, 45vw"
                />
            </div>
            <p className={`mt-3 line-clamp-1 text-sm font-semibold ${memory.title ? "" : "text-fg-muted italic"}`}>{title}</p>
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
                {isCover ? (
                    <span className="text-sm text-fg-muted">{t("albums.isCover")}</span>
                ) : (
                    <button type="button" className={link} disabled={busy} aria-label={t("albums.setCoverOf", { title })} onClick={onCover}>
                        {t("albums.setCover")}
                    </button>
                )}
                <button
                    type="button"
                    className={`${link} text-fg-muted hover:text-fg`}
                    disabled={busy}
                    aria-label={t("albums.removeOf", { title })}
                    onClick={onRemove}
                >
                    {t("albums.remove")}
                </button>
            </div>
        </li>
    );
}
