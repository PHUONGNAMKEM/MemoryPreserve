import { LIMITS } from "@memory/shared";
import type { RequestHandler } from "express";
import multer, { MulterError } from "multer";
import { HttpError } from "../../lib/http.error";

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: LIMITS.uploadMaxMB * 1024 * 1024, files: 1, fields: 5, fieldSize: 1000 },
}).single("image");

/** Nhận một ảnh trong trường `image` của form, giữ trong bộ nhớ (req.file) */
export const receiveImage: RequestHandler = (req, res, next) => {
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
