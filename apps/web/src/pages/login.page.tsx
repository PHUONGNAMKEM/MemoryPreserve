import { LOGIN_ERRORS, safeRedirectPath, type LoginError } from "@memory/shared";
import { useState, type FormEvent } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { buttonStyles } from "../components/ui/button.styles";
import { inputStyles } from "../components/ui/input.styles";
import { oauthStartUrl, useAuthProviders, useDevLogin, useMe } from "../features/auth/auth.api";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { errorText } from "../lib/error.text";

const isLoginError = (value: string | null): value is LoginError => (LOGIN_ERRORS as readonly (string | null)[]).includes(value);

export function LoginPage() {
    const { t } = useTranslation();
    useDocumentTitle(t("auth.title"));
    const [params] = useSearchParams();
    const redirect = safeRedirectPath(params.get("redirect") ?? "/wall");
    const error = params.get("error");
    const { data: me } = useMe();
    const { data: providers } = useAuthProviders();

    if (me) return <Navigate to={redirect} replace />;

    return (
        <section className="mx-auto max-w-md px-4 py-16 sm:py-24">
            <h1 className="text-3xl font-semibold tracking-tight">{t("auth.title")}</h1>
            <p className="mt-3 leading-relaxed text-fg-muted">{t("auth.lead")}</p>

            {isLoginError(error) ? (
                <p role="alert" className="mt-6 rounded-xl border border-line bg-surface px-4 py-3 text-sm">
                    {t(`auth.errors.${error}`)}
                </p>
            ) : null}

            <div className="mt-8 flex flex-col gap-3">
                {providers?.providers.map(provider => (
                    // Đi thẳng tới API (rời SPA), không dùng <Link> của router
                    <a key={provider} href={oauthStartUrl(provider, redirect)} className={`${buttonStyles.secondary} w-full`}>
                        {t(`auth.continueWith.${provider}`)}
                    </a>
                ))}
                {providers && providers.providers.length === 0 ? <p className="text-sm text-fg-muted">{t("auth.noProviders")}</p> : null}
            </div>

            {providers?.devLogin ? <DevLoginForm redirect={redirect} /> : null}

            <p className="mt-8 text-sm leading-relaxed text-fg-muted">
                <Trans
                    i18nKey="auth.agree"
                    components={{
                        terms: <Link to="/terms" className="underline underline-offset-2 hover:text-fg" />,
                        privacy: <Link to="/privacy" className="underline underline-offset-2 hover:text-fg" />,
                    }}
                />
            </p>
        </section>
    );
}

/** Chỉ hiện khi API chạy NODE_ENV=development (dùng cho E2E và thử giao diện) */
function DevLoginForm({ redirect }: { redirect: string }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const devLogin = useDevLogin();
    const [email, setEmail] = useState("dev@example.com");

    function submit(event: FormEvent) {
        event.preventDefault();
        devLogin.mutate({ email }, { onSuccess: () => void navigate(redirect, { replace: true }) });
    }

    return (
        <form onSubmit={submit} className="mt-10 rounded-xl border border-dashed border-line p-4">
            <h2 className="text-sm font-semibold">{t("auth.dev.title")}</h2>
            <label className="mt-3 block text-sm text-fg-muted" htmlFor="dev-email">
                {t("auth.dev.email")}
            </label>
            <div className="mt-1 flex gap-2">
                <input
                    id="dev-email"
                    type="email"
                    required
                    value={email}
                    onChange={event => setEmail(event.target.value)}
                    className={inputStyles}
                />
                <button type="submit" className={buttonStyles.secondary} disabled={devLogin.isPending}>
                    {t("auth.dev.submit")}
                </button>
            </div>
            {devLogin.isError ? (
                <p role="alert" className="mt-2 text-sm text-heart">
                    {errorText(devLogin.error, t)}
                </p>
            ) : null}
        </form>
    );
}
