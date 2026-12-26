import type { TFunction } from "i18next";
import { ApiError } from "./api";

/** Mã lỗi có câu giải thích riêng trong `errors.*`; lỗi không rõ dùng câu chung */
const KNOWN = [
    "BAD_IMAGE",
    "BAD_ASPECT",
    "FILE_TOO_LARGE",
    "QUOTA_EXCEEDED",
    "RATE_LIMITED",
    "BAD_MEDIA",
    "CONFLICT",
    "NETWORK",
    "STORAGE_UNAVAILABLE",
    "UNAUTHORIZED",
    "BAD_INPUT",
    "BAD_TEXTURE",
    "TEMPLATE_LIMIT",
    "TEXTURE_LIMIT",
    "ALBUM_LIMIT",
    "ALBUM_FULL",
    "ALBUM_CHANGED",
] as const;
type KnownCode = (typeof KNOWN)[number];

const isKnown = (code: string): code is KnownCode => (KNOWN as readonly string[]).includes(code);

export function errorText(error: unknown, t: TFunction): string {
    if (!(error instanceof ApiError)) return t("common.genericError");
    if (isKnown(error.code)) return t(`errors.${error.code}`);
    // Cả khi proxy trả trang lỗi không phải JSON
    return error.status >= 500 ? t("errors.SERVER_ERROR") : t("common.genericError");
}
