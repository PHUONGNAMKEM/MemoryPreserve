import {
    DEFAULT_CATEGORY,
    frameTextureId,
    isCalendarDate,
    LIMITS,
    MEMORY_CATEGORIES,
    type FrameConfig,
    type MediaInfo,
    type MemoryCategory,
    type MemoryDetail,
} from "@memory/shared";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router";
import { RichEditor } from "../components/editor/rich.editor";
import { buttonStyles } from "../components/ui/button.styles";
import { inputStyles } from "../components/ui/input.styles";
import { useMe } from "../features/auth/auth.api";
import { FrameEditor } from "../features/frames/frame.editor";
import { withoutTexture } from "../features/frames/useTextureLibrary";
import { useMemory, useSaveMemory } from "../features/memories/memories.api";
import { TagInput } from "../features/memories/tag.input";
import { ThumbnailPicker } from "../features/memories/thumbnail.picker";
import { useDraft } from "../features/memories/useDraft";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { ApiError } from "../lib/api";
import { localToday } from "../lib/date";
import { errorText } from "../lib/error.text";
import { NotFoundPage } from "./not.found.page";

type FormValues = {
    thumbnail: MediaInfo | null;
    title: string;
    category: MemoryCategory;
    memoryDate: string;
    tags: string[];
    contentHtml: string;
    frame: FrameConfig | null;
    /** Bản trên server mà người dùng đang sửa. Nằm trong nháp, nên nháp cũ không lặng lẽ đè lên bản mới. */
    baseUpdatedAt: string | null;
};
type Problem = "photo" | "date" | "content";

/** /memories/new */
export function NewMemoryPage() {
    const { t } = useTranslation();
    useDocumentTitle(t("memories.form.newTitle"));
    return <MemoryForm />;
}

/** /memories/:id/edit */
export function EditMemoryPage() {
    const { t } = useTranslation();
    useDocumentTitle(t("memories.form.editTitle"));
    const { id = "" } = useParams();
    const { data: memory, isFetchedAfterMount, isLoadingError, error, refetch } = useMemory(id, { refetchOnMount: "always" });
    const [version, setVersion] = useState(0);
    // Chờ bản mới nhất từ server, không dựng form từ bản cũ trong bộ nhớ đệm
    if (!isFetchedAfterMount || isLoadingError) {
        return (
            <p className="mx-auto max-w-5xl px-4 py-16 text-fg-muted sm:px-6" role={isLoadingError ? "alert" : "status"}>
                {isLoadingError ? errorText(error, t) : t("common.loading")}
            </p>
        );
    }
    if (!memory) return <NotFoundPage />;
    const reload = () => void refetch().then(() => setVersion(current => current + 1));
    return <MemoryForm key={`${memory.id}.${version}`} memory={memory} onReload={reload} />;
}

type MemoryFormProps = {
    memory?: MemoryDetail;
    /** Bỏ bản đang sửa, mở lại từ bản mới nhất trên server */
    onReload?: () => void;
};

function MemoryForm({ memory, onReload }: MemoryFormProps) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { data: me } = useMe();
    const save = useSaveMemory(memory?.id);
    const [initial] = useState<FormValues>(() => ({
        thumbnail: memory?.thumbnail ?? null,
        title: memory?.title ?? "",
        category: memory?.category ?? DEFAULT_CATEGORY,
        memoryDate: memory?.memoryDate ?? localToday(),
        tags: memory?.tags ?? [],
        contentHtml: memory?.contentHtml ?? "",
        frame: memory ? memory.frame : (me?.defaultFrame ?? null),
        baseUpdatedAt: memory?.updatedAt ?? null,
    }));
    const { value, change, restored, flush, clear, discard } = useDraft<FormValues>(`${me?.id ?? ""}.${memory?.id ?? "new"}`, initial);
    const [framing, setFraming] = useState(false);
    const [cropping, setCropping] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [problem, setProblem] = useState<Problem | null>(null);
    const mounted = useRef(true);
    useEffect(() => {
        mounted.current = true;
        return () => void (mounted.current = false);
    }, []);
    // Đổi số này để dựng lại trình soạn thảo với nội dung ban đầu sau khi bỏ nháp
    const [editorVersion, setEditorVersion] = useState(0);

    /** `overwrite`: người dùng đã biết có bản mới hơn và vẫn chọn lưu bản này */
    async function store({ overwrite = false } = {}) {
        const { thumbnail, baseUpdatedAt, ...rest } = value;
        const found: Problem | null = !thumbnail
            ? "photo"
            : !isCalendarDate(value.memoryDate) || value.memoryDate > localToday()
              ? "date"
              : value.contentHtml.length > LIMITS.contentMax
                ? "content"
                : null;
        setProblem(found);
        if (found || !thumbnail) {
            if (found === "photo") window.scrollTo({ top: 0, behavior: "smooth" });
            return;
        }
        flush(); // phiên hết hạn thì trang chuyển đi ngay, nháp phải kịp nằm trên máy
        const base = memory && baseUpdatedAt && !overwrite ? { baseUpdatedAt } : {};
        try {
            const saved = await save.mutateAsync({ ...rest, ...base, title: rest.title.trim() || null, thumbnailId: thumbnail.id });
            // Dọn nháp kể cả khi người dùng đã rời trang trong lúc lưu, nhưng khi đó không kéo họ quay lại
            clear();
            if (mounted.current) void navigate(`/m/${saved.id}`, { replace: true });
        } catch (error) {
            // Lỗi hiện qua save.error. Hoa văn trong nháp cũ đã bị xoá ở nơi khác: đưa viền về theo mẫu để lần lưu sau qua được
            const texture = frameTextureId(value.frame);
            if (texture && error instanceof ApiError && error.code === "BAD_TEXTURE")
                change({ frame: withoutTexture(value.frame, texture) });
        }
    }

    function submit(event: FormEvent) {
        event.preventDefault();
        void store();
    }

    const conflict = save.error instanceof ApiError && save.error.code === "CONFLICT";
    const textureGone = save.error instanceof ApiError && save.error.code === "BAD_TEXTURE";

    return (
        <form onSubmit={submit} noValidate className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
            <h1 className="text-3xl font-semibold tracking-tight">{t(memory ? "memories.form.editTitle" : "memories.form.newTitle")}</h1>

            {restored ? (
                <div
                    role="status"
                    className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-line bg-surface px-4 py-3 text-sm"
                >
                    <span>{t("memories.form.draftRestored")}</span>
                    <button
                        type="button"
                        className="font-semibold underline underline-offset-4"
                        onClick={() => {
                            discard();
                            setEditorVersion(version => version + 1);
                        }}
                    >
                        {t("memories.form.discardDraft")}
                    </button>
                </div>
            ) : null}

            <div className="mt-8 grid gap-10 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
                <div className="mx-auto w-full max-w-80 md:mx-0">
                    <ThumbnailPicker
                        value={value.thumbnail}
                        frame={value.frame}
                        title={value.title}
                        date={value.memoryDate}
                        onChange={thumbnail => {
                            change({ thumbnail });
                            setProblem(null);
                        }}
                        onBusyChange={setCropping}
                        formError={problem === "photo" && !cropping ? t("memories.form.photoRequired") : undefined}
                    />
                    <button type="button" className={`${buttonStyles.secondary} mt-2 w-full`} onClick={() => setFraming(true)}>
                        {t("frames.open")}
                    </button>
                </div>

                <div className="space-y-5">
                    <div>
                        <label htmlFor="memory-title" className="block text-sm text-fg-muted">
                            {t("memories.form.title")}
                        </label>
                        <input
                            id="memory-title"
                            value={value.title}
                            maxLength={LIMITS.titleMax}
                            placeholder={t("memories.form.titlePlaceholder")}
                            onChange={event => change({ title: event.target.value })}
                            className={`${inputStyles} mt-1`}
                        />
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2">
                        <div>
                            <label htmlFor="memory-category" className="block text-sm text-fg-muted">
                                {t("memories.form.category")}
                            </label>
                            <select
                                id="memory-category"
                                value={value.category}
                                onChange={event => change({ category: event.target.value as MemoryCategory })}
                                className={`${inputStyles} mt-1`}
                            >
                                {MEMORY_CATEGORIES.map(category => (
                                    <option key={category} value={category}>
                                        {t(`categories.${category}`)}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="memory-date" className="block text-sm text-fg-muted">
                                {t("memories.form.date")}
                            </label>
                            <input
                                id="memory-date"
                                type="date"
                                required
                                min="1000-01-01"
                                max={localToday()}
                                value={value.memoryDate}
                                aria-invalid={problem === "date" || undefined}
                                aria-describedby={problem === "date" ? "memory-date-error" : undefined}
                                onChange={event => {
                                    change({ memoryDate: event.target.value });
                                    if (problem === "date") setProblem(null);
                                }}
                                className={`${inputStyles} mt-1`}
                            />
                            {problem === "date" ? (
                                <p id="memory-date-error" role="alert" className="mt-1 text-sm text-heart">
                                    {t("memories.form.badDate")}
                                </p>
                            ) : null}
                        </div>
                    </div>
                    <div>
                        <label htmlFor="memory-tags" className="block text-sm text-fg-muted">
                            {t("memories.form.tags")}
                        </label>
                        <div className="mt-1">
                            <TagInput id="memory-tags" value={value.tags} onChange={tags => change({ tags })} />
                        </div>
                    </div>
                </div>
            </div>

            <div className="mt-10">
                <h2 className="mb-2 text-sm text-fg-muted">{t("memories.form.content")}</h2>
                <RichEditor
                    key={editorVersion}
                    initialHtml={value.contentHtml}
                    onChange={contentHtml => change({ contentHtml })}
                    label={t("memories.form.content")}
                    onUploadingChange={setUploading}
                />
            </div>

            {problem === "content" || save.isError ? (
                <p role="alert" className="mt-6 text-sm text-heart">
                    {problem === "content"
                        ? t("memories.form.contentTooLong")
                        : textureGone
                          ? t("memories.form.textureGone")
                          : errorText(save.error, t)}
                </p>
            ) : null}
            {conflict ? (
                <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className={buttonStyles.secondary} onClick={() => void store({ overwrite: true })}>
                        {t("memories.form.keepMine")}
                    </button>
                    <button
                        type="button"
                        className={buttonStyles.secondary}
                        onClick={() => {
                            clear();
                            onReload?.();
                        }}
                    >
                        {t("memories.form.takeLatest")}
                    </button>
                </div>
            ) : null}
            <div className="mt-6 flex flex-wrap items-center gap-3">
                <button type="submit" className={buttonStyles.primary} disabled={save.isPending || cropping || uploading}>
                    {save.isPending ? t("memories.form.saving") : t("memories.form.save")}
                </button>
                <button
                    type="button"
                    className={buttonStyles.secondary}
                    disabled={save.isPending}
                    onClick={() => void navigate(memory ? `/m/${memory.id}` : "/wall")}
                >
                    {t("common.cancel")}
                </button>
                <p className="text-sm text-fg-muted">{t("memories.form.privateNote")}</p>
            </div>
            {framing ? (
                <FrameEditor
                    value={value.frame}
                    photo={value.thumbnail}
                    title={value.title}
                    date={value.memoryDate}
                    onApply={frame => {
                        change({ frame });
                        setFraming(false);
                    }}
                    onClose={() => setFraming(false)}
                    onTextureDeleted={mediaId => change({ frame: withoutTexture(value.frame, mediaId) })}
                />
            ) : null}
        </form>
    );
}
