import type { Me, OAuthProvider, UpdateMeInput } from "@memory/shared";
import type { Account, User } from "@prisma/client";
import { writeAudit } from "../../lib/audit";
import type { Db } from "../../lib/db";
import { HttpError } from "../../lib/http.error";

const PROVIDER_ID: Record<Account["provider"], OAuthProvider> = { GOOGLE: "google", GITHUB: "github" };
const PROVIDER_ENUM: Record<OAuthProvider, Account["provider"]> = { google: "GOOGLE", github: "GITHUB" };

export function toMe(user: User, accounts: Pick<Account, "provider" | "email">[]): Me {
    return {
        id: user.id,
        displayName: user.displayName,
        email: user.email,
        role: user.role,
        locale: user.locale,
        theme: user.theme,
        reduceMotion: user.reduceMotion,
        accounts: accounts.map(account => ({ provider: PROVIDER_ID[account.provider], email: account.email })),
        createdAt: user.createdAt.toISOString(),
    };
}

async function accountsOf(db: Db, userId: string) {
    return db.account.findMany({ where: { userId }, select: { provider: true, email: true }, orderBy: { createdAt: "asc" } });
}

export async function getMe(db: Db, user: User): Promise<Me> {
    return toMe(user, await accountsOf(db, user.id));
}

export async function updateMe(db: Db, userId: string, input: UpdateMeInput): Promise<Me> {
    const user = await db.user.update({ where: { id: userId }, data: input });
    return toMe(user, await accountsOf(db, userId));
}

/** Gỡ liên kết một nhà cung cấp. Phải còn ít nhất một tài khoản liên kết để còn đăng nhập được. */
export async function unlinkAccount(db: Db, userId: string, provider: OAuthProvider): Promise<Me> {
    const accounts = await db.account.findMany({ where: { userId } });
    const target = accounts.find(account => account.provider === PROVIDER_ENUM[provider]);
    if (!target) throw new HttpError(404, "NOT_FOUND", "Account not linked");
    if (accounts.length <= 1) throw new HttpError(409, "LAST_ACCOUNT", "Cannot unlink the last sign-in method");
    await db.account.delete({ where: { id: target.id } });
    await writeAudit(db, { actorId: userId, action: "account.unlink", targetType: "user", targetId: userId, details: { provider } });
    const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
    return toMe(user, await accountsOf(db, userId));
}

/**
 * Phần dọn dữ liệu của từng module khi xoá tài khoản (ảnh trên Cloudinary, kỷ niệm...).
 * Module đăng ký ở đây; Phase 1 chỉ có dữ liệu nằm trong DB và được xoá dây chuyền (cascade).
 */
export type AccountCleanup = (db: Db, userId: string) => Promise<void>;
const cleanups: AccountCleanup[] = [];
export function registerAccountCleanup(cleanup: AccountCleanup) {
    cleanups.push(cleanup);
}

/** Xoá vĩnh viễn tài khoản: dọn dữ liệu các module, rồi xoá User (Account, Session xoá theo cascade) */
export async function deleteAccount(db: Db, userId: string) {
    for (const cleanup of cleanups) await cleanup(db, userId);
    await db.user.delete({ where: { id: userId } });
    // actorId null vì user không còn; chỉ giữ id để đối chiếu, không giữ email hay tên
    await writeAudit(db, { actorId: null, action: "user.delete", targetType: "user", targetId: userId });
}
