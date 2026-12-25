import { DEFAULT_LOCALE, LOCALES, type Locale } from "@memory/shared";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import enCommon from "./locales/en/common.json";
import viCommon from "./locales/vi/common.json";

/** Khớp với public/theme-init.js */
export const LANGUAGE_STORAGE_KEY = "memory.lang";

export const resources = {
    vi: { common: viCommon },
    en: { common: enCommon },
} as const;

const isLocale = (value: unknown): value is Locale => typeof value === "string" && (LOCALES as readonly string[]).includes(value);

/** Mặc định tiếng Việt, không đoán theo ngôn ngữ trình duyệt (D-011); lựa chọn của người dùng được nhớ lại */
function readStoredLocale(): Locale {
    try {
        const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
        return isLocale(stored) ? stored : DEFAULT_LOCALE;
    } catch {
        return DEFAULT_LOCALE;
    }
}

i18n.on("languageChanged", language => {
    document.documentElement.lang = language;
    try {
        localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
        // Trình duyệt chặn localStorage: chỉ là không nhớ được lựa chọn
    }
});

void i18n.use(initReactI18next).init({
    resources,
    lng: readStoredLocale(),
    fallbackLng: DEFAULT_LOCALE,
    supportedLngs: [...LOCALES],
    defaultNS: "common",
    ns: ["common"],
    interpolation: { escapeValue: false }, // React đã tự escape
    initAsync: false, // tài nguyên nằm sẵn trong bundle: khởi tạo đồng bộ, lần vẽ đầu đã có chữ
});

export default i18n;
