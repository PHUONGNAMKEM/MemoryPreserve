export type NavItem = {
    to: string;
    label: "nav.home" | "nav.wall" | "nav.albums" | "nav.donate" | "nav.rules";
    /** Chỉ hiện khi đã đăng nhập */
    private?: true;
};

export const NAV_ITEMS: readonly NavItem[] = [
    { to: "/", label: "nav.home" },
    { to: "/wall", label: "nav.wall", private: true },
    { to: "/albums", label: "nav.albums", private: true },
    { to: "/donate", label: "nav.donate" },
    { to: "/rules", label: "nav.rules" },
];
