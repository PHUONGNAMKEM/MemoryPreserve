/** Khoá truy vấn của album. Để riêng vì sửa kỷ niệm cũng phải làm mới album. */
export const ALBUMS_KEY = ["albums"] as const;
export const ALBUM_DETAILS_KEY = [...ALBUMS_KEY, "detail"] as const;
