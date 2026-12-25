import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import { assertTestDatabaseUrl, loadTestEnv, REQUIRED_COLLATION } from "./db.guard";

/** Chạy một lần trước toàn bộ test API: kiểm DB test, áp migration, kiểm collation (D-028) */
export default async function setup() {
    loadTestEnv();
    const url = assertTestDatabaseUrl(process.env.TEST_DATABASE_URL);

    const prismaCli = createRequire(import.meta.url).resolve("prisma/build/index.js");
    const apiDir = fileURLToPath(new URL("..", import.meta.url));
    try {
        execFileSync(process.execPath, [prismaCli, "migrate", "deploy"], {
            cwd: apiDir,
            env: { ...process.env, DATABASE_URL: url },
            stdio: "pipe",
        });
    } catch (error) {
        const output = error instanceof Error && "stdout" in error ? String((error as { stdout: unknown }).stdout) : "";
        throw new Error(`prisma migrate deploy failed on the test database\n${output}`, { cause: error });
    }

    const db = new PrismaClient({ datasourceUrl: url });
    try {
        const [schema] = await db.$queryRaw<{ collation: string }[]>`
            SELECT DEFAULT_COLLATION_NAME AS collation FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = DATABASE()`;
        if (schema?.collation !== REQUIRED_COLLATION) {
            throw new Error(`Test database collation is ${schema?.collation ?? "unknown"}, expected ${REQUIRED_COLLATION} (D-028)`);
        }
        const tables = await db.$queryRaw<{ name: string; collation: string }[]>`
            SELECT TABLE_NAME AS name, TABLE_COLLATION AS collation FROM information_schema.TABLES
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME <> '_prisma_migrations'`;
        if (!tables.some(table => table.name === "users")) throw new Error("Migrations were not applied to the test database");
        const wrong = tables.filter(table => table.collation !== REQUIRED_COLLATION);
        if (wrong.length > 0) {
            const list = wrong.map(table => `${table.name} (${table.collation})`).join(", ");
            throw new Error(`Tables with wrong collation: ${list}. Fix COLLATE in the migration SQL (L-004)`);
        }
    } finally {
        await db.$disconnect();
    }
}
