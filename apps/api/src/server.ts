import { APP_NAME } from "@memory/shared";
import { config as loadDotenv } from "dotenv";
import { createApp } from "./app";
import { loadEnv } from "./config/env";
import { createLogger } from "./lib/logger";

// Trên VPS, systemd nạp biến từ /etc/memory/memory.env; file .env chỉ dùng ở máy dev
loadDotenv({ quiet: true });

const env = loadEnv(process.env);
const logger = createLogger(env.logLevel);
const app = createApp({ env, logger });

const server = app.listen(env.port, env.host, error => {
    if (error) {
        logger.fatal({ err: error }, "Cannot start server");
        process.exit(1);
    }
    logger.info({ host: env.host, port: env.port, nodeEnv: env.nodeEnv }, `${APP_NAME} API listening`);
});

let shuttingDown = false;

function shutdown(signal: NodeJS.Signals) {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "Shutting down");
    server.close(() => process.exit(0));
    // Kết nối treo quá 10 giây thì thoát luôn, để systemd khởi động lại kịp
    setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
