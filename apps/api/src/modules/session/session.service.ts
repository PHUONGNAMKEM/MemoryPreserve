import { createHash, randomBytes } from "node:crypto";
import type { CookieOptions } from "express";
import { POLICY } from "@memory/shared";
import type { User } from "@prisma/client";
import type { Env } from "../../config/env";
import type { Db } from "../../lib/db";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Gia hạn trượt mỗi lần dùng */
export const SESSION_TTL_MS = POLICY.sessionDays * DAY_MS;
/** Chỉ ghi lại lastSeenAt/expiresAt tối đa 1 lần mỗi giờ để đỡ ghi DB */
const TOUCH_INTERVAL_MS = 60 * 60 * 1000;

export type SessionWithUser = { sessionId: string; user: User };

/** DB chỉ giữ sha256 của token: lộ bảng sessions cũng không dùng được để đăng nhập */
export function hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
}

/** Production dùng tiền tố __Host- (bắt buộc Secure, Path=/, không Domain). Máy dev chạy http nên dùng tên thường. */
export function sessionCookieName(env: Env): string {
    return env.isProduction ? "__Host-memory" : "memory_session";
}

export function sessionCookieOptions(env: Env): CookieOptions {
    return { httpOnly: true, secure: env.isProduction, sameSite: "lax", path: "/", maxAge: SESSION_TTL_MS };
}

export async function createSession(db: Db, userId: string, userAgent?: string): Promise<string> {
    const token = randomBytes(32).toString("base64url");
    await db.session.create({
        data: {
            id: hashToken(token),
            userId,
            expiresAt: new Date(Date.now() + SESSION_TTL_MS),
            userAgent: userAgent?.slice(0, 255) ?? null,
        },
    });
    return token;
}

/**
 * Trả về phiên hợp lệ kèm user, hoặc null. Phiên hết hạn hoặc user bị khoá thì bị xoá luôn.
 * `renewed` = vừa đẩy hạn trong DB, nơi gọi phải gửi lại cookie để trình duyệt cũng giữ thêm.
 */
export async function validateSession(
    db: Db,
    token: string,
    { renew = true }: { renew?: boolean } = {},
): Promise<(SessionWithUser & { renewed: boolean }) | null> {
    if (token.length > 128) return null;
    const id = hashToken(token);
    const session = await db.session.findUnique({ where: { id }, include: { user: true } });
    if (!session) return null;

    const now = Date.now();
    if (session.expiresAt.getTime() <= now) {
        await db.session.deleteMany({ where: { id } });
        return null;
    }
    if (session.user.status === "BANNED") {
        await db.session.deleteMany({ where: { userId: session.userId } });
        return null;
    }
    const renewed = renew && now - session.lastSeenAt.getTime() > TOUCH_INTERVAL_MS;
    if (renewed) {
        await db.session.update({
            where: { id },
            data: { lastSeenAt: new Date(now), expiresAt: new Date(now + SESSION_TTL_MS) },
        });
    }
    return { sessionId: id, user: session.user, renewed };
}

export async function deleteSession(db: Db, sessionId: string) {
    await db.session.deleteMany({ where: { id: sessionId } });
}

/** Job dọn phiên hết hạn (gọi định kỳ) */
export async function deleteExpiredSessions(db: Db) {
    const { count } = await db.session.deleteMany({ where: { expiresAt: { lte: new Date() } } });
    return count;
}
