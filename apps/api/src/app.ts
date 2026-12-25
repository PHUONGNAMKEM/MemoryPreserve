import { randomUUID } from "node:crypto";
import express, { type ErrorRequestHandler, type RequestHandler } from "express";
import type { Logger } from "pino";
import { pinoHttp } from "pino-http";
import { ZodError } from "zod";
import type { Env } from "./config/env";
import { HttpError } from "./lib/http.error";
import { checkOrigin, securityHeaders } from "./middleware/security";

export type AppDeps = {
    env: Env;
    logger: Logger;
};

const HEALTH_PATHS = new Set(["/health", "/api/health"]);

/** Lỗi của express.json() (body-parser): đổi sang mã lỗi ổn định cho client */
const BODY_ERRORS: Record<string, { status: number; code: string; message: string }> = {
    "entity.parse.failed": { status: 400, code: "BAD_JSON", message: "Malformed JSON body" },
    "entity.too.large": { status: 413, code: "PAYLOAD_TOO_LARGE", message: "Request body too large" },
    "encoding.unsupported": { status: 415, code: "UNSUPPORTED_ENCODING", message: "Unsupported content encoding" },
    "charset.unsupported": { status: 415, code: "UNSUPPORTED_CHARSET", message: "Unsupported charset" },
};

function bodyError(error: unknown) {
    if (typeof error !== "object" || error === null || !("type" in error) || typeof error.type !== "string") return undefined;
    return BODY_ERRORS[error.type];
}

const health: RequestHandler = (_req, res) => {
    res.json({ status: "ok" });
};

const notFound: RequestHandler = (_req, _res, next) => {
    next(new HttpError(404, "NOT_FOUND", "Not found"));
};

const errorHandler: ErrorRequestHandler = (error: unknown, req, res, next) => {
    if (res.headersSent) {
        next(error);
        return;
    }
    if (error instanceof HttpError) {
        res.status(error.status).json({ message: error.message, code: error.code });
        return;
    }
    if (error instanceof ZodError) {
        const issues = error.issues.map(issue => ({ path: issue.path.map(String).join("."), message: issue.message }));
        res.status(400).json({ message: "Invalid input", code: "BAD_INPUT", issues });
        return;
    }
    const known = bodyError(error);
    if (known) {
        res.status(known.status).json({ message: known.message, code: known.code });
        return;
    }
    req.log.error({ err: error }, "Unhandled error");
    res.status(500).json({ message: "Internal server error", code: "INTERNAL" });
};

/** Tạo app Express. Không đọc process.env: mọi cấu hình đi qua `env` để test dễ dựng. */
export function createApp({ env, logger }: AppDeps) {
    const app = express();
    app.set("trust proxy", 1); // chạy sau nginx: lấy IP thật từ X-Forwarded-For (đúng 1 tầng proxy)
    app.disable("x-powered-by");

    app.use(
        pinoHttp({
            logger,
            genReqId: () => randomUUID(),
            autoLogging: { ignore: req => HEALTH_PATHS.has(req.url ?? "") },
            customLogLevel: (_req, res, error) => {
                if (error || res.statusCode >= 500) return "error";
                return res.statusCode >= 400 ? "warn" : "info";
            },
        }),
    );
    app.use(securityHeaders);

    // Cho nginx/systemd kiểm tra nội bộ (127.0.0.1:3003/health)
    app.get("/health", health);

    const api = express.Router();
    api.use((_req, res, next) => {
        res.set("Cache-Control", "no-store");
        next();
    });
    api.use(checkOrigin(env.appOrigin));
    api.use(express.json({ limit: "1mb" }));
    api.get("/health", health);
    app.use("/api", api);

    app.use(notFound);
    app.use(errorHandler);
    return app;
}
