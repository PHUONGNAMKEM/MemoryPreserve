import { Menu, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { NavLink } from "react-router";
import { useDismiss } from "../../hooks/useDismiss";
import { buttonStyles } from "../ui/button.styles";
import type { NavItem } from "./nav.items";

/** Menu điều hướng trên màn hình hẹp, nơi header không đủ chỗ cho các link */
export function MobileNav({ items }: { items: readonly NavItem[] }) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const menuId = useId();
    useDismiss(containerRef, open, () => setOpen(false));

    return (
        <div ref={containerRef} className="relative md:hidden">
            <button
                type="button"
                onClick={() => setOpen(value => !value)}
                aria-expanded={open}
                aria-controls={menuId}
                aria-label={t(open ? "nav.closeMenu" : "nav.openMenu")}
                className={buttonStyles.icon}
            >
                {open ? <X aria-hidden="true" className="size-5" /> : <Menu aria-hidden="true" className="size-5" />}
            </button>
            {open ? (
                <nav
                    id={menuId}
                    aria-label={t("nav.label")}
                    className="absolute right-0 mt-2 w-52 rounded-xl border border-line bg-canvas p-2 shadow-xl"
                >
                    {items.map(item => (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            end={item.to === "/"}
                            onClick={() => setOpen(false)}
                            className={({ isActive }) =>
                                `block rounded-lg px-3 py-2.5 text-sm transition ${isActive ? "bg-surface-strong text-fg" : "text-fg-muted hover:bg-surface-strong hover:text-fg"}`
                            }
                        >
                            {t(item.label)}
                        </NavLink>
                    ))}
                </nav>
            ) : null}
        </div>
    );
}
