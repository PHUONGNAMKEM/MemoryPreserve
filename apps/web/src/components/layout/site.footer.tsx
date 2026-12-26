import { contactHref } from "@memory/shared";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useSite } from "../../features/site/site.api";

const LINKS = [
    { to: "/donate", label: "nav.donate" },
    { to: "/rules", label: "nav.rules" },
    { to: "/privacy", label: "nav.privacy" },
    { to: "/terms", label: "nav.terms" },
    { to: "/data-deletion", label: "nav.dataDeletion" },
] as const;

export function SiteFooter() {
    const { t } = useTranslation();
    const { data: site } = useSite();
    const contact = site?.contact && contactHref(site.contact);
    const year = new Date().getFullYear();

    return (
        <footer className="border-t border-line/60">
            <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-fg-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <p>{t("footer.copyright", { year })}</p>
                <nav aria-label={t("footer.label")} className="flex flex-wrap items-center gap-x-5 gap-y-2">
                    {LINKS.map(link => (
                        <Link key={link.to} to={link.to} className="transition hover:text-fg">
                            {t(link.label)}
                        </Link>
                    ))}
                    {contact ? (
                        <a href={contact} rel="noreferrer" className="transition hover:text-fg">
                            {t("nav.contact")}
                        </a>
                    ) : null}
                </nav>
            </div>
        </footer>
    );
}
