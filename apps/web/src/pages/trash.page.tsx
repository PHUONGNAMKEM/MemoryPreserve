import { LIMITS, type MemoryCard } from "@memory/shared";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { buttonStyles } from "../components/ui/button.styles";
import { MemoryFrame } from "../features/frames/memory.frame";
import { useDestroyMemory, useMemories, useRestoreMemory } from "../features/memories/memories.api";
import { LoadMore, MemoryGrid, MemoryGridSkeleton } from "../features/memories/memory.grid";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { daysLeft } from "../lib/date";
import { errorText } from "../lib/error.text";

const FILTERS = { trash: true } as const;

/** /trash: kỷ niệm đã xoá, giữ 30 ngày */
export function TrashPage() {
    const { t } = useTranslation();
    useDocumentTitle(t("trash.title"));
    const memories = useMemories(FILTERS);
    const items = memories.data?.pages.flatMap(page => page.items) ?? [];

    return (
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
            <h1 className="text-3xl font-semibold tracking-tight">{t("trash.title")}</h1>
            <p className="mt-3 mb-8 max-w-xl text-fg-muted">{t("trash.lead", { days: LIMITS.trashRetentionDays })}</p>
            {memories.isPending ? (
                <MemoryGridSkeleton count={4} />
            ) : memories.isLoadingError ? (
                <p role="alert" className="py-16 text-center text-fg-muted">
                    {errorText(memories.error, t)}
                </p>
            ) : items.length === 0 ? (
                <p className="py-16 text-center text-fg-muted">{t("trash.empty")}</p>
            ) : (
                <>
                    <MemoryGrid>
                        {items.map(memory => (
                            <li key={memory.id}>
                                <TrashItem memory={memory} />
                            </li>
                        ))}
                    </MemoryGrid>
                    <LoadMore
                        hasMore={memories.hasNextPage}
                        error={memories.isFetchNextPageError ? memories.error : null}
                        loading={memories.isFetchingNextPage}
                        onLoadMore={() => void memories.fetchNextPage()}
                    />
                </>
            )}
        </div>
    );
}

function TrashItem({ memory }: { memory: MemoryCard }) {
    const { t } = useTranslation();
    const restore = useRestoreMemory();
    const destroy = useDestroyMemory();
    const [confirming, setConfirming] = useState(false);
    const [now] = useState(() => Date.now());
    const title = memory.title ?? t("memories.untitled");
    const busy = restore.isPending || destroy.isPending;
    const left = memory.deletedAt ? daysLeft(memory.deletedAt, LIMITS.trashRetentionDays, now) : 0;

    return (
        <article aria-label={title}>
            <div className="opacity-70">
                <MemoryFrame
                    frame={memory.frame}
                    title={memory.title}
                    date={memory.memoryDate}
                    photo={memory.thumbnail}
                    alt=""
                    sizes="(min-width: 1024px) 260px, (min-width: 640px) 30vw, 45vw"
                />
            </div>
            <h2 className="mt-3 line-clamp-2 text-sm font-semibold">{title}</h2>
            <p className="mt-0.5 text-xs text-fg-muted">{t("trash.daysLeft", { count: left })}</p>
            {confirming ? (
                <div className="mt-3">
                    <p className="text-sm">{t("trash.confirm")}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => destroy.mutate(memory.id)}
                            className="rounded-full border border-heart px-4 py-1.5 text-sm font-semibold text-heart transition hover:bg-heart/10 disabled:opacity-50"
                        >
                            {t("trash.confirmYes")}
                        </button>
                        <button type="button" disabled={busy} onClick={() => setConfirming(false)} className={buttonStyles.pill}>
                            {t("common.cancel")}
                        </button>
                    </div>
                </div>
            ) : (
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => restore.mutate(memory.id)}
                        className="font-semibold underline underline-offset-4 disabled:opacity-50"
                    >
                        {t("trash.restore")}
                    </button>
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirming(true)}
                        className="text-fg-muted underline underline-offset-4 hover:text-fg disabled:opacity-50"
                    >
                        {t("trash.destroy")}
                    </button>
                </div>
            )}
            {restore.isError || destroy.isError ? (
                <p role="alert" className="mt-2 text-sm text-heart">
                    {errorText(restore.error ?? destroy.error, t)}
                </p>
            ) : null}
        </article>
    );
}
