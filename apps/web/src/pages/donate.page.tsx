import { mediaUrl, type SiteInfo } from "@memory/shared";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { buttonStyles } from "../components/ui/button.styles";
import { useSite } from "../features/site/site.api";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { errorText } from "../lib/error.text";

export function DonatePage() {
    const { t } = useTranslation();
    useDocumentTitle(t("donate.title"), t("donate.lead"));
    const { data, isPending, error, refetch } = useSite();

    return (
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24">
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t("donate.title")}</h1>
            <p className="mt-4 text-lg leading-relaxed text-fg-muted">{t("donate.lead")}</p>
            {data?.donate ? (
                <Transfer donate={data.donate} />
            ) : isPending ? (
                <p role="status" className="mt-10 text-fg-muted">
                    {t("common.loading")}
                </p>
            ) : error && !data ? (
                <div role="alert" className="mt-10">
                    <p>{errorText(error, t)}</p>
                    <button type="button" className={`${buttonStyles.secondary} mt-4`} onClick={() => void refetch()}>
                        {t("common.retry")}
                    </button>
                </div>
            ) : (
                <p className="mt-10 border-t border-line pt-6">{t("donate.empty")}</p>
            )}
        </div>
    );
}

function Transfer({ donate }: { donate: NonNullable<SiteInfo["donate"]> }) {
    const { t, i18n } = useTranslation();
    const { qr, bank, accountNo, holder } = donate;
    const message = (i18n.language === "en" && donate.message.en) || donate.message.vi;
    const [copied, setCopied] = useState<"yes" | "failed" | null>(null);

    function copy() {
        // Ứng dụng ngân hàng không nhận số có dấu cách
        Promise.resolve()
            .then(() => navigator.clipboard.writeText(accountNo.replace(/\s/g, "")))
            .then(
                () => setCopied("yes"),
                () => setCopied("failed"),
            );
    }

    return (
        <div className="mt-10 border-t border-line pt-8">
            {message ? <p className="mb-8 leading-relaxed whitespace-pre-line">{message}</p> : null}
            <div className="flex flex-col gap-8 sm:flex-row">
                {qr ? (
                    // Nền trắng quanh mã để quét được cả khi trang đang ở giao diện tối
                    <img
                        src={mediaUrl(qr.id, "lg")}
                        alt={t("donate.qrAlt")}
                        width={qr.width}
                        height={qr.height}
                        className="h-auto w-full max-w-72 self-start rounded-lg border border-line bg-white p-3"
                    />
                ) : null}
                <dl className="min-w-0 flex-1 space-y-5">
                    {bank ? <Row label={t("donate.bank")}>{bank}</Row> : null}
                    {accountNo ? (
                        <Row label={t("donate.accountNo")}>
                            <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
                                <span className="text-xl font-semibold break-all tabular-nums">{accountNo}</span>
                                <button type="button" className={buttonStyles.secondary} onClick={copy}>
                                    {t("donate.copy")}
                                </button>
                            </span>
                            <span role="status" className="mt-1 block min-h-5 text-sm text-fg-muted">
                                {copied === "yes" ? t("donate.copied") : copied === "failed" ? t("donate.copyFailed") : ""}
                            </span>
                        </Row>
                    ) : null}
                    {holder ? <Row label={t("donate.holder")}>{holder}</Row> : null}
                </dl>
            </div>
        </div>
    );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div>
            <dt className="text-sm text-fg-muted">{label}</dt>
            <dd className="mt-1">{children}</dd>
        </div>
    );
}
