import { RotateCw, TriangleExclamationPoint } from "lucide-react";
import { useTranslation } from "react-i18next";
import { isRouteErrorResponse, useRouteError } from "react-router";
import { buttonStyles } from "../ui/button.styles";

/** Hiện khi một route ném lỗi lúc render hoặc tải dữ liệu, thay vì để trắng trang */
export function RouteError() {
    const { t } = useTranslation();
    const error = useRouteError();
    const status = isRouteErrorResponse(error) ? error.status : undefined;

    return (
        <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center px-4 text-center">
            <TriangleExclamationPoint aria-hidden="true" className="size-12 text-heart" />
            <h1 className="mt-6 text-2xl font-semibold">{t("error.title")}</h1>
            <p className="mt-2 text-fg-muted">{t("error.body")}</p>
            {status ? <p className="mt-1 text-sm text-fg-muted">HTTP {status}</p> : null}
            <button type="button" onClick={() => window.location.reload()} className={`${buttonStyles.primary} mt-8`}>
                <RotateCw aria-hidden="true" className="size-4" />
                {t("error.reload")}
            </button>
        </main>
    );
}
