import { z } from "zod";
import { frameConfigSchema, type FrameConfig } from "../frames/config";
import { LOCALES, THEMES, type Locale, type Theme } from "../constants";

/** Nhà cung cấp đăng nhập (D-005: chỉ Google và GitHub). Viết thường trong URL: /api/auth/google/start */
export const OAUTH_PROVIDERS = ["google", "github"] as const;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];

export const DISPLAY_NAME_MAX = 50;

const displayName = z
    .string()
    .trim()
    .min(1)
    .max(DISPLAY_NAME_MAX)
    // Không nhận ký tự điều khiển (xuống dòng, tab...) trong tên hiển thị
    .regex(/^[^\p{Cc}]+$/u);

/** PATCH /api/me: chỉ những trường người dùng được tự sửa */
export const updateMeSchema = z
    .object({
        displayName: displayName.optional(),
        locale: z.enum(LOCALES).optional(),
        theme: z.enum(THEMES).optional(),
        reduceMotion: z.boolean().optional(),
        /** null = về khung mặc định của Memory */
        defaultFrame: frameConfigSchema.nullable().optional(),
    })
    .strict();
export type UpdateMeInput = z.infer<typeof updateMeSchema>;

/** DELETE /api/me: client phải gửi xác nhận tường minh */
export const deleteMeSchema = z.object({ confirm: z.literal("DELETE") });

/** POST /api/auth/dev-login (chỉ có ở máy dev) */
export const devLoginSchema = z.object({
    email: z.email().max(191),
    displayName: displayName.optional(),
});
export type DevLoginInput = z.infer<typeof devLoginSchema>;

export type Me = {
    id: string;
    displayName: string;
    email: string | null;
    role: "USER" | "ADMIN";
    locale: Locale;
    theme: Theme;
    reduceMotion: boolean;
    /** Khung điền sẵn cho kỷ niệm mới */
    defaultFrame: FrameConfig | null;
    accounts: { provider: OAuthProvider; email: string | null }[];
    /** Ảnh đại diện lấy từ Google/GitHub, phục vụ qua /media */
    avatarUrl: string | null;
    storage: { usedBytes: number; quotaBytes: number };
    createdAt: string;
};

export type AuthProvidersResponse = {
    providers: OAuthProvider[];
    devLogin: boolean;
};

/** Mã lỗi đăng nhập gắn vào /login?error=... */
export const LOGIN_ERRORS = ["cancelled", "provider", "banned"] as const;
export type LoginError = (typeof LOGIN_ERRORS)[number];

/** Mã lỗi liên kết tài khoản gắn vào /settings?error=... */
export const LINK_ERRORS = ["cancelled", "provider", "account_in_use", "already_linked"] as const;
export type LinkError = (typeof LINK_ERRORS)[number];
