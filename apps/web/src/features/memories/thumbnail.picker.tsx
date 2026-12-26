import { THUMBNAIL_ASPECT, type MediaInfo } from "@memory/shared";
import { useEffect, useId, useRef, useState, type DragEvent } from "react";
import Cropper from "react-easy-crop";
import "react-easy-crop/react-easy-crop.css";
import { useTranslation } from "react-i18next";
import { buttonStyles } from "../../components/ui/button.styles";
import { errorText } from "../../lib/error.text";
import { ACCEPTED_IMAGES, assertUsableImage, uploadThumbnail, type CropArea } from "../../lib/image";
import { FramedPhoto } from "./framed.photo";

type ThumbnailPickerProps = {
    value: MediaInfo | null;
    onChange: (thumbnail: MediaInfo) => void;
    /** Đang cắt hoặc tải lên: form chưa nên cho lưu */
    onBusyChange: (busy: boolean) => void;
    /** Lỗi của form, ví dụ chưa chọn ảnh */
    formError?: string;
};

/** Chọn ảnh → kéo và phóng để cắt 4:5 → tải lên */
export function ThumbnailPicker({ value, onChange, onBusyChange, formError }: ThumbnailPickerProps) {
    const { t } = useTranslation();
    const inputId = useId();
    const errorId = useId();
    const inputRef = useRef<HTMLInputElement>(null);
    const [picked, setPicked] = useState<{ file: File; url: string } | null>(null);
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
        setPicked({ file, url: URL.createObjectURL(file) });
        onBusyChange(true);
    }

    function close() {
        setPicked(null);
        onBusyChange(false);
    }

    async function confirm(area: CropArea) {
        if (!picked) return;
        setUploading(true);
        setError(null);
        try {
            onChange(await uploadThumbnail(picked.file, area));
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
                <CropStep key={picked.url} url={picked.url} uploading={uploading} onConfirm={confirm} onCancel={close} />
            ) : value ? (
                <>
                    <FramedPhoto key={value.id} photo={value} alt={t("memories.form.thumbnail")} sizes="320px" eager />
                    <button type="button" className={`${buttonStyles.secondary} mt-4 w-full`} onClick={() => inputRef.current?.click()}>
                        {t("memories.form.changePhoto")}
                    </button>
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

type CropStepProps = { url: string; uploading: boolean; onConfirm: (area: CropArea) => void; onCancel: () => void };

function CropStep({ url, uploading, onConfirm, onCancel }: CropStepProps) {
    const { t } = useTranslation();
    const zoomId = useId();
    const [crop, setCrop] = useState({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(1);
    const [area, setArea] = useState<CropArea | null>(null);
    const [broken, setBroken] = useState(false);

    return (
        <div>
            <div className="relative aspect-4/5 overflow-hidden rounded-xl bg-surface-strong">
                <Cropper
                    image={url}
                    crop={crop}
                    zoom={zoom}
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
                    <p className="mt-3 text-sm text-fg-muted">{t("memories.form.cropHint")}</p>
                    <label htmlFor={zoomId} className="mt-3 block text-sm text-fg-muted">
                        {t("memories.form.zoom")}
                    </label>
                    <input
                        id={zoomId}
                        type="range"
                        min={1}
                        max={3}
                        step={0.05}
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
                    onClick={() => area && onConfirm(area)}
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
