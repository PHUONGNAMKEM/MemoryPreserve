import { FRAME_CORNERS, FRAME_GLOWS, LIMITS, mediaUrl, resolveFrame, type FrameBorder, type FrameBorderKind } from "@memory/shared";
import { X } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { buttonStyles } from "../../components/ui/button.styles";
import { ConfirmDialog } from "../../components/ui/dialog";
import { errorText } from "../../lib/error.text";
import { ACCEPTED_IMAGES } from "../../lib/image";
import { Choices, ColorInput, Section, type FrameTabProps } from "./editor.controls";
import type { TextureLibrary } from "./useTextureLibrary";

type Gradient = Extract<FrameBorder, { kind: "gradient" }>;

/** Vài cách phối sẵn để bấm một lần là đẹp, sau đó chỉnh tiếp từng màu */
const GRADIENTS: string[][] = [
    ["#ee5165", "#f58a4a", "#fbb62c"],
    ["#12b5f5", "#6a7df0", "#f0429c"],
    ["#a5f0c5", "#1fb6a6", "#1c6fb8"],
    ["#ffd9ea", "#d9689a", "#35297f"],
    ["#f7d794", "#e77f67", "#786fa6"],
    ["#d4fc79", "#4fb286"],
    ["#e0c3fc", "#8ec5fc"],
    ["#f5f7fa", "#aab4c5", "#4b5568"],
];

const START: Record<Exclude<FrameBorderKind, "texture">, FrameBorder> = {
    solid: { kind: "solid", color: "#c96f4a" },
    double: { kind: "double", color: "#efe6d6", color2: "#6d5d3f" },
    dashed: { kind: "dashed", color: "#3a7ca5", color2: "#f3eedd" },
    gradient: { kind: "gradient", colors: GRADIENTS[0]!, angle: 100, spin: false },
};

export function BorderTab({ frame, change, textures }: FrameTabProps & { textures: TextureLibrary }) {
    const { t } = useTranslation();
    const { border } = frame;
    const resolved = resolveFrame(frame);
    const { items } = textures;
    const setBorder = (next: FrameBorder | undefined) => change({ border: next });

    // Chưa có hoa văn nào thì chưa chọn được: phần tải lên nằm ngay bên dưới
    const kinds = (["preset", "solid", "double", "dashed", "gradient", "texture"] as const).filter(
        kind => kind !== "texture" || items.length > 0 || border?.kind === "texture",
    );

    function pickKind(kind: (typeof kinds)[number]) {
        if (kind === "preset") setBorder(undefined);
        else if (kind === "texture") setBorder(items[0] ? { kind: "texture", mediaId: items[0].id } : undefined);
        else setBorder(START[kind]);
    }

    return (
        <Section>
            <Choices
                legend={t("frames.border")}
                options={kinds.map(kind => ({ value: kind, label: t(kind === "preset" ? "frames.asPreset" : `frames.borders.${kind}`) }))}
                value={border?.kind ?? "preset"}
                onChange={pickKind}
            />
            {border?.kind === "solid" ? (
                <ColorInput label={t("frames.color")} value={border.color} onChange={color => setBorder({ ...border, color })} />
            ) : null}
            {border?.kind === "double" || border?.kind === "dashed" ? (
                <div className="flex flex-wrap gap-4">
                    <ColorInput label={t("frames.color")} value={border.color} onChange={color => setBorder({ ...border, color })} />
                    <ColorInput label={t("frames.lineColor")} value={border.color2} onChange={color2 => setBorder({ ...border, color2 })} />
                </div>
            ) : null}
            {border?.kind === "gradient" ? <GradientFields value={border} onChange={setBorder} /> : null}
            <Textures
                library={textures}
                selected={border?.kind === "texture" ? border.mediaId : null}
                onSelect={mediaId => setBorder({ kind: "texture", mediaId })}
            />
            <Choices
                legend={t("frames.corner")}
                options={FRAME_CORNERS.map(value => ({ value, label: t(`frames.corners.${value}`) }))}
                value={resolved.corner}
                onChange={corner => change({ corner })}
            />
            <Choices
                legend={t("frames.glow")}
                options={FRAME_GLOWS.map(value => ({ value, label: t(`frames.glows.${value}`) }))}
                value={resolved.glow}
                onChange={glow => change({ glow })}
            />
        </Section>
    );
}

function GradientFields({ value, onChange }: { value: Gradient; onChange: (border: Gradient) => void }) {
    const { t } = useTranslation();
    const { colors, angle, spin } = value;
    return (
        <div className="space-y-4 rounded-xl border border-line p-4">
            <div className="flex flex-wrap gap-2">
                {GRADIENTS.map((option, index) => (
                    <button
                        key={index}
                        type="button"
                        aria-label={t("frames.gradientPreset", { index: index + 1 })}
                        aria-pressed={option.join() === colors.join()}
                        onClick={() => onChange({ ...value, colors: option })}
                        className="size-9 rounded-full border border-line aria-pressed:outline-2 aria-pressed:outline-offset-2"
                        style={{ background: `linear-gradient(${angle}deg, ${option.join(", ")})` }}
                    />
                ))}
            </div>
            <div className="flex flex-wrap items-center gap-3">
                {colors.map((color, index) => (
                    <span key={index} className="inline-flex items-center gap-0.5">
                        <input
                            type="color"
                            aria-label={t("frames.colorNumber", { index: index + 1 })}
                            value={color}
                            onChange={event => onChange({ ...value, colors: colors.with(index, event.target.value) })}
                            className="size-9 cursor-pointer rounded-lg border border-line bg-transparent p-0.5"
                        />
                        {colors.length > 2 ? (
                            <button
                                type="button"
                                aria-label={t("frames.removeColor", { index: index + 1 })}
                                onClick={() => onChange({ ...value, colors: colors.toSpliced(index, 1) })}
                                className="rounded-full p-1 text-fg-muted hover:text-fg"
                            >
                                <X aria-hidden="true" className="size-4" />
                            </button>
                        ) : null}
                    </span>
                ))}
                {colors.length < 4 ? (
                    <button
                        type="button"
                        onClick={() => onChange({ ...value, colors: [...colors, colors[0]!] })}
                        className="text-sm font-semibold underline underline-offset-4"
                    >
                        {t("frames.addColor")}
                    </button>
                ) : null}
            </div>
            <label className="block text-sm">
                {t("frames.angle", { angle })}
                <input
                    type="range"
                    min={0}
                    max={359}
                    value={angle}
                    onChange={event => onChange({ ...value, angle: Number(event.target.value) })}
                    className="mt-1 w-full accent-accent"
                />
            </label>
            <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={spin} onChange={event => onChange({ ...value, spin: event.target.checked })} />
                {t("frames.spin")}
            </label>
        </div>
    );
}

type TexturesProps = {
    library: TextureLibrary;
    selected: string | null;
    onSelect: (id: string) => void;
};

/** Thư viện hoa văn: ảnh của người dùng làm nền cho viền */
function Textures({ library, selected, onSelect }: TexturesProps) {
    const { t } = useTranslation();
    const inputRef = useRef<HTMLInputElement>(null);
    const [deleting, setDeleting] = useState<string | null>(null);
    const { items, error, loadError } = library;

    return (
        <div>
            <p className="text-sm font-semibold">{t("frames.textures")}</p>
            <p className="mt-1 text-sm text-fg-muted">{t("frames.texturesHint", { max: LIMITS.frameTexturesMax })}</p>
            {loadError ? (
                <p role="alert" className="mt-2 text-sm text-heart">
                    {errorText(loadError, t)}{" "}
                    <button type="button" onClick={library.reload} className="font-semibold underline underline-offset-4">
                        {t("common.retry")}
                    </button>
                </p>
            ) : null}
            {items.length > 0 ? (
                <ul className="mt-3 flex flex-wrap gap-3">
                    {items.map(({ id }, index) => (
                        <li key={id} className="relative">
                            <button
                                type="button"
                                aria-label={t("frames.useTexture", { index: index + 1 })}
                                aria-pressed={selected === id}
                                onClick={() => onSelect(id)}
                                className="block size-16 overflow-hidden rounded-lg border border-line aria-pressed:outline-2 aria-pressed:outline-offset-2"
                            >
                                <img src={mediaUrl(id, "thumb")} alt="" className="size-full object-cover" />
                            </button>
                            <button
                                type="button"
                                aria-label={t("frames.deleteTexture", { index: index + 1 })}
                                disabled={library.isRemoving}
                                onClick={() => setDeleting(id)}
                                className="absolute -top-2 -right-2 rounded-full border border-line bg-canvas p-1 text-fg-muted hover:text-fg"
                            >
                                <X aria-hidden="true" className="size-3.5" />
                            </button>
                        </li>
                    ))}
                </ul>
            ) : null}
            {deleting ? (
                <ConfirmDialog
                    message={t("frames.deleteTextureConfirm")}
                    confirmLabel={t("frames.confirmDeleteTexture")}
                    onCancel={() => setDeleting(null)}
                    onConfirm={() => {
                        setDeleting(null);
                        library.remove(deleting);
                    }}
                />
            ) : null}
            <input
                ref={inputRef}
                type="file"
                accept={ACCEPTED_IMAGES}
                className="sr-only"
                tabIndex={-1}
                aria-label={t("frames.uploadTexture")}
                onChange={event => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) library.upload(file);
                }}
            />
            <button
                type="button"
                disabled={library.isUploading || items.length >= LIMITS.frameTexturesMax}
                onClick={() => inputRef.current?.click()}
                className={`${buttonStyles.secondary} mt-3`}
            >
                {library.isUploading ? t("memories.form.uploading") : t("frames.uploadTexture")}
            </button>
            {error ? (
                <p role="alert" className="mt-2 text-sm text-heart">
                    {errorText(error, t)}
                </p>
            ) : null}
        </div>
    );
}
