import { bulkFrameSchema, createMemorySchema, listMemoriesSchema, onThisDaySchema, updateMemorySchema } from "@memory/shared";
import { Router } from "express";
import type { Db } from "../../lib/db";
import type { StorageDriver } from "../media/storage";
import { currentAuth, requireUser } from "../session/session.middleware";
import {
    createMemory,
    destroyMemory,
    getMemory,
    listMemories,
    listYears,
    moveToTrash,
    onThisDay,
    restoreMemory,
    setFrames,
    updateMemory,
} from "./memory.service";

/** /api/memories: mọi truy vấn lọc theo user của phiên. Kỷ niệm của người khác trả 404 như không tồn tại. */
export function memoryRoutes({ db, storage }: { db: Db; storage: StorageDriver }) {
    const router = Router();
    router.use(requireUser);

    router.get("/", async (req, res) => {
        res.json(await listMemories(db, currentAuth(req).user.id, listMemoriesSchema.parse(req.query)));
    });

    router.post("/", async (req, res) => {
        res.status(201).json(await createMemory(db, currentAuth(req).user.id, createMemorySchema.parse(req.body)));
    });

    // Các đường dẫn cố định phải đứng trước "/:id"
    router.get("/years", async (req, res) => {
        res.json({ years: await listYears(db, currentAuth(req).user.id) });
    });

    // Client gửi ngày của mình: "hôm nay" tính theo múi giờ người dùng, không theo máy chủ
    router.get("/on-this-day", async (req, res) => {
        const { date } = onThisDaySchema.parse(req.query);
        res.json({ items: await onThisDay(db, currentAuth(req).user.id, date) });
    });

    router.patch("/frame", async (req, res) => {
        await setFrames(db, currentAuth(req).user.id, bulkFrameSchema.parse(req.body));
        res.status(204).end();
    });

    router.get("/:id", async (req, res) => {
        res.json(await getMemory(db, currentAuth(req).user.id, req.params.id));
    });

    router.patch("/:id", async (req, res) => {
        res.json(await updateMemory(db, currentAuth(req).user.id, req.params.id, updateMemorySchema.parse(req.body)));
    });

    router.delete("/:id", async (req, res) => {
        await moveToTrash(db, currentAuth(req).user.id, req.params.id);
        res.status(204).end();
    });

    router.post("/:id/restore", async (req, res) => {
        await restoreMemory(db, currentAuth(req).user.id, req.params.id);
        res.status(204).end();
    });

    router.delete("/:id/permanent", async (req, res) => {
        await destroyMemory(db, storage, currentAuth(req).user.id, req.params.id);
        res.status(204).end();
    });

    return router;
}
