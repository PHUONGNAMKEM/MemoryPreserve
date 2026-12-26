import pino, { type DestinationStream, type Logger } from "pino";
import type { LogLevel } from "../config/env";

/** Log dạng JSON (journald trên VPS đọc được). Cookie và token không bao giờ được ghi ra log. */
export function createLogger(level: LogLevel, destination?: DestinationStream): Logger {
    const options = {
        level,
        base: { service: "memory-api" },
        timestamp: pino.stdTimeFunctions.isoTime,
        redact: {
            paths: ["req.headers.cookie", "req.headers.authorization", 'res.headers["set-cookie"]'],
            censor: "[redacted]",
        },
    };
    return destination ? pino(options, destination) : pino(options);
}

/**
 * Phần request được ghi vào log. Bỏ query và header: `?q=` là chữ người dùng tìm trong kỷ niệm riêng tư,
 * callback đăng nhập có `code` và `state`, còn `referer` chép lại cả hai.
 */
export function logRequest(req: { id?: unknown; method?: string; url?: string; remoteAddress?: string }) {
    return { id: req.id, method: req.method, path: req.url?.split("?")[0], remoteAddress: req.remoteAddress };
}
