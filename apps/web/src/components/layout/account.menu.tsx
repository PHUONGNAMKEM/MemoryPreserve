import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { useLogout, useMe } from "../../features/auth/auth.api";
import { buttonStyles } from "../ui/button.styles";

/** Chữ cái đầu của tên (đúng cả chữ có dấu như "Đ", "Ă") */
function initialOf(name: string) {
    return ([...name.trim()][0] ?? "?").toLocaleUpperCase("vi");
}

const MENU_LINKS = [
    { to: "/wall", label: "nav.wall" },
    { to: "/albums", label: "nav.albums" },
    { to: "/trash", label: "nav.trash" },
    { to: "/settings", label: "nav.settings" },
] as const;

const ADMIN_LINK = { to: "/admin", label: "nav.admin" } as const;

/** Góc phải header: "Đăng nhập" khi chưa đăng nhập, ảnh đại diện (hoặc chữ cái đầu) + menu khi đã đăng nhập */
export function AccountMenu() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { data: me, isPending } = useMe();
    const logout = useLogout();
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const menuId = useId();

    // Đóng khi bấm ra ngoài hoặc nhấn Escape
    useEffect(() => {
        if (!open) return;
        const onPointer = (event: PointerEvent) => {
            if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
        };
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") setOpen(false);
        };
        document.addEventListener("pointerdown", onPointer);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("pointerdown", onPointer);
            document.removeEventListener("keydown", onKey);
        };
    }, [open]);

    // Đang hỏi API thì chưa vẽ gì, tránh nháy "Đăng nhập" với người đã đăng nhập
    if (isPending) return <span className="w-10" aria-hidden="true" />;

    if (!me) {
        return (
            <Link to="/login" className={buttonStyles.pill}>
                {t("nav.login")}
            </Link>
        );
    }

    return (
        <div ref={containerRef} className="relative">
            <button
                type="button"
                onClick={() => setOpen(value => !value)}
                aria-expanded={open}
                aria-controls={menuId}
                aria-label={t("nav.accountMenu", { name: me.displayName })}
                className="ml-1 inline-flex size-9 items-center justify-center overflow-hidden rounded-full bg-surface-strong text-sm font-semibold text-fg transition hover:bg-line"
            >
                {me.avatarUrl ? <img src={me.avatarUrl} alt="" className="size-full object-cover" /> : initialOf(me.displayName)}
            </button>
            {open ? (
                <div id={menuId} className="absolute right-0 mt-2 w-60 rounded-xl border border-line bg-canvas p-2 shadow-xl">
                    <div className="px-3 py-2">
                        <p className="truncate text-sm font-semibold">{me.displayName}</p>
                        {me.email ? <p className="truncate text-xs text-fg-muted">{me.email}</p> : null}
                    </div>
                    <div className="my-1 border-t border-line" />
                    {[...MENU_LINKS, ...(me.role === "ADMIN" ? [ADMIN_LINK] : [])].map(link => (
                        <Link
                            key={link.to}
                            to={link.to}
                            onClick={() => setOpen(false)}
                            className="block rounded-lg px-3 py-2 text-sm text-fg-muted transition hover:bg-surface-strong hover:text-fg"
                        >
                            {t(link.label)}
                        </Link>
                    ))}
                    <button
                        type="button"
                        disabled={logout.isPending}
                        onClick={() =>
                            logout.mutate(undefined, {
                                onSuccess: () => {
                                    setOpen(false);
                                    void navigate("/");
                                },
                            })
                        }
                        className="block w-full rounded-lg px-3 py-2 text-left text-sm text-fg-muted transition hover:bg-surface-strong hover:text-fg"
                    >
                        {t("nav.logout")}
                    </button>
                </div>
            ) : null}
        </div>
    );
}
