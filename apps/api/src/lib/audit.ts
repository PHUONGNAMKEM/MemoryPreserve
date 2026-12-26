import type { Prisma } from "@prisma/client";
import type { Db } from "./db";

export type AuditEntry = {
    actorId: string | null;
    action: string;
    targetType: string;
    targetId?: string | null;
    details?: Prisma.InputJsonValue;
};

/** Ghi nhật ký thao tác quan trọng (đăng nhập, đổi quyền, xoá tài khoản). Không ghi token hay secret. */
export async function writeAudit(db: Pick<Db, "auditLog">, entry: AuditEntry) {
    await db.auditLog.create({
        data: {
            actorId: entry.actorId,
            action: entry.action,
            targetType: entry.targetType,
            targetId: entry.targetId ?? null,
            details: entry.details,
        },
    });
}
