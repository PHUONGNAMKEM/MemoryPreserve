import { useTranslation } from "react-i18next";

/** Chỗ chờ khi mã của một trang đang tải */
export function PageLoading() {
    const { t } = useTranslation();
    return (
        <p role="status" className="mx-auto max-w-5xl px-4 py-16 text-fg-muted sm:px-6">
            {t("common.loading")}
        </p>
    );
}
