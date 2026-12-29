import {
    albumItemsSchema,
    albumOrderSchema,
    createAlbumSchema,
    updateAlbumSchema,
    type AddAlbumItemsResponse,
    type AlbumsResponse,
} from "@memory/shared";
import { Router } from "express";
import type { Db } from "../../lib/db";
import { currentAuth, requireUser } from "../session/session.middleware";
import {
    addAlbumItems,
    createAlbum,
    deleteAlbum,
    getAlbum,
    listAlbums,
    removeAlbumItems,
    reorderAlbum,
    updateAlbum,
} from "./album.service";

/** /api/albums: album và kỷ niệm trong đó đều phải của user. Của người khác trả 404 như không tồn tại. */
export function albumRoutes({ db }: { db: Db }) {
    const router = Router();
    router.use(requireUser);

    router.get("/", async (req, res) => {
        res.json({ items: await listAlbums(db, currentAuth(req).user.id) } satisfies AlbumsResponse);
    });

    router.post("/", async (req, res) => {
        res.status(201).json(await createAlbum(db, currentAuth(req).user.id, createAlbumSchema.parse(req.body)));
    });

    router.get("/:id", async (req, res) => {
        res.json(await getAlbum(db, currentAuth(req).user.id, req.params.id));
    });

    router.patch("/:id", async (req, res) => {
        res.json(await updateAlbum(db, currentAuth(req).user.id, req.params.id, updateAlbumSchema.parse(req.body)));
    });

    router.delete("/:id", async (req, res) => {
        await deleteAlbum(db, currentAuth(req).user.id, req.params.id);
        res.status(204).end();
    });

    router.post("/:id/items", async (req, res) => {
        const { memoryIds } = albumItemsSchema.parse(req.body);
        const added = await addAlbumItems(db, currentAuth(req).user.id, req.params.id, memoryIds);
        res.json({ added } satisfies AddAlbumItemsResponse);
    });

    router.delete("/:id/items", async (req, res) => {
        const { memoryIds } = albumItemsSchema.parse(req.body);
        await removeAlbumItems(db, currentAuth(req).user.id, req.params.id, memoryIds);
        res.status(204).end();
    });

    router.put("/:id/order", async (req, res) => {
        const { memoryIds } = albumOrderSchema.parse(req.body);
        await reorderAlbum(db, currentAuth(req).user.id, req.params.id, memoryIds);
        res.status(204).end();
    });

    return router;
}
