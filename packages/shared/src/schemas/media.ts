/** Ảnh người dùng tải lên: THUMBNAIL cắt 4:5, CONTENT nằm trong bài viết, FRAME_TEXTURE là hoa văn viền khung */
export const UPLOAD_KINDS = ["THUMBNAIL", "CONTENT", "FRAME_TEXTURE"] as const;
export type UploadKind = (typeof UPLOAD_KINDS)[number];

/** Cỡ ảnh: thumb rộng 480px, md 960px, lg là bản gốc đã xử lý */
export const MEDIA_VARIANTS = ["thumb", "md", "lg"] as const;
export type MediaVariant = (typeof MEDIA_VARIANTS)[number];

/** Chiều rộng tối đa của từng cỡ; lg không thu nhỏ thêm */
export const MEDIA_WIDTHS = { thumb: 480, md: 960 } as const;

export type MediaInfo = {
    id: string;
    width: number;
    height: number;
    /** Ảnh mờ xem trước (data URI) */
    lqip: string;
};

export const mediaUrl = (id: string, variant: MediaVariant) => `/media/${id}/${variant}`;

/** Địa chỉ ảnh hợp lệ trong nội dung kỷ niệm. Nhóm 1 là id ảnh. */
export const MEDIA_URL_PATTERN = /^\/media\/([a-z0-9]{20,40})\/(?:thumb|md|lg)$/;
