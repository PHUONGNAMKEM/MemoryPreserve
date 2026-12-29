import {
    contactHref,
    LIMITS,
    mediaUrl,
    siteSettingsSchema,
    type AdminSettings,
    type SiteSettings,
    type UpdateSiteSettingsInput,
} from "@memory/shared";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { buttonStyles } from "../components/ui/button.styles";
import { ConfirmDialog } from "../components/ui/dialog";
import { inputStyles } from "../components/ui/input.styles";
import { Section } from "../components/ui/section";
import { useMe } from "../features/auth/auth.api";
import { useAdminSettings, useReplaceDonateQr, useUpdateSettings } from "../features/site/site.api";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { errorText } from "../lib/error.text";
import { ACCEPTED_IMAGES } from "../lib/image";
import { NotFoundPage } from "./not.found.page";

/** Người thường thấy trang 404, giống như API trả */
export function AdminPage() {
    const { data: me } = useMe();
    return me?.role === "ADMIN" ? <AdminSettingsPage /> : <NotFoundPage />;
}

function AdminSettingsPage() {
    const { t } = useTranslation();
    useDocumentTitle(t("admin.title"));
    const { data, error, refetch } = useAdminSettings();

    return (
        <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
            <h1 className="text-3xl font-semibold tracking-tight">{t("admin.title")}</h1>
            <p className="mt-2 text-fg-muted">{t("admin.lead")}</p>
            {data ? (
                <>
                    <DonateSection settings={data} />
                    <ContactSection settings={data} />
                    <AnnouncementSection settings={data} />
                    <QuotaSection settings={data} />
                </>
            ) : error ? (
                <div role="alert" className="mt-8">
                    <p>{errorText(error, t)}</p>
                    <button type="button" className={`${buttonStyles.secondary} mt-4`} onClick={() => void refetch()}>
                        {t("common.retry")}
                    </button>
                </div>
            ) : (
                <p role="status" className="mt-8 text-fg-muted">
                    {t("common.loading")}
                </p>
            )}
        </div>
    );
}

type SectionProps = { settings: AdminSettings };

type SaveFormProps = {
    input: UpdateSiteSettingsInput;
    changed: boolean;
    /** Lý do chưa lưu được, hiện ngay cạnh nút */
    problem?: string | false;
    children: ReactNode;
};

/** Mỗi mục lưu riêng: sửa thông báo không đụng tới số tài khoản đang gõ dở */
function SaveForm({ input, changed, problem, children }: SaveFormProps) {
    const { t } = useTranslation();
    const update = useUpdateSettings();

    function submit(event: FormEvent) {
        event.preventDefault();
        if (changed && !problem && !update.isPending) update.mutate(input);
    }

    const status = problem || (changed ? "" : update.isSuccess ? t("common.saved") : t("admin.unchanged"));
    return (
        <form onSubmit={submit} className="mt-4 space-y-4">
            {children}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <button type="submit" className={buttonStyles.primary} disabled={!changed || Boolean(problem) || update.isPending}>
                    {t(update.isPending ? "common.saving" : "common.save")}
                </button>
                <p role="status" className="text-sm text-fg-muted">
                    {status}
                </p>
            </div>
            {update.isError ? (
                <p role="alert" className="text-sm text-heart">
                    {errorText(update.error, t)}
                </p>
            ) : null}
        </form>
    );
}

type FieldProps = {
    label: string;
    hint?: string;
    value: string;
    onChange: (value: string) => void;
    max: number;
    rows?: number;
    lang?: string;
    inputMode?: "numeric" | "url";
};

function Field({ label, hint, value, onChange, max, rows, lang, inputMode }: FieldProps) {
    const id = useId();
    const shared = {
        id,
        value,
        lang,
        maxLength: max,
        "aria-describedby": hint ? `${id}-hint` : undefined,
        onChange: (event: { target: { value: string } }) => onChange(event.target.value),
        className: inputStyles,
    };
    return (
        <div>
            <label htmlFor={id} className="block text-sm text-fg-muted">
                {label}
            </label>
            <div className="mt-1">{rows ? <textarea {...shared} rows={rows} /> : <input {...shared} inputMode={inputMode} />}</div>
            {hint ? (
                <p id={`${id}-hint`} className="mt-1 text-sm text-fg-muted">
                    {hint}
                </p>
            ) : null}
        </div>
    );
}

/** So sau khi chuẩn hoá như server (bỏ khoảng trắng thừa), để lưu xong không còn bị coi là đang sửa */
function changedFrom<K extends keyof SiteSettings>(settings: SiteSettings, key: K, value: SiteSettings[K]): boolean {
    const parsed = siteSettingsSchema.shape[key].safeParse(value);
    return JSON.stringify(parsed.success ? parsed.data : value) !== JSON.stringify(settings[key]);
}

function DonateSection({ settings }: SectionProps) {
    const { t } = useTranslation();
    const [donate, setDonate] = useState(settings.donate);
    const set = (part: Partial<typeof donate>) => setDonate(current => ({ ...current, ...part }));
    const badAccount = !/^[0-9A-Za-z .-]*$/.test(donate.accountNo);

    return (
        <Section title={t("admin.donate.title")}>
            <p className="mt-1 text-sm text-fg-muted">{t("admin.donate.lead")}</p>
            <DonateQr qr={settings.donateQr} />
            <SaveForm
                input={{ donate }}
                changed={changedFrom(settings, "donate", donate)}
                problem={badAccount && t("admin.donate.badAccount")}
            >
                <Field label={t("donate.bank")} value={donate.bank} max={80} onChange={bank => set({ bank })} />
                <Field label={t("donate.accountNo")} value={donate.accountNo} max={34} onChange={accountNo => set({ accountNo })} />
                <Field label={t("donate.holder")} value={donate.holder} max={80} onChange={holder => set({ holder })} />
                <Field
                    label={t("admin.donate.messageVi")}
                    value={donate.message.vi}
                    max={LIMITS.donateMessageMax}
                    rows={3}
                    lang="vi"
                    onChange={vi => set({ message: { ...donate.message, vi } })}
                />
                <Field
                    label={t("admin.donate.messageEn")}
                    value={donate.message.en}
                    max={LIMITS.donateMessageMax}
                    rows={3}
                    lang="en"
                    onChange={en => set({ message: { ...donate.message, en } })}
                />
            </SaveForm>
        </Section>
    );
}

function DonateQr({ qr }: { qr: AdminSettings["donateQr"] }) {
    const { t } = useTranslation();
    const replace = useReplaceDonateQr();
    const picker = useRef<HTMLInputElement>(null);
    const [confirming, setConfirming] = useState(false);

    return (
        <div className="mt-4 flex flex-wrap items-center gap-4">
            {qr ? (
                <img
                    src={mediaUrl(qr.id, "md")}
                    alt={t("donate.qrAlt")}
                    className="size-32 rounded-lg border border-line bg-white object-contain p-2"
                />
            ) : null}
            <div>
                <input
                    ref={picker}
                    type="file"
                    accept={ACCEPTED_IMAGES}
                    className="sr-only"
                    tabIndex={-1}
                    aria-label={t("admin.donate.qrFile")}
                    onChange={event => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (file) replace.mutate(file);
                    }}
                />
                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        className={buttonStyles.secondary}
                        disabled={replace.isPending}
                        onClick={() => picker.current?.click()}
                    >
                        {t(replace.isPending ? "common.saving" : qr ? "admin.donate.qrChange" : "admin.donate.qrAdd")}
                    </button>
                    {qr ? (
                        <button
                            type="button"
                            className={buttonStyles.pill}
                            disabled={replace.isPending}
                            onClick={() => setConfirming(true)}
                        >
                            {t("admin.donate.qrRemove")}
                        </button>
                    ) : null}
                </div>
                <p className="mt-2 text-sm text-fg-muted">{t("admin.donate.qrHint")}</p>
                {replace.isError ? (
                    <p role="alert" className="mt-2 text-sm text-heart">
                        {errorText(replace.error, t)}
                    </p>
                ) : null}
            </div>
            {confirming ? (
                <ConfirmDialog
                    message={t("admin.donate.qrRemoveConfirm")}
                    confirmLabel={t("admin.donate.qrRemove")}
                    onCancel={() => setConfirming(false)}
                    onConfirm={() => {
                        setConfirming(false);
                        replace.mutate(null);
                    }}
                />
            ) : null}
        </div>
    );
}

function ContactSection({ settings }: SectionProps) {
    const { t } = useTranslation();
    const [contact, setContact] = useState(settings.contact);
    const value = contact.trim();

    return (
        <Section title={t("admin.contact.title")}>
            <SaveForm
                input={{ contact: value }}
                changed={value !== settings.contact}
                problem={value !== "" && contactHref(value) === null && t("admin.contact.invalid")}
            >
                <Field
                    label={t("admin.contact.label")}
                    hint={t("admin.contact.hint")}
                    value={contact}
                    max={200}
                    inputMode="url"
                    onChange={setContact}
                />
            </SaveForm>
        </Section>
    );
}

function AnnouncementSection({ settings }: SectionProps) {
    const { t } = useTranslation();
    const [announcement, setAnnouncement] = useState(settings.announcement);
    const set = (part: Partial<typeof announcement>) => setAnnouncement(current => ({ ...current, ...part }));

    return (
        <Section title={t("admin.announcement.title")}>
            <p className="mt-1 text-sm text-fg-muted">{t("admin.announcement.lead")}</p>
            <SaveForm
                input={{ announcement }}
                changed={changedFrom(settings, "announcement", announcement)}
                problem={announcement.enabled && !announcement.vi.trim() && t("admin.announcement.needText")}
            >
                <Field
                    label={t("languages.vi")}
                    value={announcement.vi}
                    max={LIMITS.announcementMax}
                    rows={2}
                    lang="vi"
                    onChange={vi => set({ vi })}
                />
                <Field
                    label={t("languages.en")}
                    hint={t("admin.announcement.enHint")}
                    value={announcement.en}
                    max={LIMITS.announcementMax}
                    rows={2}
                    lang="en"
                    onChange={en => set({ en })}
                />
                <label className="flex items-center gap-3 text-sm">
                    <input
                        type="checkbox"
                        checked={announcement.enabled}
                        onChange={event => set({ enabled: event.target.checked })}
                        className="size-4 accent-accent"
                    />
                    {t("admin.announcement.enabled")}
                </label>
            </SaveForm>
        </Section>
    );
}

function QuotaSection({ settings }: SectionProps) {
    const { t } = useTranslation();
    const [text, setText] = useState(String(settings.defaultQuotaMB));
    const quota = /^\d+$/.test(text.trim()) ? Number(text) : NaN;
    const range = { min: LIMITS.quotaMinMB, max: LIMITS.quotaMaxMB };

    return (
        <Section title={t("admin.quota.title")}>
            <SaveForm
                input={{ defaultQuotaMB: quota }}
                changed={quota !== settings.defaultQuotaMB}
                problem={!(quota >= range.min && quota <= range.max) && t("admin.quota.invalid", range)}
            >
                <Field
                    label={t("admin.quota.label")}
                    hint={t("admin.quota.hint")}
                    value={text}
                    max={6}
                    inputMode="numeric"
                    onChange={setText}
                />
            </SaveForm>
        </Section>
    );
}
