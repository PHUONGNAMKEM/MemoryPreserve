import { useEffect } from "react";
import { useTranslation } from "react-i18next";

/** Đặt tiêu đề tab dạng "<title> · Memory" (đổi theo ngôn ngữ) */
export function useDocumentTitle(title: string) {
    const { t } = useTranslation();
    const brand = t("brand.name");

    useEffect(() => {
        document.title = title ? `${title} · ${brand}` : brand;
    }, [title, brand]);
}
