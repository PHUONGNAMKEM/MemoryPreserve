import { Languages, Moon, Sparkles, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, NavLink } from "react-router";
import { useTheme } from "../../features/theme/theme.context";
import { buttonStyles } from "../ui/button.styles";

const NAV_ITEMS = [
    { to: "/", label: "nav.home", end: true },
    { to: "/donate", label: "nav.donate", end: false },
    { to: "/rules", label: "nav.rules", end: false },
] as const;

export function SiteHeader() {
    const { t, i18n } = useTranslation();
    const { theme, toggleTheme } = useTheme();
    const nextLanguage = i18n.resolvedLanguage === "en" ? "vi" : "en";
    const themeLabel = theme === "night" ? t("theme.toLight") : t("theme.toNight");

    return (
        <header className="sticky top-0 z-30 border-b border-line/60 bg-canvas/55 backdrop-blur-md">
            <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:gap-6 sm:px-6">
                <Link to="/" className="flex items-center gap-2 rounded-full text-lg font-semibold tracking-tight">
                    <Sparkles aria-hidden="true" className="size-5 text-accent" />
                    {t("brand.name")}
                </Link>

                <nav aria-label={t("nav.label")} className="hidden items-center gap-1 sm:flex">
                    {NAV_ITEMS.map(item => (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            end={item.end}
                            className={({ isActive }) =>
                                `rounded-full px-3 py-1.5 text-sm transition ${isActive ? "bg-surface-strong text-fg" : "text-fg-muted hover:text-fg"}`
                            }
                        >
                            {t(item.label)}
                        </NavLink>
                    ))}
                </nav>

                <div className="ml-auto flex items-center gap-1">
                    <button type="button" onClick={toggleTheme} className={buttonStyles.icon} aria-label={themeLabel} title={themeLabel}>
                        {theme === "night" ? <Sun aria-hidden="true" className="size-5" /> : <Moon aria-hidden="true" className="size-5" />}
                    </button>
                    <button
                        type="button"
                        onClick={() => void i18n.changeLanguage(nextLanguage)}
                        className={buttonStyles.pill}
                        aria-label={t("language.switch")}
                        title={t("language.switch")}
                    >
                        <Languages aria-hidden="true" className="size-4" />
                        <span>{t("language.short")}</span>
                    </button>
                </div>
            </div>
        </header>
    );
}
