import {
    createFrameTemplateSchema,
    updateFrameTemplateSchema,
    type FrameTemplatesResponse,
    type FrameTexturesResponse,
} from "@memory/shared";
import { Router } from "express";
import type { Db } from "../../lib/db";
import type { StorageDriver } from "../media/storage";
import { currentAuth, requireUser } from "../session/session.middleware";
import { createTemplate, deleteTemplate, deleteTexture, listTemplates, listTextures, updateTemplate } from "./frame.service";

/** /api/frame-templates: mẫu khung tự lưu. Mẫu của người khác trả 404 như không tồn tại. */
export function frameTemplateRoutes({ db }: { db: Db }) {
    const router = Router();
    router.use(requireUser);

    router.get("/", async (req, res) => {
        res.json({ items: await listTemplates(db, currentAuth(req).user.id) } satisfies FrameTemplatesResponse);
    });

    router.post("/", async (req, res) => {
        res.status(201).json(await createTemplate(db, currentAuth(req).user.id, createFrameTemplateSchema.parse(req.body)));
    });

    router.patch("/:id", async (req, res) => {
        res.json(await updateTemplate(db, currentAuth(req).user.id, req.params.id, updateFrameTemplateSchema.parse(req.body)));
    });

    router.delete("/:id", async (req, res) => {
        await deleteTemplate(db, currentAuth(req).user.id, req.params.id);
        res.status(204).end();
    });
    return router;
}

/** /api/frame-textures: thư viện hoa văn. Tải lên bằng POST /api/media với kind=FRAME_TEXTURE. */
export function frameTextureRoutes({ db, storage }: { db: Db; storage: StorageDriver }) {
    const router = Router();
    router.use(requireUser);

    router.get("/", async (req, res) => {
        res.json({ items: await listTextures(db, currentAuth(req).user.id) } satisfies FrameTexturesResponse);
    });

    router.delete("/:id", async (req, res) => {
        await deleteTexture(db, storage, currentAuth(req).user.id, req.params.id);
        res.status(204).end();
    });
    return router;
}
