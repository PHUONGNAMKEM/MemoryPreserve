import { LIMITS, MEMORY_CATEGORIES, MEMORY_SORTS, type MemoryCategory, type MemorySort } from "@memory/shared";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { buttonStyles } from "../components/ui/button.styles";
import { inputStyles } from "../components/ui/input.styles";
import { useMemories, useMemoryYears, useRestoreMemory, type MemoryFilters } from "../features/memories/memories.api";
import { MemoryCard } from "../features/memories/memory.card";
import { LoadMore, MemoryGrid, MemoryGridSkeleton } from "../features/memories/memory.grid";
import { OnThisDay } from "../features/memories/on.this.day";
import { SelectionBar } from "../features/memories/selection.bar";
import { usePhotoOrder } from "../features/frames/usePhotoOrder";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { errorText } from "../lib/error.text";

const SEARCH_DELAY_MS = 300;

const isCategory = (value: string | null): value is MemoryCategory => (MEMORY_CATEGORIES as readonly (string | null)[]).includes(value);
const isSort = (value: string | null): value is MemorySort => (MEMORY_SORTS as readonly (string | null)[]).includes(value);

/** Bộ lọc nằm trên địa chỉ trang: bấm Back từ một kỷ niệm thì Tường vẫn như cũ */
function useWallFilters() {
    const [params, setParams] = useSearchParams();
    const category = params.get("category");
    const sort = params.get("sort");
    const year = params.get("year") ?? "";
    const filters: MemoryFilters = {
        q: params.get("q")?.trim().slice(0, 100) || undefined,
        category: isCategory(category) ? category : undefined,
        favorite: params.get("favorite") === "1" || undefined,
        year: /^[1-9]\d{3}$/.test(year) ? Number(year) : undefined,
        sort: isSort(sort) ? sort : undefined,
    };
    function set(name: string, value: string) {
        setParams(
            current => {
                const next = new URLSearchParams(current);
                if (value) next.set(name, value);
                else next.delete(name);
                return next;
            },
            { replace: true, preventScrollReset: true },
        );
    }
    return { filters, set, clear: () => setParams({}, { replace: true }) };
}

export function WallPage() {
    const { t } = useTranslation();
    useDocumentTitle(t("wall.title"));
    const { filters, set, clear } = useWallFilters();
    const memories = useMemories(filters);
    const photoOrder = usePhotoOrder();
    const items = memories.data?.pages.flatMap(page => page.items) ?? [];
    const filtering = Boolean(filters.q || filters.category || filters.favorite || filters.year);
    // Bấm "Thêm từ Tường" ở một album: vào thẳng chế độ chọn
    const location = useLocation();
    const addTo = (location.state as { addTo?: { id: string; title: string } } | null)?.addTo;
    // null = không ở chế độ chọn. Chỉ tính những thẻ đang hiện: thẻ bị bộ lọc ẩn đi thì không đổi lén.
    const [picked, setPicked] = useState<ReadonlySet<string> | null>(addTo ? new Set() : null);
    const [target, setTarget] = useState(addTo);
    const [notice, setNotice] = useState<ReactNode>(null);
    const navigate = useNavigate();
    function stopPicking(result: ReactNode) {
        setPicked(null);
        setNotice(result);
        if (!target) return;
        setTarget(undefined);
        // Quên album đích, để bấm Back về Tường không tự vào lại chế độ chọn
        void navigate(location.search, { replace: true, state: null, preventScrollReset: true });
    }
    const selectButton = useRef<HTMLButtonElement>(null);
    // Xong việc thì thanh chọn (có nút vừa bấm) biến mất: đưa tiêu điểm về nút Chọn nhiều
    useEffect(() => {
        if (notice) selectButton.current?.focus();
    }, [notice]);
    const selected = picked ? items.filter(({ id }) => picked.has(id)) : [];
    const full = selected.length >= LIMITS.bulkFrameMax;
    function toggle(id: string, checked: boolean) {
        const next = new Set(selected.map(memory => memory.id));
        if (checked) next.add(id);
        else next.delete(id);
        setPicked(next);
    }
    const empty = memories.isSuccess && !memories.isPlaceholderData && items.length === 0;

    return (
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-3xl font-semibold tracking-tight">{t("wall.title")}</h1>
                <div className="flex flex-wrap gap-2">
                    {/* Đang tải thì nút ẩn nhưng vẫn giữ chỗ, để có dữ liệu xong trang không bị đẩy xuống */}
                    {memories.isPending || items.length > 0 || picked ? (
                        <button
                            ref={selectButton}
                            type="button"
                            className={`${buttonStyles.secondary} ${memories.isPending ? "invisible" : ""}`}
                            onClick={() => {
                                if (picked) return stopPicking(null);
                                setPicked(new Set());
                                setNotice(null);
                            }}
                        >
                            {t(picked ? "wall.selectDone" : "wall.select")}
                        </button>
                    ) : null}
                    <Link to="/memories/new" className={buttonStyles.primary}>
                        {t("wall.add")}
                    </Link>
                </div>
            </div>

            <TrashedNotice />
            <p role="status" className="mt-4 text-sm text-fg-muted empty:mt-0">
                {notice ?? (picked && target ? t("albums.pickFor", { title: target.title }) : null)}
            </p>

            {empty && !filtering ? (
                <div className="mx-auto max-w-md py-24 text-center">
                    <h2 className="text-xl font-semibold">{t("wall.emptyTitle")}</h2>
                    <p className="mt-3 text-fg-muted">{t("wall.emptyBody")}</p>
                    <Link to="/memories/new" className={`${buttonStyles.secondary} mt-6`}>
                        {t("wall.emptyAction")}
                    </Link>
                </div>
            ) : (
                <>
                    <FilterBar filters={filters} set={set} />
                    {filtering || picked ? null : <OnThisDay />}
                    {memories.isPending ? (
                        <MemoryGridSkeleton />
                    ) : memories.isLoadingError ? (
                        <div role="alert" className="py-16 text-center">
                            <p className="text-fg-muted">{errorText(memories.error, t)}</p>
                            <button type="button" className={`${buttonStyles.secondary} mt-4`} onClick={() => void memories.refetch()}>
                                {t("common.retry")}
                            </button>
                        </div>
                    ) : empty ? (
                        <div className="py-16 text-center">
                            <p className="text-fg-muted">{t("wall.noMatch")}</p>
                            <button type="button" className={`${buttonStyles.secondary} mt-4`} onClick={clear}>
                                {t("wall.clearFilters")}
                            </button>
                        </div>
                    ) : (
                        <div
                            aria-busy={memories.isPlaceholderData}
                            className={memories.isPlaceholderData ? "opacity-60 transition" : "transition"}
                        >
                            <MemoryGrid>
                                {items.map((memory, index) => (
                                    <li key={memory.id}>
                                        <MemoryCard
                                            memory={memory}
                                            photoLoading={photoOrder(index)}
                                            selection={
                                                picked
                                                    ? {
                                                          checked: picked.has(memory.id),
                                                          disabled: full && !picked.has(memory.id),
                                                          onChange: checked => toggle(memory.id, checked),
                                                      }
                                                    : undefined
                                            }
                                        />
                                    </li>
                                ))}
                            </MemoryGrid>
                            <LoadMore
                                hasMore={memories.hasNextPage}
                                error={memories.isFetchNextPageError ? memories.error : null}
                                loading={memories.isFetchingNextPage}
                                onLoadMore={() => void memories.fetchNextPage()}
                            />
                            {picked ? (
                                <SelectionBar
                                    selected={selected}
                                    addTo={target}
                                    onSelectAll={() => setPicked(new Set(items.slice(0, LIMITS.bulkFrameMax).map(({ id }) => id)))}
                                    onClear={() => setPicked(new Set())}
                                    onDone={stopPicking}
                                />
                            ) : null}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

function FilterBar({ filters, set }: { filters: MemoryFilters; set: (name: string, value: string) => void }) {
    const { t } = useTranslation();
    const { data: years } = useMemoryYears();
    const select = `${inputStyles} sm:w-auto`;
    // Năm đang lọc có thể không còn kỷ niệm nào (vừa xoá): vẫn hiện để ô chọn không trống
    const yearOptions = [...new Set([...(years?.years ?? []), ...(filters.year ? [filters.year] : [])])].sort((a, b) => b - a);

    return (
        <div role="search" className="mt-8 mb-8 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <SearchBox current={filters.q ?? ""} onSearch={value => set("q", value)} />
            <select
                aria-label={t("wall.category")}
                value={filters.category ?? ""}
                onChange={event => set("category", event.target.value)}
                className={select}
            >
                <option value="">{t("wall.allCategories")}</option>
                {MEMORY_CATEGORIES.map(category => (
                    <option key={category} value={category}>
                        {t(`categories.${category}`)}
                    </option>
                ))}
            </select>
            <select
                aria-label={t("wall.year")}
                value={filters.year ?? ""}
                onChange={event => set("year", event.target.value)}
                className={select}
            >
                <option value="">{t("wall.allYears")}</option>
                {yearOptions.map(year => (
                    <option key={year} value={year}>
                        {year}
                    </option>
                ))}
            </select>
            <select
                aria-label={t("wall.sort")}
                value={filters.sort ?? "newest"}
                onChange={event => set("sort", event.target.value === "newest" ? "" : event.target.value)}
                className={select}
            >
                {MEMORY_SORTS.map(sort => (
                    <option key={sort} value={sort}>
                        {t(`wall.sorts.${sort}`)}
                    </option>
                ))}
            </select>
            <button
                type="button"
                aria-pressed={filters.favorite ?? false}
                onClick={() => set("favorite", filters.favorite ? "" : "1")}
                className={`rounded-lg border px-3 py-2 text-sm transition ${filters.favorite ? "border-fg bg-surface-strong text-fg" : "border-line text-fg-muted hover:text-fg"}`}
            >
                {t("wall.favorites")}
            </button>
        </div>
    );
}

/** Chờ người dùng ngừng gõ rồi mới tìm */
function SearchBox({ current, onSearch }: { current: string; onSearch: (value: string) => void }) {
    const { t } = useTranslation();
    const [text, setText] = useState(current);
    const [sent, setSent] = useState(current);
    const [seen, setSeen] = useState(current);

    // Địa chỉ trang đổi vì lý do khác (Xoá bộ lọc, bấm tag): chép lại vào ô. Do chính ô này gửi đi thì giữ nguyên chữ đang gõ.
    if (current !== seen) {
        setSeen(current);
        if (current !== sent) {
            setSent(current);
            setText(current);
        }
    }

    useEffect(() => {
        const next = text.trim();
        if (next === sent) return;
        const timer = setTimeout(() => {
            setSent(next);
            onSearch(next);
        }, SEARCH_DELAY_MS);
        return () => clearTimeout(timer);
    }, [text, sent, onSearch]);

    return (
        <input
            type="search"
            value={text}
            maxLength={100}
            onChange={event => setText(event.target.value)}
            placeholder={t("wall.searchPlaceholder")}
            aria-label={t("wall.search")}
            className={`${inputStyles} col-span-2 sm:w-64`}
        />
    );
}

/** Vừa xoá một kỷ niệm ở trang chi tiết: báo và cho hoàn tác ngay */
function TrashedNotice() {
    const { t } = useTranslation();
    const location = useLocation();
    const navigate = useNavigate();
    const restore = useRestoreMemory();
    const trashedId = (location.state as { trashedId?: string } | null)?.trashedId;
    if (!trashedId) return null;

    const dismiss = () => void navigate(location.pathname + location.search, { replace: true, state: null, preventScrollReset: true });
    return (
        <div
            role="status"
            className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-line bg-surface px-4 py-3 text-sm"
        >
            <span>{restore.isError ? errorText(restore.error, t) : t("trash.moved")}</span>
            <button
                type="button"
                disabled={restore.isPending}
                onClick={() => restore.mutate(trashedId, { onSuccess: dismiss })}
                className="font-semibold underline underline-offset-4"
            >
                {t("trash.undo")}
            </button>
        </div>
    );
}
