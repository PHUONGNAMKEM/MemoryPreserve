import type { Locale, Theme } from "@memory/shared";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/theme.context";
import { useMe, useUpdateMe } from "./auth.api";

/**
 * Đổi ngôn ngữ / theme: áp ngay trên máy, và nếu đã đăng nhập thì lưu vào tài khoản
 * để lần sau (máy khác) mở ra vẫn đúng lựa chọn.
 */
export function usePreferences() {
    const { i18n } = useTranslation();
    const { theme, setTheme } = useTheme();
    const { data: me } = useMe();
    const updateMe = useUpdateMe();

    return {
        locale: (i18n.resolvedLanguage === "en" ? "en" : "vi") as Locale,
        theme,
        setLocale(locale: Locale) {
            void i18n.changeLanguage(locale);
            if (me && me.locale !== locale) updateMe.mutate({ locale });
        },
        setTheme(next: Theme) {
            setTheme(next);
            if (me && me.theme !== next) updateMe.mutate({ theme: next });
        },
    };
}

/** Khi đăng nhập xong (hoặc đổi tài khoản): áp ngôn ngữ và theme đã lưu trong tài khoản, mỗi user một lần */
export function useApplyAccountPreferences() {
    const { i18n } = useTranslation();
    const { setTheme } = useTheme();
    const { data: me } = useMe();
    const appliedFor = useRef<string | null>(null);

    useEffect(() => {
        if (!me || appliedFor.current === me.id) return;
        appliedFor.current = me.id;
        if (i18n.resolvedLanguage !== me.locale) void i18n.changeLanguage(me.locale);
        setTheme(me.theme);
    }, [me, i18n, setTheme]);

    // frames.css dựa vào đây để tắt chuyển động của khung
    const reduceMotion = me?.reduceMotion ?? false;
    useEffect(() => {
        document.documentElement.toggleAttribute("data-reduce-motion", reduceMotion);
    }, [reduceMotion]);
}
