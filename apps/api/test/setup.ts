import { afterAll, beforeEach } from "vitest";
import { resetDb, testDb } from "./helpers";

// Mỗi ca test bắt đầu với DB trống
beforeEach(async () => {
    await resetDb();
});

afterAll(async () => {
    await testDb.$disconnect();
});
