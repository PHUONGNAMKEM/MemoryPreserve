import { FileText, HandHeart, LockKeyhole, ScrollText, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

export type InfoPageKind = "donate" | "rules" | "privacy" | "terms";

const ICONS: Record<InfoPageKind, LucideIcon> = {
    donate: HandHeart,
    rules: ScrollText,
    privacy: LockKeyhole,
    terms: FileText,
};

/** Trang thông tin tạm (Phase 0). Nội dung chính thức và mã QR donate làm ở Phase 4. */
export function InfoPage({ page }: { page: InfoPageKind }) {
    const { t } = useTranslation();
    const Icon = ICONS[page];
    const title = t(`pages.${page}.title`);
    useDocumentTitle(title);

    return (
        <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
            <Icon aria-hidden="true" className="size-10 text-accent" />
            <h1 className="mt-6 text-3xl font-bold tracking-tight">{title}</h1>
            <p className="mt-4 text-lg leading-relaxed text-fg-muted">{t(`pages.${page}.lead`)}</p>
            <p className="mt-8 rounded-2xl border border-dashed border-line bg-surface p-5 text-sm text-fg-muted">
                {t("common.draftNotice")}
            </p>
        </section>
    );
}
