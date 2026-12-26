import { THUMBNAIL_ASPECT, type FrameConfig, type MediaInfo } from "@memory/shared";
import { useEffect, useId, useRef, useState, type DragEvent } from "react";
import Cropper from "react-easy-crop";
import "react-easy-crop/react-easy-crop.css";
import { useTranslation } from "react-i18next";
import { buttonStyles } from "../../components/ui/button.styles";
import { errorText } from "../../lib/error.text";
import { ACCEPTED_IMAGES, assertUsableImage, uploadThumbnail, type CropArea } from "../../lib/image";
import { MemoryFrame } from "../frames/memory.frame";

type ThumbnailPickerProps = {
    value: MediaInfo | null;
    /** Khung và chữ để xem trước */
    frame: FrameConfig | null;
    title: string;
    date: string;
    onChange: (thumbnail: MediaInfo) => void;
    /** Đang cắt hoặc tải lên: form chưa nên cho lưu */
    onBusyChange: (busy: boolean) => void;
    /** Lỗi của form, ví dụ chưa chọn ảnh */
    formError?: string;
};

/** Vị trí và độ phóng lúc cắt, giữ lại để mở "Cắt lại" đúng chỗ cũ */
type CropView = { crop: { x: number; y: number }; zoom: number };

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
/**
 * Ở mức 1, một chiều của ảnh vừa khít khung nên chỉ trượt được theo chiều kia.
 * Mở sẵn lớn hơn một chút để kéo được cả ngang lẫn dọc ngay từ đầu.
 */
const START_VIEW: CropView = { crop: { x: 0, y: 0 }, zoom: 1.2 };

/** Chọn ảnh → kéo và phóng để cắt 4:5 ngay trên máy → chỉ tải phần đã cắt lên */
export function ThumbnailPicker({ value, frame, title, date, onChange, onBusyChange, formError }: ThumbnailPickerProps) {
    const { t } = useTranslation();
    const inputId = useId();
    const errorId = useId();
    const inputRef = useRef<HTMLInputElement>(null);
    const [picked, setPicked] = useState<{ file: File; url: string; view: CropView } | null>(null);
    // Ảnh gốc của lần cắt đang dùng. Chỉ nằm trong bộ nhớ của trang, không được tải lên.
    const [original, setOriginal] = useState<{ file: File; view: CropView } | null>(null);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState<unknown>(null);

    useEffect(() => {
        if (picked) return () => URL.revokeObjectURL(picked.url);
    }, [picked]);

    function pick(file: File | undefined) {
        if (!file) return;
        setError(null);
        try {
            assertUsableImage(file);
        } catch (reason) {
            setError(reason);
            return;
        }
        open(file, START_VIEW);
    }

    function open(file: File, view: CropView) {
        setError(null);
        setPicked({ file, url: URL.createObjectURL(file), view });
        onBusyChange(true);
    }

    function close() {
        setPicked(null);
        onBusyChange(false);
    }

    async function confirm(area: CropArea, view: CropView) {
        if (!picked) return;
        setUploading(true);
        setError(null);
        try {
            onChange(await uploadThumbnail(picked.file, area));
            setOriginal({ file: picked.file, view });
            close();
        } catch (reason) {
            setError(reason);
        } finally {
            setUploading(false);
        }
    }

    function drop(event: DragEvent) {
        event.preventDefault();
        pick([...event.dataTransfer.files].find(file => file.type.startsWith("image/")));
    }

    const message = error ? errorText(error, t) : formError;

    return (
        <div>
            <input
                ref={inputRef}
                id={inputId}
                type="file"
                accept={ACCEPTED_IMAGES}
                className="sr-only"
                aria-label={t("memories.form.thumbnail")}
                aria-describedby={message ? errorId : undefined}
                aria-invalid={message ? true : undefined}
                onChange={event => {
                    pick(event.target.files?.[0]);
                    event.target.value = "";
                }}
            />

            {picked ? (
                <CropStep key={picked.url} url={picked.url} view={picked.view} uploading={uploading} onConfirm={confirm} onCancel={close} />
            ) : value ? (
                <>
                    <MemoryFrame
                        key={value.id}
                        frame={frame}
                        title={title}
                        date={date}
                        photo={value}
                        alt={t("memories.form.thumbnail")}
                        sizes="320px"
                        eager
                    />
                    <div className="mt-4 flex flex-wrap gap-2">
                        {original ? (
                            <button
                                type="button"
                                className={`${buttonStyles.secondary} flex-1`}
                                onClick={() => open(original.file, original.view)}
                            >
                                {t("memories.form.recrop")}
                            </button>
                        ) : null}
                        <button type="button" className={`${buttonStyles.secondary} flex-1`} onClick={() => inputRef.current?.click()}>
                            {t("memories.form.changePhoto")}
                        </button>
                    </div>
                </>
            ) : (
                <label
                    htmlFor={inputId}
                    onDragOver={event => event.preventDefault()}
                    onDrop={drop}
                    className={`flex aspect-4/5 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-6 text-center transition hover:bg-surface has-focus-visible:outline-2 ${message ? "border-heart" : "border-fg-muted/60"}`}
                >
                    <span className="font-semibold">{t("memories.form.choosePhoto")}</span>
                    <span className="text-sm text-fg-muted">{t("memories.form.photoHint")}</span>
                </label>
            )}

            {message ? (
                <p id={errorId} role="alert" className="mt-3 text-sm text-heart">
                    {message}
                </p>
            ) : null}
        </div>
    );
}

type CropStepProps = {
    url: string;
    view: CropView;
    uploading: boolean;
    onConfirm: (area: CropArea, view: CropView) => void;
    onCancel: () => void;
};

function CropStep({ url, view, uploading, onConfirm, onCancel }: CropStepProps) {
    const { t } = useTranslation();
    const zoomId = useId();
    const [crop, setCrop] = useState(view.crop);
    const [zoom, setZoom] = useState(view.zoom);
    const [area, setArea] = useState<CropArea | null>(null);
    const [broken, setBroken] = useState(false);

    return (
        <div>
            <div className="relative aspect-4/5 overflow-hidden rounded-xl bg-surface-strong">
                <Cropper
                    image={url}
                    crop={crop}
                    zoom={zoom}
                    minZoom={MIN_ZOOM}
                    maxZoom={MAX_ZOOM}
                    aspect={THUMBNAIL_ASPECT}
                    objectFit="cover"
                    showGrid
                    disableAutomaticStylesInjection // CSS nạp bằng import, không chèn thẻ <style> (CSP)
                    onCropChange={setCrop}
                    onZoomChange={setZoom}
                    onCropComplete={(_area, pixels) => setArea(pixels)}
                    mediaProps={{ alt: "", onError: () => setBroken(true) }}
                    cropperProps={{ "aria-label": t("memories.form.cropArea") }}
                />
            </div>
            {broken ? (
                <p role="alert" className="mt-3 text-sm text-heart">
                    {t("errors.BAD_IMAGE")}
                </p>
            ) : (
                <>
                    <p className="mt-3 min-h-10 text-sm text-fg-muted">
                        {t(zoom > MIN_ZOOM ? "memories.form.cropHint" : "memories.form.cropHintSmallest")}
                    </p>
                    <label htmlFor={zoomId} className="mt-3 block text-sm text-fg-muted">
                        {t("memories.form.zoom")}
                    </label>
                    <input
                        id={zoomId}
                        type="range"
                        min={MIN_ZOOM}
                        max={MAX_ZOOM}
                        step={0.01}
                        value={zoom}
                        onChange={event => setZoom(Number(event.target.value))}
                        className="mt-1 w-full accent-accent"
                    />
                </>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
                <button
                    type="button"
                    className={`${buttonStyles.primary} flex-1`}
                    disabled={!area || broken || uploading}
                    onClick={() => area && onConfirm(area, { crop, zoom })}
                >
                    {uploading ? t("memories.form.uploading") : t("memories.form.usePhoto")}
                </button>
                <button type="button" className={buttonStyles.secondary} disabled={uploading} onClick={onCancel}>
                    {t("common.cancel")}
                </button>
            </div>
        </div>
    );
}
