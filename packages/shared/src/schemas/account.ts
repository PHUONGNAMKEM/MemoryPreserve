import { z } from "zod";
import { frameConfigSchema, type FrameConfig } from "../frames/config";
import { DISPLAY_NAME_MAX, LOCALES, THEMES, type Locale, type OAuthProvider, type Theme } from "../constants";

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
