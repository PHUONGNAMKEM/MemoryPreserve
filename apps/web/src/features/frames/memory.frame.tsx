import "@fontsource/mali/400.css";
import "@fontsource/playfair-display/400.css";
import "@fontsource/roboto-mono/400.css";
import "./frames.css";

import {
    FRAME_PRESETS,
    MEDIA_WIDTHS,
    mediaUrl,
    resolveFrame,
    type FrameConfig,
    type FrameEffect,
    type MediaInfo,
    type ResolvedFrame,
} from "@memory/shared";
import { useState, type CSSProperties, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { formatDate } from "../../lib/date";
import type { PhotoLoading } from "./usePhotoOrder";
import { particlesOf } from "./particles";
import { STICKERS } from "./stickers";
import { usePausedOffscreen } from "./usePausedOffscreen";

type Style = CSSProperties & Record<`--${string}`, string | number>;

/** Viền của mẫu có vòng màu xoay (`--spin` trong frames.css) */
const SPINNING = new Set<string>(["spectrum", "comet", "silver", "brass", "keys"]);

/** Màu đã qua `frameConfigSchema` (đúng dạng #rrggbb) nên ghép vào CSS được */
function borderStyle({ border }: ResolvedFrame): { name: string; spin: boolean; style: Style } {
    switch (border.kind) {
        case "preset":
            return { name: "", spin: false, style: {} };
        case "solid":
            return { name: "c-solid", spin: false, style: { "--c1": border.color } };
        case "double":
        case "dashed":
            return { name: `c-${border.kind}`, spin: false, style: { "--c1": border.color, "--c2": border.color2 } };
        case "gradient": {
            if (!border.spin) {
                return {
                    name: "c-gradient",
                    spin: false,
                    style: { "--b": `linear-gradient(${border.angle}deg, ${border.colors.join(", ")})` },
                };
            }
            // Khép vòng bằng màu đầu để không có vạch nối
            const wheel = `conic-gradient(from ${border.angle}deg, ${[...border.colors, border.colors[0]].join(", ")})`;
            return { name: "c-gradient", spin: true, style: { "--b": wheel, "--spin": wheel } };
        }
        case "texture":
            return { name: "c-texture", spin: false, style: { "--b": `url("${mediaUrl(border.mediaId, "thumb")}")` } };
    }
}

export type FrameShellProps = {
    frame: FrameConfig | null | undefined;
    /** Ảnh, lấp đầy vùng 4:5 */
    children: ReactNode;
    /** Cho chú thích trên khung. Bỏ trống thì không hiện. */
    title?: string | null;
    /** YYYY-MM-DD */
    date?: string;
    /** Ảnh mờ hiện trong lúc chờ ảnh thật */
    placeholder?: string;
    /** Trang chi tiết: ảnh lớn nên nhiều hạt hơn */
    detail?: boolean;
};

/** Vẽ khung quanh một nội dung 4:5. Phần trang trí ẩn với trình đọc màn hình. */
export function FrameShell({ frame, children, title, date, placeholder, detail = false }: FrameShellProps) {
    const { i18n } = useTranslation();
    const resolved = resolveFrame(frame);
    const { preset, corner, mat, glow, photoFilter, effects, stickers, caption } = resolved;
    const custom = borderStyle(resolved);
    const border = custom.name || preset;
    const spin = custom.name ? custom.spin : SPINNING.has(preset);
    const matName = mat === "preset" ? preset : mat;
    const animated = spin || effects.length > 0 || Boolean(FRAME_PRESETS[preset].animated);
    const ref = usePausedOffscreen<HTMLDivElement>(animated);

    const locale = i18n.language === "en" ? "en" : "vi";
    const text = caption.source === "title" ? title : caption.source === "date" && date ? formatDate(date, locale) : null;

    return (
        <div
            ref={ref}
            className="mf"
            data-border={border}
            data-mat={matName}
            data-corner={corner}
            data-filter={photoFilter === "none" ? undefined : photoFilter}
            data-spin={spin || undefined}
            style={custom.style}
        >
            {glow === "none" ? null : <span className="mf-glow" data-level={glow} aria-hidden="true" />}
            <span className="mf-border" aria-hidden="true" />
            <div className="mf-mat">
                <div className="mf-photo" style={placeholder ? { backgroundImage: `url("${placeholder}")` } : undefined}>
                    {children}
                </div>
                <Decoration mat={matName} />
                {matName === "terminal" ? (
                    <span className="mf-cap" aria-hidden="true">
                        <span>~/memory $ {text ? `open ${text}` : ""}</span>
                        <i className="mf-cursor" />
                    </span>
                ) : text ? (
                    <span className="mf-cap" data-font={caption.font} aria-hidden="true">
                        <span>{text}</span>
                    </span>
                ) : null}
            </div>
            {effects.map(effect => (
                <Particles key={effect} effect={effect} count={detail ? 24 : 12} />
            ))}
            {stickers.map(({ id, corner: at }) => (
                <img
                    key={at}
                    src={STICKERS[id].src}
                    alt=""
                    className="mf-sticker"
                    data-id={id}
                    data-corner={at}
                    style={{ "--w": STICKERS[id].width } as Style}
                />
            ))}
        </div>
    );
}

/** Chi tiết riêng của vài lớp lót */
function Decoration({ mat }: { mat: string }) {
    if (mat === "terminal") {
        return (
            <span className="mf-dots" aria-hidden="true">
                <i />
                <i />
                <i />
            </span>
        );
    }
    if (mat === "film") {
        return (
            <span className="mf-cap" data-font="mono" style={{ justifyContent: "space-between" }} aria-hidden="true">
                <span>400TX</span>
                <span>24A</span>
            </span>
        );
    }
    return null;
}

function Particles({ effect, count }: { effect: FrameEffect; count: number }) {
    return (
        <span className="mf-fx" aria-hidden="true">
            {particlesOf(effect, count).map((style, index) => (
                <span key={index} className="mf-p" data-kind={effect} style={style as Style}>
                    <i />
                </span>
            ))}
        </span>
    );
}

type MemoryFrameProps = Omit<FrameShellProps, "children" | "placeholder"> &
    PhotoLoading & {
        photo: MediaInfo;
        alt: string;
        /** Bề rộng ảnh trên trang, để trình duyệt chọn cỡ thumb, md hay lg */
        sizes: string;
    };

const srcSetOf = ({ id, width }: MediaInfo) =>
    [
        `${mediaUrl(id, "thumb")} ${Math.min(MEDIA_WIDTHS.thumb, width)}w`,
        `${mediaUrl(id, "md")} ${Math.min(MEDIA_WIDTHS.md, width)}w`,
        ...(width > MEDIA_WIDTHS.md ? [`${mediaUrl(id, "lg")} ${width}w`] : []),
    ].join(", ");

/** Ảnh đại diện 4:5 của một kỷ niệm trong khung của nó */
export function MemoryFrame({ photo, alt, sizes, eager = false, wait = false, onSettled, ...shell }: MemoryFrameProps) {
    const [loaded, setLoaded] = useState(false);
    return (
        <FrameShell {...shell} placeholder={loaded ? undefined : photo.lqip}>
            <img
                {...(!wait && { sizes, srcSet: srcSetOf(photo), src: mediaUrl(photo.id, "md") })}
                width={photo.width}
                height={photo.height}
                alt={alt}
                loading={eager ? "eager" : "lazy"}
                fetchPriority={eager ? "high" : "auto"}
                decoding="async"
                onLoad={() => {
                    setLoaded(true);
                    onSettled?.();
                }}
                onError={onSettled}
                // Ảnh đầu trang hiện ngay khi có, đè lên ảnh mờ; ảnh khác thì hiện dần
                className={eager ? undefined : `transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
            />
        </FrameShell>
    );
}
