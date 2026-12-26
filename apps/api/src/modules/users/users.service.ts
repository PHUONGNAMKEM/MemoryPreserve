import { mediaUrl, type Me, type OAuthProvider, type UpdateMeInput } from "@memory/shared";
import type { Account, User } from "@prisma/client";
import { writeAudit } from "../../lib/audit";
import type { Db } from "../../lib/db";
import { HttpError } from "../../lib/http.error";
import { assertOwnTexture, readFrame, writeFrame } from "../frames/frame.service";
import { deleteMediaRows, quotaBytes } from "../media/media.service";

const PROVIDER_ID: Record<Account["provider"], OAuthProvider> = { GOOGLE: "google", GITHUB: "github" };
const PROVIDER_ENUM: Record<OAuthProvider, Account["provider"]> = { google: "GOOGLE", github: "GITHUB" };

async function toMe(db: Db, user: User): Promise<Me> {
    const [accounts, avatar, quota] = await Promise.all([
        db.account.findMany({ where: { userId: user.id }, select: { provider: true, email: true }, orderBy: { createdAt: "asc" } }),
        db.media.findFirst({ where: { ownerId: user.id, kind: "AVATAR" }, select: { id: true }, orderBy: { createdAt: "desc" } }),
        quotaBytes(db, user),
    ]);
    return {
        id: user.id,
        displayName: user.displayName,
        email: user.email,
        role: user.role,
        locale: user.locale,
        theme: user.theme,
        reduceMotion: user.reduceMotion,
        defaultFrame: readFrame(user.defaultFrame),
        accounts: accounts.map(account => ({ provider: PROVIDER_ID[account.provider], email: account.email })),
        avatarUrl: avatar ? mediaUrl(avatar.id, "lg") : null,
        storage: { usedBytes: Number(user.storageUsed), quotaBytes: quota },
        createdAt: user.createdAt.toISOString(),
    };
}

export async function getMe(db: Db, user: User): Promise<Me> {
    return toMe(db, user);
}

export async function updateMe(db: Db, userId: string, input: UpdateMeInput): Promise<Me> {
    const { defaultFrame, ...rest } = input;
    const user = await db.$transaction(async tx => {
        await assertOwnTexture(tx, userId, defaultFrame);
        return tx.user.update({
            where: { id: userId },
            data: { ...rest, ...(defaultFrame !== undefined && { defaultFrame: writeFrame(defaultFrame) }) },
        });
    });
    return toMe(db, user);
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
    return toMe(db, user);
}

/**
 * Xoá vĩnh viễn tài khoản cùng mọi kỷ niệm, ảnh, phiên và liên kết đăng nhập.
 * Trả về khoá các file ảnh đã vào hàng chờ xoá; nơi gọi xoá file sau khi trả lời người dùng.
 */
export async function deleteAccount(db: Db, userId: string): Promise<{ storageKeys: string[] }> {
    const storageKeys = await db.$transaction(async tx => {
        // Khoá user trước: ảnh đang tải lên dở phải chờ, rồi không ghi được DB nữa nên file của nó vẫn nằm trong hàng chờ xoá
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
        const media = await tx.media.findMany({ where: { ownerId: userId } });
        await deleteMediaRows(tx, media);
        await tx.user.delete({ where: { id: userId } }); // Memory, FrameTemplate, Account, Session xoá theo cascade
        return media.map(({ storageKey }) => storageKey);
    });
    // actorId null vì user không còn; chỉ giữ id để đối chiếu, không giữ email hay tên
    await writeAudit(db, { actorId: null, action: "user.delete", targetType: "user", targetId: userId });
    return { storageKeys };
}
