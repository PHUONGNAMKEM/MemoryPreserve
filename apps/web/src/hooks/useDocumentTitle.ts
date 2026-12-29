import { useEffect } from "react";
import { useTranslation } from "react-i18next";

/** Đặt tiêu đề tab dạng "<title> · Memory" và mô tả cho máy tìm kiếm (đổi theo ngôn ngữ) */
export function useDocumentTitle(title: string, description?: string) {
    const { t } = useTranslation();
    const brand = t("brand.name");
    const about = description ?? t("brand.description");

    useEffect(() => {
        document.title = title ? `${title} · ${brand}` : brand;
        document.querySelector('meta[name="description"]')?.setAttribute("content", about);
    }, [title, brand, about]);
}
