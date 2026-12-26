import {
    CAPTION_FONTS,
    CAPTION_SOURCES,
    FRAME_EFFECTS,
    FRAME_MATS,
    FRAME_STICKERS,
    LIMITS,
    PHOTO_FILTERS,
    resolveFrame,
    STICKER_CORNERS,
    type CaptionFont,
    type FrameEffect,
    type FrameStickerId,
    type StickerCorner,
} from "@memory/shared";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { inputStyles } from "../../components/ui/input.styles";
import { Choices, Section, type FrameTabProps } from "./editor.controls";
import { chip } from "./editor.styles";

/** Tab Hiệu ứng: hạt chuyển động và màu ảnh */
export function EffectTab({ frame, change }: FrameTabProps) {
    const { t } = useTranslation();
    const { effects, photoFilter } = resolveFrame(frame);
    const full = effects.length >= LIMITS.frameEffectsMax;
    const toggle = (effect: FrameEffect) =>
        change({ effects: effects.includes(effect) ? effects.filter(item => item !== effect) : [...effects, effect] });

    return (
        <Section>
            <fieldset>
                <legend className="text-sm font-semibold">{t("frames.effect")}</legend>
                <p className="mt-1 mb-3 text-sm text-fg-muted">{t("frames.effectHint", { max: LIMITS.frameEffectsMax })}</p>
                <div className="flex flex-wrap gap-2">
                    {FRAME_EFFECTS.map(effect => {
                        const checked = effects.includes(effect);
                        const disabled = full && !checked;
                        return (
                            <label key={effect} className={`${chip(checked)} ${disabled ? "cursor-not-allowed opacity-50" : ""}`}>
                                <input
                                    type="checkbox"
                                    className="sr-only"
                                    checked={checked}
                                    disabled={disabled}
                                    onChange={() => toggle(effect)}
                                />
                                {t(`frames.effects.${effect}`)}
                            </label>
                        );
                    })}
                </div>
            </fieldset>
            <Choices
                legend={t("frames.filter")}
                options={PHOTO_FILTERS.map(value => ({ value, label: t(`frames.filters.${value}`) }))}
                value={photoFilter}
                onChange={value => change({ photoFilter: value })}
            />
        </Section>
    );
}

/** Tab Trang trí: lớp lót, sticker ở góc, chữ trên khung */
export function DecorTab({ frame, change }: FrameTabProps) {
    const { t } = useTranslation();
    const fontId = useId();
    const { stickers, caption } = resolveFrame(frame);
    const full = stickers.length >= LIMITS.frameStickersMax;
    const at = (corner: StickerCorner) => stickers.find(sticker => sticker.corner === corner)?.id ?? "";
    function place(corner: StickerCorner, id: FrameStickerId | "") {
        const others = stickers.filter(sticker => sticker.corner !== corner);
        change({ stickers: id ? [...others, { id, corner }] : others });
    }

    return (
        <Section>
            <Choices
                legend={t("frames.mat")}
                options={[
                    { value: "preset" as const, label: t("frames.asPreset") },
                    ...FRAME_MATS.map(value => ({ value, label: t(`frames.mats.${value}`) })),
                ]}
                value={frame.mat ?? "preset"}
                onChange={mat => change({ mat: mat === "preset" ? undefined : mat })}
            />
            <fieldset>
                <legend className="text-sm font-semibold">{t("frames.sticker")}</legend>
                <p className="mt-1 mb-3 text-sm text-fg-muted">{t("frames.stickerHint", { max: LIMITS.frameStickersMax })}</p>
                <div className="grid grid-cols-2 gap-3">
                    {STICKER_CORNERS.map(corner => (
                        <label key={corner} className="text-sm text-fg-muted">
                            {t(`frames.stickerCorners.${corner}`)}
                            <select
                                value={at(corner)}
                                disabled={full && !at(corner)}
                                onChange={event => place(corner, event.target.value as FrameStickerId | "")}
                                className={`${inputStyles} mt-1 disabled:opacity-50`}
                            >
                                <option value="">{t("frames.none")}</option>
                                {FRAME_STICKERS.map(id => (
                                    <option key={id} value={id}>
                                        {t(`frames.stickers.${id}`)}
                                    </option>
                                ))}
                            </select>
                        </label>
                    ))}
                </div>
            </fieldset>
            <Choices
                legend={t("frames.caption")}
                options={CAPTION_SOURCES.map(value => ({ value, label: t(`frames.captions.${value}`) }))}
                value={caption.source}
                onChange={source => change({ caption: { ...caption, source } })}
            />
            {caption.source === "none" ? null : (
                <div>
                    <label htmlFor={fontId} className="text-sm text-fg-muted">
                        {t("frames.captionFont")}
                    </label>
                    <select
                        id={fontId}
                        value={caption.font}
                        onChange={event => change({ caption: { ...caption, font: event.target.value as CaptionFont } })}
                        className={`${inputStyles} mt-1`}
                    >
                        {CAPTION_FONTS.map(font => (
                            <option key={font} value={font}>
                                {t(`frames.captionFonts.${font}`)}
                            </option>
                        ))}
                    </select>
                </div>
            )}
        </Section>
    );
}
