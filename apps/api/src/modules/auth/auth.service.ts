import { DISPLAY_NAME_MAX } from "@memory/shared";
import type { Provider, User } from "@prisma/client";
import type { Env } from "../../config/env";
import { writeAudit } from "../../lib/audit";
import type { Db } from "../../lib/db";
import type { OAuthProfile } from "./auth.providers";

const PROVIDER_ENUM: Record<OAuthProfile["provider"], Provider> = { google: "GOOGLE", github: "GITHUB" };

export type SignInResult = { status: "ok"; user: User } | { status: "banned" };

/** Tên từ nhà cung cấp: bỏ ký tự điều khiển, cắt còn 50 ký tự */
export function cleanDisplayName(value: string, fallback: string): string {
    const cleaned = value
        .replace(/\p{Cc}/gu, " ")
        .replace(/\s+/g, " ")
        .trim();
    return [...(cleaned || fallback)].slice(0, DISPLAY_NAME_MAX).join("");
}

function normalizeEmail(email: string | null): string | null {
    const trimmed = email?.trim().toLowerCase();
    return trimmed ? trimmed : null;
}

/** Đồng bộ quyền theo ADMIN_EMAILS mỗi lần đăng nhập: có trong danh sách thì ADMIN, bị bỏ ra thì về USER */
async function syncRole(db: Db, env: Env, user: User): Promise<User> {
    const shouldBeAdmin = user.email !== null && env.adminEmails.includes(user.email);
    const role = shouldBeAdmin ? "ADMIN" : "USER";
    if (user.role === role) return user;
    const updated = await db.user.update({ where: { id: user.id }, data: { role } });
    await writeAudit(db, { actorId: null, action: "user.role_sync", targetType: "user", targetId: user.id, details: { role } });
    return updated;
}

/**
 * Tìm hoặc tạo user từ hồ sơ OAuth.
 * Chỉ tự liên kết vào user có sẵn khi email từ nhà cung cấp đã xác minh và trùng User.email
 * (User.email cũng chỉ chứa email đã xác minh), để kẻ gian không chiếm tài khoản bằng email giả.
 */
export async function signInWithProfile(db: Db, env: Env, profile: OAuthProfile): Promise<SignInResult> {
    const provider = PROVIDER_ENUM[profile.provider];
    const email = normalizeEmail(profile.email);
    const verifiedEmail = profile.emailVerified ? email : null;

    const account = await db.account.findUnique({
        where: { provider_providerAccountId: { provider, providerAccountId: profile.providerAccountId } },
        include: { user: true },
    });

    let user: User;
    let created = false;
    if (account) {
        await db.account.update({ where: { id: account.id }, data: { email, emailVerified: profile.emailVerified } });
        user = account.user;
        // User chưa có email (lần đầu email chưa xác minh) thì bổ sung khi đã xác minh và chưa ai dùng
        if (user.email === null && verifiedEmail && !(await db.user.findUnique({ where: { email: verifiedEmail } }))) {
            user = await db.user.update({ where: { id: user.id }, data: { email: verifiedEmail } });
        }
    } else {
        const existing = verifiedEmail ? await db.user.findUnique({ where: { email: verifiedEmail } }) : null;
        const linkable = existing && !(await db.account.findFirst({ where: { userId: existing.id, provider } })) ? existing : null;
        const accountData = { provider, providerAccountId: profile.providerAccountId, email, emailVerified: profile.emailVerified };
        if (linkable) {
            await db.account.create({ data: { ...accountData, userId: linkable.id } });
            user = linkable;
        } else {
            user = await db.user.create({
                data: {
                    displayName: cleanDisplayName(profile.displayName, "Memory user"),
                    // Email đã thuộc user khác (cùng provider khác tài khoản) thì không gán, tránh trùng unique
                    email: verifiedEmail && !existing ? verifiedEmail : null,
                    accounts: { create: accountData },
                },
            });
            created = true;
        }
    }

    if (user.status === "BANNED") return { status: "banned" };
    user = await syncRole(db, env, user);
    await writeAudit(db, {
        actorId: user.id,
        action: created ? "auth.signup" : "auth.login",
        targetType: "user",
        targetId: user.id,
        details: { provider: profile.provider },
    });
    return { status: "ok", user };
}

/** Đăng nhập nhanh ở máy dev (không qua nhà cung cấp). Route gọi hàm này chỉ tồn tại khi NODE_ENV=development. */
export async function signInDev(db: Db, env: Env, input: { email: string; displayName?: string }): Promise<SignInResult> {
    const email = input.email.trim().toLowerCase();
    const existing = await db.user.findUnique({ where: { email } });
    const user =
        existing ??
        (await db.user.create({ data: { email, displayName: cleanDisplayName(input.displayName ?? "", email.split("@")[0] ?? "Dev") } }));
    if (user.status === "BANNED") return { status: "banned" };
    const synced = await syncRole(db, env, user);
    await writeAudit(db, { actorId: synced.id, action: "auth.dev_login", targetType: "user", targetId: synced.id });
    return { status: "ok", user: synced };
}

export type LinkResult = { linked: OAuthProfile["provider"] } | { error: "account_in_use" | "already_linked" };

/**
 * Gắn thêm nhà cung cấp vào user đang đăng nhập (trang Cài đặt → Liên kết).
 * Không bao giờ chuyển tài khoản nhà cung cấp đang thuộc user khác sang.
 */
export async function linkProfile(db: Db, userId: string, profile: OAuthProfile): Promise<LinkResult> {
    const provider = PROVIDER_ENUM[profile.provider];
    const owner = await db.account.findUnique({
        where: { provider_providerAccountId: { provider, providerAccountId: profile.providerAccountId } },
    });
    if (owner) return owner.userId === userId ? { linked: profile.provider } : { error: "account_in_use" };
    if (await db.account.findFirst({ where: { userId, provider } })) return { error: "already_linked" };

    const email = normalizeEmail(profile.email);
    await db.account.create({
        data: { userId, provider, providerAccountId: profile.providerAccountId, email, emailVerified: profile.emailVerified },
    });
    // User chưa có email thì bổ sung email đã xác minh (nếu chưa ai dùng)
    const verifiedEmail = profile.emailVerified ? email : null;
    const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
    if (user.email === null && verifiedEmail && !(await db.user.findUnique({ where: { email: verifiedEmail } }))) {
        await db.user.update({ where: { id: userId }, data: { email: verifiedEmail } });
    }
    await writeAudit(db, {
        actorId: userId,
        action: "account.link",
        targetType: "user",
        targetId: userId,
        details: { provider: profile.provider },
    });
    return { linked: profile.provider };
}
