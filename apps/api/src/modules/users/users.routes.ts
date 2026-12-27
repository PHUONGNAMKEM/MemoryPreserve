import { Readable } from "node:stream";
import { deleteMeSchema, OAUTH_PROVIDERS, updateMeSchema } from "@memory/shared";
import { Router } from "express";
import { z } from "zod";
import type { Env } from "../../config/env";
import type { Db } from "../../lib/db";
import { sendStream } from "../../lib/send.stream";
import { flushStorageDeletions } from "../media/media.service";
import type { StorageDriver } from "../media/storage";
import { clearSessionCookie, currentAuth, requireUser } from "../session/session.middleware";
import { exportData } from "./export.service";
import { deleteAccount, getMe, unlinkAccount, updateMe } from "./users.service";

/** /api/me: mọi thao tác chỉ dùng user lấy từ phiên, không bao giờ nhận userId từ client (chống IDOR) */
export function usersRoutes({ env, db, storage }: { env: Env; db: Db; storage: StorageDriver }) {
    const router = Router();
    router.use(requireUser);

    router.get("/", async (req, res) => {
        res.json(await getMe(db, currentAuth(req).user));
    });

    router.get("/export", async (req, res) => {
        const chunks = exportData(db, currentAuth(req).user);
        const first = await chunks.next();
        res.type("json").write(first.value);
        // Đứt giữa chừng thì trình duyệt báo lỗi mạng và người dùng bấm tải lại
        const error = await sendStream(Readable.from(chunks), res);
        if (error) req.log.error({ err: error }, "Data export interrupted");
    });

    router.patch("/", async (req, res) => {
        const input = updateMeSchema.parse(req.body);
        res.json(await updateMe(db, currentAuth(req).user.id, input));
    });

    router.delete("/", async (req, res) => {
        deleteMeSchema.parse(req.body);
        const { storageKeys } = await deleteAccount(db, currentAuth(req).user.id);
        clearSessionCookie(res, env);
        res.status(204).end();
        // Có thể tới hàng trăm file: không bắt người dùng chờ. File nào lỗi thì job dọn thử lại.
        flushStorageDeletions(db, storage, { keys: storageKeys }).catch((error: unknown) => {
            req.log.error({ err: error }, "Storage cleanup after account deletion failed");
        });
    });

    router.delete("/accounts/:provider", async (req, res) => {
        const provider = z.enum(OAUTH_PROVIDERS).parse(req.params.provider);
        res.json(await unlinkAccount(db, currentAuth(req).user.id, provider));
    });

    return router;
}
