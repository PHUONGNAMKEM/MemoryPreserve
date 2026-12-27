import { useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useLocation } from "react-router";
import { PageLoading } from "../../components/layout/page.loading";
import { errorText } from "../../lib/error.text";
import { useMe } from "./auth.api";

type RequireAuthProps = {
    children: ReactNode;
    /** Tải trước mã của trang, với trang tách khỏi gói chính */
    preload?: () => Promise<unknown>;
};

/** Bọc trang cần đăng nhập: chưa đăng nhập thì chuyển tới /login, kèm đường quay lại */
export function RequireAuth({ children, preload }: RequireAuthProps) {
    const { t } = useTranslation();
    const { data: me, isPending, isLoadingError, error } = useMe();
    const location = useLocation();
    useEffect(() => {
        preload?.().catch(() => {}); // lỗi mạng thì lúc vẽ trang sẽ thử lại và báo
    }, [preload]);

    if (isPending) return <PageLoading />;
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
