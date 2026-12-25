import { Heart } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

const SECONDARY_LINKS = [
    { to: "/rules", label: "nav.rules" },
    { to: "/privacy", label: "nav.privacy" },
    { to: "/terms", label: "nav.terms" },
] as const;

export function SiteFooter() {
    const { t } = useTranslation();
    const year = new Date().getFullYear();

    return (
        <footer className="border-t border-line/60">
            <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-fg-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <p>{t("footer.copyright", { year })}</p>
                <nav aria-label={t("footer.label")} className="flex flex-wrap items-center gap-x-5 gap-y-2">
                    <Link to="/donate" className="inline-flex items-center gap-1.5 font-medium text-heart hover:underline">
                        <Heart aria-hidden="true" className="size-4" />
                        {t("nav.donate")}
                    </Link>
                    {SECONDARY_LINKS.map(link => (
                        <Link key={link.to} to={link.to} className="transition hover:text-fg">
                            {t(link.label)}
                        </Link>
                    ))}
                </nav>
            </div>
        </footer>
    );
}
