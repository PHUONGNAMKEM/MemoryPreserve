import { APP_NAME } from "@memory/shared";
import { config as loadDotenv } from "dotenv";
import { createApp } from "./app";
import { loadEnv } from "./config/env";
import { createDb } from "./lib/db";
import { createLogger } from "./lib/logger";
import { deleteExpiredSessions } from "./modules/session/session.service";

// Trên VPS, systemd nạp biến từ /etc/memory/memory.env; file .env chỉ dùng ở máy dev
loadDotenv({ quiet: true });

const env = loadEnv(process.env);
const logger = createLogger(env.logLevel);
const db = createDb(env.databaseUrl);
await db.$connect();

const app = createApp({ env, logger, db });
logger.info({ providers: Object.keys(env.oauth), devLogin: env.nodeEnv === "development" }, "Auth providers");

const server = app.listen(env.port, env.host, error => {
    if (error) {
        logger.fatal({ err: error }, "Cannot start server");
        process.exit(1);
    }
    logger.info({ host: env.host, port: env.port, nodeEnv: env.nodeEnv }, `${APP_NAME} API listening`);
});

// Dọn phiên hết hạn mỗi 6 giờ
const SESSION_SWEEP_MS = 6 * 60 * 60 * 1000;
const sweep = setInterval(() => {
    deleteExpiredSessions(db)
        .then(count => count > 0 && logger.info({ count }, "Expired sessions removed"))
        .catch((error: unknown) => logger.error({ err: error }, "Session sweep failed"));
}, SESSION_SWEEP_MS);
sweep.unref();

let shuttingDown = false;

function shutdown(signal: NodeJS.Signals) {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "Shutting down");
    clearInterval(sweep);
    server.close(() => {
        void db.$disconnect().finally(() => process.exit(0));
    });
    // Kết nối treo quá 10 giây thì thoát luôn, để systemd khởi động lại kịp
    setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
