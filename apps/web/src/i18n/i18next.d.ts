import "i18next";
import type viCommon from "./locales/vi/common.json";

// Khoá dịch có kiểu: gõ sai khoá trong t("...") là lỗi typecheck. Tiếng Việt là bản gốc.
declare module "i18next" {
    interface CustomTypeOptions {
        defaultNS: "common";
        resources: {
            common: typeof viCommon;
        };
    }
}
