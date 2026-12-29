import {
    contactHref,
    DEFAULT_SITE_SETTINGS,
    siteSettingsSchema,
    type AdminSettings,
    type MediaInfo,
    type SiteInfo,
    type SiteSettings,
} from "@memory/shared";
import type { User } from "@prisma/client";
import { writeAudit } from "../../lib/audit";
import type { Db } from "../../lib/db";
import { deleteMediaRows, flushStorageDeletions, storeSystemImage, toMediaInfo } from "../media/media.service";
import type { StorageDriver } from "../media/storage";

type Reader = Pick<Db, "setting" | "media">;
type SettingKey = keyof SiteSettings;

const KEYS = Object.keys(siteSettingsSchema.shape) as SettingKey[];
const QR_KEY = "donateQr";

/** Phần chưa đặt, hoặc giá trị cũ không còn hợp lệ, thì dùng mặc định */
async function readSettings(db: Reader): Promise<SiteSettings> {
    const rows = await db.setting.findMany({ where: { key: { in: KEYS } } });
    const settings: Record<string, unknown> = { ...DEFAULT_SITE_SETTINGS };
    for (const { key, value } of rows) {
        const parsed = siteSettingsSchema.shape[key as SettingKey].safeParse(value);
        if (parsed.success) settings[key] = parsed.data;
    }
    return settings as SiteSettings;
}

/** Ảnh có thể đã mất theo tài khoản admin tải nó lên */
async function readQr(db: Reader): Promise<MediaInfo | null> {
    const id = (await db.setting.findUnique({ where: { key: QR_KEY } }))?.value;
    if (typeof id !== "string") return null;
    const media = await db.media.findFirst({ where: { id, kind: "SYSTEM" } });
    return media && toMediaInfo(media);
}

export async function getAdminSettings(db: Reader): Promise<AdminSettings> {
    return { ...(await readSettings(db)), donateQr: await readQr(db) };
}

export async function getSiteInfo(db: Reader): Promise<SiteInfo> {
    const { donate, contact, announcement, donateQr } = await getAdminSettings(db);
    return {
        donate: donateQr || donate.accountNo ? { ...donate, qr: donateQr } : null,
        contact: contactHref(contact),
        announcement: announcement.enabled ? { vi: announcement.vi, en: announcement.en } : null,
    };
}

/** Chỉ ghi phần thật sự đổi; nhật ký giữ cả giá trị cũ để biết ai đã đổi số tài khoản thành gì */
export async function updateSettings(db: Db, actorId: string, input: Partial<SiteSettings>): Promise<AdminSettings> {
    return db.$transaction(async tx => {
        const current = await readSettings(tx);
        for (const key of KEYS) {
            const [from, to] = [current[key], input[key]];
            if (to === undefined || JSON.stringify(from) === JSON.stringify(to)) continue;
            await tx.setting.upsert({ where: { key }, create: { key, value: to }, update: { value: to } });
            await writeAudit(tx, { actorId, action: "settings.update", targetType: "setting", targetId: key, details: { from, to } });
        }
        return getAdminSettings(tx);
    });
}

/** Thay hoặc gỡ (`file` = null) mã QR ủng hộ, có hiệu lực ngay. Ảnh cũ bị xoá. */
export async function replaceDonateQr(db: Db, storage: StorageDriver, admin: User, file: Buffer | null): Promise<AdminSettings> {
    const image = file && (await storeSystemImage(db, storage, admin.id, file));
    const stale = await db.$transaction(async tx => {
        if (image) {
            await tx.setting.upsert({ where: { key: QR_KEY }, create: { key: QR_KEY, value: image.id }, update: { value: image.id } });
        } else {
            await tx.setting.deleteMany({ where: { key: QR_KEY } });
        }
        const old = await tx.media.findMany({ where: { kind: "SYSTEM", ...(image && { id: { not: image.id } }) } });
        await deleteMediaRows(tx, old);
        await writeAudit(tx, {
            actorId: admin.id,
            action: "settings.update",
            targetType: "setting",
            targetId: QR_KEY,
            details: { mediaId: image?.id ?? null },
        });
        return old;
    });
    await flushStorageDeletions(db, storage, { keys: stale.map(({ storageKey }) => storageKey) });
    return getAdminSettings(db);
}
