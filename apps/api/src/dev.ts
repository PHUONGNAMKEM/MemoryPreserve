/**
 * Điểm vào của `npm run dev`, không có trong bản build.
 * App coi thiếu NODE_ENV là production (D-021), nên ở máy dev file này đặt NODE_ENV=development
 * khi apps/api/.env không ghi gì. Có ghi thì giữ nguyên giá trị trong .env.
 */
import { config as loadDotenv } from "dotenv";

loadDotenv({ quiet: true });
process.env.NODE_ENV ??= "development";

await import("./server");
