import { THUMBNAIL_ASPECT, type FrameConfig, type MediaInfo } from "@memory/shared";
import { useId, useRef, useState, type DragEvent } from "react";
import Cropper from "react-easy-crop";
import "react-easy-crop/react-easy-crop.css";
import { useTranslation } from "react-i18next";
import { buttonStyles } from "../../components/ui/button.styles";
import { errorText } from "../../lib/error.text";
import { ACCEPTED_IMAGES, type CropArea } from "../../lib/image";
import { FrameShell, MemoryFrame } from "../frames/memory.frame";
import type { CropView, Thumbnail } from "./useThumbnail";

type ThumbnailPickerProps = {
    value: MediaInfo | null;
    thumbnail: Thumbnail;
    /** Khung và chữ để xem trước */
    frame: FrameConfig | null;
    title: string;
    date: string;
    /** Lỗi của form, ví dụ chưa chọn ảnh */
    formError?: string;
};

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

/** Chọn ảnh → kéo và phóng để cắt 4:5 ngay trên máy → thấy ngay trong khung, phần đã cắt tải lên ở nền */
export function ThumbnailPicker({ value, thumbnail, frame, title, date, formError }: ThumbnailPickerProps) {
    const { t } = useTranslation();
    const inputId = useId();
    const errorId = useId();
    const inputRef = useRef<HTMLInputElement>(null);
    const { picked, uploading, error, localPreview, pick, recrop } = thumbnail;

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

            {picked && uploading ? (
                <>
                    <FrameShell frame={frame} title={title} date={date}>
                        {picked.previewUrl ? <img src={picked.previewUrl} alt={t("memories.form.thumbnail")} /> : null}
                    </FrameShell>
                    <p role="status" className="mt-4 text-sm text-fg-muted">
                        {t("memories.form.uploading")}
                    </p>
                </>
            ) : picked ? (
                <CropStep
                    key={picked.url}
                    url={picked.url}
                    view={picked.view}
                    onSelect={thumbnail.select}
                    onConfirm={() => void thumbnail.commit()}
                    onCancel={thumbnail.close}
                />
            ) : value ? (
                <>
                    <MemoryFrame
                        key={value.id}
                        frame={frame}
                        title={title}
                        date={date}
                        photo={localPreview ? { ...value, lqip: localPreview } : value}
                        alt={t("memories.form.thumbnail")}
                        sizes="320px"
                        eager
                    />
                    <div className="mt-4 flex flex-wrap gap-2">
                        {recrop ? (
                            <button type="button" className={`${buttonStyles.secondary} flex-1`} onClick={recrop}>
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
    /** Gọi mỗi khi vùng cắt đổi */
    onSelect: (area: CropArea, view: CropView) => void;
    onConfirm: () => void;
    onCancel: () => void;
};

function CropStep({ url, view, onSelect, onConfirm, onCancel }: CropStepProps) {
    const { t } = useTranslation();
    const zoomId = useId();
    const [crop, setCrop] = useState(view.crop);
    const [zoom, setZoom] = useState(view.zoom);
    const [ready, setReady] = useState(false);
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
                    onCropComplete={(_area, pixels) => {
                        setReady(true);
                        onSelect(pixels, { crop, zoom });
                    }}
                    mediaProps={{ alt: "", onError: () => setBroken(true) }}
                    cropperProps={{ role: "group", "aria-label": t("memories.form.cropArea") }}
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
                <button type="button" className={`${buttonStyles.primary} flex-1`} disabled={!ready || broken} onClick={onConfirm}>
                    {t("memories.form.usePhoto")}
                </button>
                <button type="button" className={buttonStyles.secondary} onClick={onCancel}>
                    {t("common.cancel")}
                </button>
            </div>
        </div>
    );
}
