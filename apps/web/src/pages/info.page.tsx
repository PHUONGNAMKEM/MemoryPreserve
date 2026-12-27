import { LIMITS, POLICY } from "@memory/shared";
import { useTranslation } from "react-i18next";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import enLegal from "../i18n/locales/en/legal.json";
import viLegal from "../i18n/locales/vi/legal.json";
import { formatDate } from "../lib/date";

export type InfoPageKind = "rules" | "privacy" | "terms" | "dataDeletion";

/** Chuỗi = một đoạn văn; mảng = danh sách gạch đầu dòng */
type LegalSection = { heading: string; blocks: (string | string[])[] };
const LEGAL: Record<"vi" | "en", Record<InfoPageKind, LegalSection[]>> = { vi: viLegal, en: enLegal };

/** Sửa nội dung trong legal.json thì đổi ngày này */
const UPDATED = "2026-12-27";

/** Con số lấy từ hằng số chung, để chữ không lệch với việc hệ thống thật sự làm */
const VALUES: Record<string, number> = {
    ...POLICY,
    trashDays: LIMITS.trashRetentionDays,
    orphanHours: LIMITS.orphanMediaHours,
    uploadMax: LIMITS.uploadMaxMB,
};
const fill = (text: string) => text.replace(/{{(\w+)}}/g, (raw, key: string) => String(VALUES[key] ?? raw));

/** Quy tắc, Quyền riêng tư, Điều khoản, Xoá dữ liệu */
export function InfoPage({ page }: { page: InfoPageKind }) {
    const { t, i18n } = useTranslation();
    const locale = i18n.language === "en" ? "en" : "vi";
    const title = t(`pages.${page}.title`);
    useDocumentTitle(title, t(`pages.${page}.lead`));

    return (
        <article className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24">
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
            <p className="mt-4 text-lg leading-relaxed text-fg-muted">{t(`pages.${page}.lead`)}</p>
            <p className="mt-3 text-sm text-fg-muted">{t("pages.updated", { date: formatDate(UPDATED, locale) })}</p>
            {LEGAL[locale][page].map(({ heading, blocks }) => (
                <section key={heading} className="mt-10 border-t border-line pt-6">
                    <h2 className="text-xl font-semibold">{heading}</h2>
                    {blocks.map((block, index) =>
                        typeof block === "string" ? (
                            <p key={index} className="mt-3 leading-relaxed">
                                {fill(block)}
                            </p>
                        ) : (
                            <ul key={index} className="mt-3 list-disc space-y-2 pl-5 leading-relaxed marker:text-fg-muted">
                                {block.map(item => (
                                    <li key={item}>{fill(item)}</li>
                                ))}
                            </ul>
                        ),
                    )}
                </section>
            ))}
        </article>
    );
}
