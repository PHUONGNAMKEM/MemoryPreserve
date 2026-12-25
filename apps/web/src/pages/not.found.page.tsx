import { ArrowLeft, Compass } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { buttonStyles } from "../components/ui/button.styles";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

export function NotFoundPage() {
    const { t } = useTranslation();
    useDocumentTitle(t("notFound.title"));

    return (
        <section className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
            <Compass aria-hidden="true" className="size-12 text-accent" strokeWidth={1.5} />
            <p className="mt-6 text-6xl font-bold text-gradient">404</p>
            <h1 className="mt-4 text-2xl font-semibold">{t("notFound.title")}</h1>
            <p className="mt-2 text-fg-muted">{t("notFound.body")}</p>
            <Link to="/" className={`${buttonStyles.primary} mt-8`}>
                <ArrowLeft aria-hidden="true" className="size-4" />
                {t("notFound.action")}
            </Link>
        </section>
    );
}
