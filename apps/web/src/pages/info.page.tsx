import { useTranslation } from "react-i18next";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

export type InfoPageKind = "donate" | "rules" | "privacy" | "terms" | "dataDeletion";

/** Trang thông tin tạm (Phase 0). Nội dung chính thức và mã QR donate làm ở Phase 4. */
export function InfoPage({ page }: { page: InfoPageKind }) {
    const { t } = useTranslation();
    const title = t(`pages.${page}.title`);
    useDocumentTitle(title);

    return (
        <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24">
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
            <p className="mt-4 text-lg leading-relaxed text-fg-muted">{t(`pages.${page}.lead`)}</p>
            <p className="mt-8 rounded-xl border border-dashed border-line bg-surface p-5 text-sm text-fg-muted">
                {t("common.draftNotice")}
            </p>
        </section>
    );
}
