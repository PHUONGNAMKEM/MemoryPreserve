import { X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { buttonStyles } from "../../components/ui/button.styles";
import { useSite } from "./site.api";

const STORAGE_KEY = "memory.announcement";

function readDismissed() {
    try {
        return localStorage.getItem(STORAGE_KEY);
    } catch {
        return null;
    }
}

/** Thông báo chung ở đầu trang. Đóng rồi thì không hiện lại, cho tới khi admin đổi nội dung. */
export function AnnouncementBar() {
    const { t, i18n } = useTranslation();
    const { data } = useSite();
    const [dismissed, setDismissed] = useState(readDismissed);
    const announcement = data?.announcement;
    if (!announcement) return null;
    const version = JSON.stringify([announcement.vi, announcement.en]);
    if (dismissed === version) return null;

    function dismiss() {
        setDismissed(version);
        try {
            localStorage.setItem(STORAGE_KEY, version);
        } catch {
            // Trình duyệt chặn localStorage: lần sau thông báo hiện lại
        }
    }

    return (
        <aside aria-label={t("announcement.label")} className="border-b border-line bg-surface-strong">
            <div className="mx-auto flex max-w-6xl items-start gap-3 px-4 py-2 sm:px-6">
                <p className="flex-1 py-2 text-sm whitespace-pre-line">
                    {i18n.language === "en" && announcement.en ? announcement.en : announcement.vi}
                </p>
                <button type="button" onClick={dismiss} aria-label={t("announcement.dismiss")} className={buttonStyles.icon}>
                    <X aria-hidden="true" className="size-4" />
                </button>
            </div>
        </aside>
    );
}
