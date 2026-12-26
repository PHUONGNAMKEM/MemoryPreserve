import { deleteMeSchema, OAUTH_PROVIDERS, updateMeSchema } from "@memory/shared";
import { Router } from "express";
import { z } from "zod";
import type { Env } from "../../config/env";
import type { Db } from "../../lib/db";
import { clearSessionCookie, currentAuth, requireUser } from "../session/session.middleware";
import { deleteAccount, getMe, unlinkAccount, updateMe } from "./users.service";

/** /api/me: mọi thao tác chỉ dùng user lấy từ phiên, không bao giờ nhận userId từ client (chống IDOR) */
export function usersRoutes({ env, db }: { env: Env; db: Db }) {
    const router = Router();
    router.use(requireUser);

    router.get("/", async (req, res) => {
        res.json(await getMe(db, currentAuth(req).user));
    });

    router.patch("/", async (req, res) => {
        const input = updateMeSchema.parse(req.body);
        res.json(await updateMe(db, currentAuth(req).user.id, input));
    });

    router.delete("/", async (req, res) => {
        deleteMeSchema.parse(req.body);
        await deleteAccount(db, currentAuth(req).user.id);
        clearSessionCookie(res, env);
        res.status(204).end();
    });

    router.delete("/accounts/:provider", async (req, res) => {
        const provider = z.enum(OAUTH_PROVIDERS).parse(req.params.provider);
        res.json(await unlinkAccount(db, currentAuth(req).user.id, provider));
    });

    return router;
}
