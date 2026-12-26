import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useLocation } from "react-router";
import { errorText } from "../../lib/error.text";
import { useMe } from "./auth.api";

/** Bọc trang cần đăng nhập: chưa đăng nhập thì chuyển tới /login, kèm đường quay lại */
export function RequireAuth({ children }: { children: ReactNode }) {
    const { t } = useTranslation();
    const { data: me, isPending, isLoadingError, error } = useMe();
    const location = useLocation();

    if (isPending) {
        return (
            <p className="mx-auto max-w-3xl px-4 py-16 text-fg-muted sm:px-6" aria-busy="true">
                {t("common.loading")}
            </p>
        );
    }
    // Chỉ khi chưa từng tải được: mạng chập chờn lúc tải lại nền không được làm mất form đang viết
    if (isLoadingError) {
        return (
            <p className="mx-auto max-w-3xl px-4 py-16 text-fg-muted sm:px-6" role="alert">
                {errorText(error, t)}
            </p>
        );
    }
    if (!me) {
        const redirect = encodeURIComponent(location.pathname + location.search);
        return <Navigate to={`/login?redirect=${redirect}`} replace />;
    }
    return children;
}
