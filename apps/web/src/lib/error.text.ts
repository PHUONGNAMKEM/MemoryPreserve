import type { TFunction } from "i18next";
import { ApiError } from "./api";

/** Mã lỗi của API có câu giải thích riêng trong `errors.*`; mã khác dùng câu chung */
const KNOWN = ["BAD_IMAGE", "BAD_ASPECT", "FILE_TOO_LARGE", "QUOTA_EXCEEDED", "RATE_LIMITED", "BAD_MEDIA", "CONFLICT"] as const;
type KnownCode = (typeof KNOWN)[number];

const isKnown = (code: string): code is KnownCode => (KNOWN as readonly string[]).includes(code);

export function errorText(error: unknown, t: TFunction): string {
    return error instanceof ApiError && isKnown(error.code) ? t(`errors.${error.code}`) : t("common.genericError");
}
