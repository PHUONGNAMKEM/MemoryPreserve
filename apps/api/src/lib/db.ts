import { PrismaClient } from "@prisma/client";

export type Db = PrismaClient;

/** Tạo kết nối Prisma từ URL đã kiểm trong env (không để Prisma tự đọc process.env) */
export function createDb(databaseUrl: string): Db {
    return new PrismaClient({ datasourceUrl: databaseUrl });
}
