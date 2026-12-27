import { updateSiteSettingsSchema } from "@memory/shared";
import { Router } from "express";
import type { Env } from "../../config/env";
import type { Db } from "../../lib/db";
import { HttpError } from "../../lib/http.error";
import { receiveImage } from "../media/receive.image";
import type { StorageDriver } from "../media/storage";
import { currentAuth, requireAdmin } from "../session/session.middleware";
import { getAdminSettings, getSiteInfo, replaceDonateQr, updateSettings } from "./settings.service";

/** GET /api/site: phần cài đặt ai cũng xem được */
export function siteRoutes({ db }: { db: Db }) {
    const router = Router();
    router.get("/", async (_req, res) => {
        res.json(await getSiteInfo(db));
    });
    return router;
}

/** /api/admin: chỉ admin, người khác nhận 404. Không route nào ở đây đọc kỷ niệm hay ảnh riêng của người dùng. */
export function adminRoutes({ env, db, storage }: { env: Env; db: Db; storage: StorageDriver }) {
    const router = Router();
    router.use(requireAdmin(env));

    router.get("/settings", async (_req, res) => {
        res.json(await getAdminSettings(db));
    });

    router.patch("/settings", async (req, res) => {
        res.json(await updateSettings(db, currentAuth(req).user.id, updateSiteSettingsSchema.parse(req.body)));
    });

    router.put("/donate-qr", receiveImage, async (req, res) => {
        if (!req.file) throw new HttpError(400, "BAD_IMAGE", "Missing image");
        res.json(await replaceDonateQr(db, storage, currentAuth(req).user, req.file.buffer));
    });

    router.delete("/donate-qr", async (req, res) => {
        res.json(await replaceDonateQr(db, storage, currentAuth(req).user, null));
    });
    return router;
}
