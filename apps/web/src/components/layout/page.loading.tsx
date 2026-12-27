import { useTranslation } from "react-i18next";

/** Chỗ chờ khi một trang đang tải. Cao bằng màn hình để chân trang không hiện lên rồi bị đẩy xuống. */
export function PageLoading() {
    const { t } = useTranslation();
    return (
        <p role="status" className="mx-auto min-h-dvh max-w-5xl px-4 py-16 text-fg-muted sm:px-6">
            {t("common.loading")}
        </p>
    );
}
