import type { RequestHandler } from "express";
import { HttpError } from "../lib/http.error";

/** Header bảo mật cho mọi phản hồi của API. nginx thêm HSTS và CSP của trang web ở production. */
export const securityHeaders: RequestHandler = (_req, res, next) => {
    res.set({
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "no-referrer",
        "Cross-Origin-Opener-Policy": "same-origin",
    });
    next();
};

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Chống CSRF: request ghi (POST/PUT/PATCH/DELETE) phải mang header Origin đúng bằng origin của web app.
 * Trình duyệt luôn gửi Origin với các request này; kết hợp thêm cookie SameSite=Lax.
 */
export function checkOrigin(allowedOrigin: string): RequestHandler {
    return (req, _res, next) => {
        if (SAFE_METHODS.has(req.method) || req.get("origin") === allowedOrigin) {
            next();
            return;
        }
        next(new HttpError(403, "BAD_ORIGIN", "Origin not allowed"));
    };
}
