import { MEDIA_WIDTHS, mediaUrl, type MediaInfo } from "@memory/shared";
import { useState } from "react";

type FramedPhotoProps = {
    photo: MediaInfo;
    alt: string;
    /** Bề rộng ảnh trên trang, để trình duyệt chọn cỡ thumb, md hay lg */
    sizes: string;
    /** Ảnh ở đầu trang thì tải ngay, còn lại chờ cuộn tới */
    eager?: boolean;
};

/** Thumbnail 4:5 trong khung. Phase 3 thay khung mảnh này bằng khung người dùng chọn; độ dày viền giữ nguyên (--frame-w). */
export function FramedPhoto({ photo, alt, sizes, eager = false }: FramedPhotoProps) {
    const [loaded, setLoaded] = useState(false);
    return (
        <div className="frame-thin">
            <div className="frame-thin__photo" style={loaded ? undefined : { backgroundImage: `url("${photo.lqip}")` }}>
                <img
                    src={mediaUrl(photo.id, "md")}
                    srcSet={[
                        `${mediaUrl(photo.id, "thumb")} ${Math.min(MEDIA_WIDTHS.thumb, photo.width)}w`,
                        `${mediaUrl(photo.id, "md")} ${Math.min(MEDIA_WIDTHS.md, photo.width)}w`,
                        ...(photo.width > MEDIA_WIDTHS.md ? [`${mediaUrl(photo.id, "lg")} ${photo.width}w`] : []),
                    ].join(", ")}
                    sizes={sizes}
                    width={photo.width}
                    height={photo.height}
                    alt={alt}
                    loading={eager ? "eager" : "lazy"}
                    decoding="async"
                    onLoad={() => setLoaded(true)}
                    className={`size-full object-cover transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
                />
            </div>
        </div>
    );
}
