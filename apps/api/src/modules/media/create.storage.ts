import path from "node:path";
import type { Env } from "../../config/env";
import { createCloudinaryDriver } from "./cloudinary.driver";
import { createLocalDriver } from "./local.driver";
import type { StorageDriver } from "./storage";

/** Có cấu hình Cloudinary thì dùng, không thì lưu vào apps/api/.media-dev (chỉ ngoài production) */
export function createStorage(env: Env): StorageDriver {
    if (env.cloudinary) return createCloudinaryDriver(env.cloudinary);
    if (env.isProduction) throw new Error("Cloudinary is required in production");
    return createLocalDriver(path.resolve(".media-dev"));
}
