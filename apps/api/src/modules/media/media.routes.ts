import { pipeline } from "node:stream/promises";
import { LIMITS, MEDIA_VARIANTS, UPLOAD_KINDS } from "@memory/shared";
import { Router, type RequestHandler } from "express";
import multer, { MulterError } from "multer";
import { z } from "zod";
import type { Db } from "../../lib/db";
import { HttpError } from "../../lib/http.error";
import { createRateLimiter } from "../../lib/rate.limiter";
import { currentAuth, requireUser } from "../session/session.middleware";
import { uploadMedia } from "./media.service";
import type { StorageDriver } from "./storage";

type Deps = { db: Db; storage: StorageDriver };

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: LIMITS.uploadMaxMB * 1024 * 1024, files: 1, fields: 5, fieldSize: 1000 },
}).single("image");

const receiveImage: RequestHandler = (req, res, next) => {
    void upload(req, res, (error: unknown) => {
        if (error instanceof MulterError && error.code === "LIMIT_FILE_SIZE") {
            next(new HttpError(413, "FILE_TOO_LARGE", `Image must be at most ${LIMITS.uploadMaxMB} MB`));
        } else if (error) {
            next(new HttpError(400, "BAD_IMAGE", "Malformed upload"));
        } else {
            next();
        }
    });
};

const uploadBody = z.object({ kind: z.enum(UPLOAD_KINDS) });

/** POST /api/media: tải một ảnh lên (multipart: image, kind) */
export function mediaUploadRoutes({ db, storage }: Deps) {
    const router = Router();
    const limiter = createRateLimiter({ limit: LIMITS.uploadBurst, windowMs: LIMITS.uploadWindowMinutes * 60_000 });

    const limitUploads: RequestHandler = (req, res, next) => {
        const wait = limiter.take(currentAuth(req).user.id);
        if (wait > 0) {
            res.set("Retry-After", String(wait));
            throw new HttpError(429, "RATE_LIMITED", "Too many uploads, try again later");
        }
        next();
    };

    router.post("/", requireUser, limitUploads, receiveImage, async (req, res) => {
        const { kind } = uploadBody.parse(req.body ?? {});
        if (!req.file) throw new HttpError(400, "BAD_IMAGE", "Missing image");
        res.status(201).json(await uploadMedia(db, storage, currentAuth(req).user, kind, req.file.buffer));
    });
    return router;
}

/**
 * GET /media/:id/:variant: chỉ chủ ảnh xem được. Mọi trường hợp khác đều là 404 giống nhau,
 * để người ngoài không dò được ảnh nào có thật.
 */
export function mediaFileRoutes({ db, storage }: Deps) {
    const router = Router();

    router.get("/:id/:variant", async (req, res) => {
        const notFound = () => new HttpError(404, "NOT_FOUND", "Not found");
        const variant = z.enum(MEDIA_VARIANTS).safeParse(req.params.variant);
        if (!req.auth || !variant.success) throw notFound();
        const media = await db.media.findFirst({
            where: { id: req.params.id, ownerId: req.auth.user.id },
            select: { id: true, storageKey: true },
        });
        if (!media) throw notFound();

        // Trình duyệt được giữ bản sao nhưng phải hỏi lại mỗi lần: đăng xuất rồi thì không mở được nữa.
        // Hỏi lại chỉ tốn một phản hồi 304, không gọi tới storage.
        res.set({ "Cache-Control": "private, no-cache", ETag: `"${media.id}-${variant.data}"` });
        if (req.fresh) {
            res.status(304).end();
            return;
        }

        const abort = new AbortController();
        res.once("close", () => abort.abort());
        let file;
        try {
            file = await storage.open(media.storageKey, variant.data, abort.signal);
        } catch (error) {
            if (abort.signal.aborted) return;
            req.log.error({ err: error, mediaId: media.id }, "Storage read failed");
        }
        if (!file) {
            res.removeHeader("ETag");
            res.set("Cache-Control", "no-store");
            throw file === null ? notFound() : new HttpError(502, "STORAGE_UNAVAILABLE", "Image storage is unavailable");
        }

        res.set({ "Content-Type": "image/webp", "Cross-Origin-Resource-Policy": "same-origin" });
        if (file.length) res.set("Content-Length", String(file.length));
        try {
            await pipeline(file.body, res);
        } catch (error) {
            // Đã gửi một phần nên chỉ còn cách ngắt kết nối. Người dùng đóng tab giữa chừng thì không phải lỗi.
            if (!abort.signal.aborted) req.log.warn({ err: error, mediaId: media.id }, "Image stream interrupted");
            res.destroy();
        }
    });
    return router;
}
