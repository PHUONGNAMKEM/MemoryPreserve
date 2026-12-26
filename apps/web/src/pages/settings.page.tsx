import {
    DISPLAY_NAME_MAX,
    LINK_ERRORS,
    LOCALES,
    OAUTH_PROVIDERS,
    THEMES,
    type LinkError,
    type Me,
    type OAuthProvider,
} from "@memory/shared";
import { useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router";
import { buttonStyles } from "../components/ui/button.styles";
import { inputStyles } from "../components/ui/input.styles";
import { oauthStartUrl, useAuthProviders, useDeleteAccount, useMe, useUnlinkAccount, useUpdateMe } from "../features/auth/auth.api";
import { usePreferences } from "../features/auth/usePreferences";
import { DataExportPanel } from "../features/export/data.export";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { errorText } from "../lib/error.text";

const isLinkError = (value: string | null): value is LinkError => (LINK_ERRORS as readonly (string | null)[]).includes(value);
const isProvider = (value: string | null): value is OAuthProvider => (OAUTH_PROVIDERS as readonly (string | null)[]).includes(value);

/** Trang Cài đặt (chỉ vào được khi đã đăng nhập, bọc bởi RequireAuth) */
export function SettingsPage() {
    const { t } = useTranslation();
    useDocumentTitle(t("settings.title"));
    const { data: me } = useMe();
    if (!me) return null;

    return (
        <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
            <h1 className="text-3xl font-semibold tracking-tight">{t("settings.title")}</h1>
            <ProfileSection me={me} />
            <AppearanceSection me={me} />
            <AccountsSection me={me} />
            <StorageSection me={me} />
            <Section title={t("dataExport.title")}>
                <p className="mt-1 text-sm text-fg-muted">{t("dataExport.lead")}</p>
                <DataExportPanel />
            </Section>
            <DangerSection />
        </div>
    );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="mt-10 border-t border-line pt-6">
            <h2 className="text-lg font-semibold">{title}</h2>
            {children}
        </section>
    );
}

function ProfileSection({ me }: { me: Me }) {
    const { t } = useTranslation();
    const updateMe = useUpdateMe();
    const [name, setName] = useState(me.displayName);
    const trimmed = name.trim();

    function submit(event: FormEvent) {
        event.preventDefault();
        if (trimmed && trimmed !== me.displayName) updateMe.mutate({ displayName: trimmed });
    }

    return (
        <Section title={t("settings.profile.title")}>
            <form onSubmit={submit} className="mt-4">
                <label htmlFor="display-name" className="block text-sm text-fg-muted">
                    {t("settings.profile.displayName")}
                </label>
                <div className="mt-1 flex gap-2">
                    <input
                        id="display-name"
                        value={name}
                        maxLength={DISPLAY_NAME_MAX}
                        required
                        onChange={event => setName(event.target.value)}
                        className={inputStyles}
                    />
                    <button
                        type="submit"
                        className={buttonStyles.secondary}
                        disabled={updateMe.isPending || !trimmed || trimmed === me.displayName}
                    >
                        {t("common.save")}
                    </button>
                </div>
                <p aria-live="polite" className="mt-2 min-h-5 text-sm text-fg-muted">
                    {updateMe.isSuccess ? t("common.saved") : updateMe.isError ? errorText(updateMe.error, t) : ""}
                </p>
            </form>
            <p className="text-sm text-fg-muted">
                {t("settings.profile.email")}: <span className="text-fg">{me.email ?? t("settings.profile.noEmail")}</span>
            </p>
        </Section>
    );
}

function AppearanceSection({ me }: { me: Me }) {
    const { t } = useTranslation();
    const preferences = usePreferences();
    const updateMe = useUpdateMe();

    return (
        <Section title={t("settings.appearance.title")}>
            <fieldset className="mt-4">
                <legend className="text-sm text-fg-muted">{t("settings.appearance.language")}</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                    {LOCALES.map(locale => (
                        <ChoiceChip
                            key={locale}
                            name="locale"
                            checked={preferences.locale === locale}
                            onChange={() => preferences.setLocale(locale)}
                        >
                            {t(`languages.${locale}`)}
                        </ChoiceChip>
                    ))}
                </div>
            </fieldset>
            <fieldset className="mt-5">
                <legend className="text-sm text-fg-muted">{t("settings.appearance.theme")}</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                    {THEMES.map(theme => (
                        <ChoiceChip
                            key={theme}
                            name="theme"
                            checked={preferences.theme === theme}
                            onChange={() => preferences.setTheme(theme)}
                        >
                            {t(`settings.appearance.${theme}`)}
                        </ChoiceChip>
                    ))}
                </div>
            </fieldset>
            <label className="mt-5 flex items-start gap-3">
                <input
                    type="checkbox"
                    checked={me.reduceMotion}
                    onChange={event => updateMe.mutate({ reduceMotion: event.target.checked })}
                    className="mt-1 size-4 accent-accent"
                />
                <span>
                    <span className="block text-sm">{t("settings.appearance.reduceMotion")}</span>
                    <span className="block text-sm text-fg-muted">{t("settings.appearance.reduceMotionHint")}</span>
                </span>
            </label>
        </Section>
    );
}

/** Nút chọn kiểu viên thuốc, bên trong là radio thật (bàn phím, trình đọc màn hình dùng được) */
function ChoiceChip({ name, checked, onChange, children }: { name: string; checked: boolean; onChange: () => void; children: ReactNode }) {
    return (
        <label
            className={`cursor-pointer rounded-full border px-4 py-1.5 text-sm transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 ${
                checked ? "border-fg bg-surface-strong text-fg" : "border-line text-fg-muted hover:text-fg"
            }`}
        >
            <input type="radio" name={name} checked={checked} onChange={onChange} className="sr-only" />
            {children}
        </label>
    );
}

function AccountsSection({ me }: { me: Me }) {
    const { t } = useTranslation();
    const [params] = useSearchParams();
    const { data: providers } = useAuthProviders();
    const unlink = useUnlinkAccount();
    const linkedParam = params.get("linked");
    const errorParam = params.get("error");
    const onlyOne = me.accounts.length <= 1;

    return (
        <Section title={t("settings.accounts.title")}>
            <p className="mt-1 text-sm text-fg-muted">{t("settings.accounts.lead")}</p>
            {isProvider(linkedParam) ? (
                <p role="status" className="mt-4 rounded-xl border border-line bg-surface px-4 py-3 text-sm">
                    {t("settings.accounts.linkedOk", { provider: t(`providers.${linkedParam}`) })}
                </p>
            ) : null}
            {isLinkError(errorParam) ? (
                <p role="alert" className="mt-4 rounded-xl border border-line bg-surface px-4 py-3 text-sm">
                    {t(`settings.accounts.errors.${errorParam}`)}
                </p>
            ) : null}
            <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
                {(providers?.providers ?? []).map(provider => {
                    const account = me.accounts.find(entry => entry.provider === provider);
                    return (
                        <li key={provider} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                            <div className="min-w-0">
                                <p className="text-sm font-medium">{t(`providers.${provider}`)}</p>
                                <p className="truncate text-sm text-fg-muted">
                                    {account ? (account.email ?? t("settings.accounts.linked")) : t("settings.accounts.notLinked")}
                                </p>
                            </div>
                            {account ? (
                                <button
                                    type="button"
                                    className={buttonStyles.secondary}
                                    disabled={onlyOne || unlink.isPending}
                                    title={onlyOne ? t("settings.accounts.lastAccount") : undefined}
                                    onClick={() => unlink.mutate(provider)}
                                >
                                    {t("settings.accounts.unlink")}
                                </button>
                            ) : (
                                <a href={oauthStartUrl(provider, "/settings", "link")} className={buttonStyles.secondary}>
                                    {t("settings.accounts.link")}
                                </a>
                            )}
                        </li>
                    );
                })}
            </ul>
            {onlyOne && me.accounts.length === 1 ? (
                <p className="mt-2 text-sm text-fg-muted">{t("settings.accounts.lastAccount")}</p>
            ) : null}
            {unlink.isError ? (
                <p role="alert" className="mt-2 text-sm text-heart">
                    {errorText(unlink.error, t)}
                </p>
            ) : null}
        </Section>
    );
}

const MB = 1024 * 1024;

function StorageSection({ me }: { me: Me }) {
    const { t, i18n } = useTranslation();
    const { usedBytes, quotaBytes } = me.storage;
    const megabytes = (bytes: number) => new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(bytes / MB);
    const percent = quotaBytes > 0 ? Math.min(100, (usedBytes / quotaBytes) * 100) : 100;

    return (
        <Section title={t("settings.storage.title")}>
            <p className="mt-1 text-sm text-fg-muted">
                {t("settings.storage.used", { used: megabytes(usedBytes), quota: megabytes(quotaBytes) })}
            </p>
            {/* Con số đã có ở dòng trên, thanh này chỉ để nhìn */}
            <div aria-hidden="true" className="mt-3 h-2 overflow-hidden rounded-full bg-surface-strong">
                <div className={`h-full rounded-full ${percent >= 90 ? "bg-heart" : "bg-fg-muted"}`} style={{ width: `${percent}%` }} />
            </div>
            <p className="mt-2 text-sm text-fg-muted">{t("settings.storage.hint")}</p>
        </Section>
    );
}

function DangerSection() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const deleteAccount = useDeleteAccount();
    const [typed, setTyped] = useState("");
    const word = t("settings.danger.confirmWord");
    const confirmed = typed.trim().toUpperCase() === word;

    function submit(event: FormEvent) {
        event.preventDefault();
        if (!confirmed) return;
        deleteAccount.mutate(undefined, { onSuccess: () => void navigate("/", { replace: true }) });
    }

    return (
        <Section title={t("settings.danger.title")}>
            <p className="mt-1 text-sm text-fg-muted">{t("settings.danger.body")}</p>
            <form onSubmit={submit} className="mt-4">
                <label htmlFor="delete-confirm" className="block text-sm text-fg-muted">
                    {t("settings.danger.confirmLabel", { word })}
                </label>
                <div className="mt-1 flex gap-2">
                    <input
                        id="delete-confirm"
                        value={typed}
                        autoComplete="off"
                        onChange={event => setTyped(event.target.value)}
                        className={inputStyles}
                    />
                    <button
                        type="submit"
                        disabled={!confirmed || deleteAccount.isPending}
                        className="inline-flex shrink-0 items-center justify-center rounded-full border border-heart px-5 py-2.5 text-sm font-semibold text-heart transition hover:bg-heart/10 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {t("settings.danger.submit")}
                    </button>
                </div>
                {deleteAccount.isError ? (
                    <p role="alert" className="mt-2 text-sm text-heart">
                        {errorText(deleteAccount.error, t)}
                    </p>
                ) : null}
            </form>
        </Section>
    );
}
