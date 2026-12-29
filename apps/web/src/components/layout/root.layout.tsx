import { useTranslation } from "react-i18next";
import { Outlet, ScrollRestoration } from "react-router";
import { useMe } from "../../features/auth/auth.api";
import { useApplyAccountPreferences } from "../../features/auth/usePreferences";
import { AnnouncementBar } from "../../features/site/announcement.bar";
import { useTheme } from "../../features/theme/theme.context";
import { StarfieldBackground } from "../sky/starfield.background";
import { SiteFooter } from "./site.footer";
import { SiteHeader } from "./site.header";

/** Khung chung của mọi trang. Không đặt nền đặc ở đây: trời sao nằm phía sau (skill night-sky-background). */
export function RootLayout() {
    const { t } = useTranslation();
    const { theme } = useTheme();
    const { data: me } = useMe();
    useApplyAccountPreferences();

    return (
        <div className="flex min-h-dvh flex-col">
            <a
                href="#main"
                className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-full focus:bg-canvas focus:px-4 focus:py-2 focus:text-fg"
            >
                {t("a11y.skipToContent")}
            </a>
            <AnnouncementBar />
            <SiteHeader />
            <main id="main" className="flex-1">
                <Outlet />
            </main>
            <SiteFooter />
            {/* "Giảm hiệu ứng" trong Cài đặt tắt trời sao chuyển động */}
            <StarfieldBackground active={theme === "night" && !me?.reduceMotion} />
            <ScrollRestoration />
        </div>
    );
}
