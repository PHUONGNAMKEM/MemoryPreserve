import { Moon, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, NavLink } from "react-router";
import { useMe } from "../../features/auth/auth.api";
import { usePreferences } from "../../features/auth/usePreferences";
import { buttonStyles } from "../ui/button.styles";
import { AccountMenu } from "./account.menu";

const NAV_ITEMS = [
    { to: "/", label: "nav.home", end: true },
    { to: "/wall", label: "nav.wall", end: false, private: true },
    { to: "/albums", label: "nav.albums", end: false, private: true },
    { to: "/donate", label: "nav.donate", end: false },
    { to: "/rules", label: "nav.rules", end: false },
] as const;

export function SiteHeader() {
    const { t } = useTranslation();
    const { theme, locale, setTheme, setLocale } = usePreferences();
    const { data: me } = useMe();
    const navItems = NAV_ITEMS.filter(item => me || !("private" in item));
    const nextLanguage = locale === "en" ? "vi" : "en";
    const themeLabel = theme === "night" ? t("theme.toLight") : t("theme.toNight");

    return (
        <header className="sticky top-0 z-30 border-b border-line/60 bg-canvas/55 backdrop-blur-md">
            <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:gap-6 sm:px-6">
                {/* Logo chỉ là chữ, không icon, không gradient (D-026) */}
                <Link to="/" className="rounded-md text-xl font-semibold tracking-tight">
                    {t("brand.name")}
                </Link>

                <nav aria-label={t("nav.label")} className="hidden items-center gap-1 sm:flex">
                    {navItems.map(item => (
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
                    <button
                        type="button"
                        onClick={() => setTheme(theme === "night" ? "light" : "night")}
                        className={buttonStyles.icon}
                        aria-label={themeLabel}
                        title={themeLabel}
                    >
                        {theme === "night" ? <Sun aria-hidden="true" className="size-5" /> : <Moon aria-hidden="true" className="size-5" />}
                    </button>
                    <button
                        type="button"
                        onClick={() => setLocale(nextLanguage)}
                        className={buttonStyles.pill}
                        aria-label={t("language.switch")}
                        title={t("language.switch")}
                    >
                        {t("language.short")}
                    </button>
                    <AccountMenu />
                </div>
            </div>
        </header>
    );
}
