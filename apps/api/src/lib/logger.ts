import pino, { type Logger } from "pino";
import type { LogLevel } from "../config/env";

/** Log dạng JSON (journald trên VPS đọc được). Cookie và token không bao giờ được ghi ra log. */
export function createLogger(level: LogLevel): Logger {
    return pino({
        level,
        base: { service: "memory-api" },
        timestamp: pino.stdTimeFunctions.isoTime,
        redact: {
            paths: ["req.headers.cookie", "req.headers.authorization", 'res.headers["set-cookie"]'],
            censor: "[redacted]",
        },
    });
}
