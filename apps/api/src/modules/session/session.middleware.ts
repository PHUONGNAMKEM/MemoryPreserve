import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { User } from "@prisma/client";
import type { Env } from "../../config/env";
import { readCookie } from "../../lib/cookies";
import type { Db } from "../../lib/db";
import { HttpError } from "../../lib/http.error";
import { sessionCookieName, sessionCookieOptions, validateSession } from "./session.service";

export type AuthContext = { sessionId: string; user: User };

declare global {
    // eslint-disable-next-line @typescript-eslint/no-namespace -- cách mở rộng kiểu Request của Express
    namespace Express {
        interface Request {
            /** Có khi request mang cookie phiên hợp lệ (gắn bởi loadSession) */
            auth?: AuthContext;
        }
    }
}

export function clearSessionCookie(res: Response, env: Env) {
    const { maxAge: _maxAge, ...options } = sessionCookieOptions(env);
    res.clearCookie(sessionCookieName(env), options);
}

/** Đọc cookie phiên, gắn req.auth nếu hợp lệ. Cookie hỏng hoặc hết hạn thì xoá cookie, không báo lỗi. */
export function loadSession(env: Env, db: Db): RequestHandler {
    const cookieName = sessionCookieName(env);
    return async (req, res, next) => {
        const token = readCookie(req, cookieName);
        if (!token) {
            next();
            return;
        }
        const session = await validateSession(db, token);
        if (session) {
            req.auth = session;
        } else {
            clearSessionCookie(res, env);
        }
        next();
    };
}

export function currentAuth(req: Request): AuthContext {
    if (!req.auth) throw new HttpError(401, "UNAUTHORIZED", "Sign in required");
    return req.auth;
}

export const requireUser: RequestHandler = (req: Request, _res: Response, next: NextFunction) => {
    currentAuth(req);
    next();
};

/** Khách và người thường đều nhận 404, như thể trang quản trị không tồn tại */
export const requireAdmin: RequestHandler = (req, _res, next) => {
    if (req.auth?.user.role !== "ADMIN") throw new HttpError(404, "NOT_FOUND", "Not found");
    next();
};
