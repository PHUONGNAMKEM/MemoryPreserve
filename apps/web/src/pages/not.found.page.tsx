import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { buttonStyles } from "../components/ui/button.styles";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

export function NotFoundPage() {
    const { t } = useTranslation();
    useDocumentTitle(t("notFound.title"));

    return (
        <section className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
            <p className="text-7xl font-semibold tracking-tight text-fg-muted">404</p>
            <h1 className="mt-4 text-2xl font-semibold">{t("notFound.title")}</h1>
            <p className="mt-2 text-fg-muted">{t("notFound.body")}</p>
            <Link to="/" className={`${buttonStyles.primary} mt-8`}>
                {t("notFound.action")}
            </Link>
        </section>
    );
}
