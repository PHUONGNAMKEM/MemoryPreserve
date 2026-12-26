import type { OAuthProvider } from "@memory/shared";
import { decodeIdToken, GitHub, Google } from "arctic";
import { z } from "zod";
import type { Env } from "../../config/env";

/** Hồ sơ chuẩn hoá từ nhà cung cấp. email chỉ đáng tin khi emailVerified = true. */
export type OAuthProfile = {
    provider: OAuthProvider;
    providerAccountId: string;
    email: string | null;
    emailVerified: boolean;
    displayName: string;
    /** Địa chỉ ảnh đại diện ở nhà cung cấp; chỉ dùng để tải về một lần */
    avatarUrl?: string | null;
};

/** Mỗi provider biết cách tạo URL đăng nhập và đổi code lấy hồ sơ. Test tiêm provider giả cùng interface này. */
export type OAuthProviderClient = {
    /** codeVerifier dùng cho PKCE; provider không hỗ trợ thì bỏ qua */
    createAuthorizationURL(state: string, codeVerifier: string): URL;
    fetchProfile(code: string, codeVerifier: string): Promise<OAuthProfile>;
};

export type OAuthProviders = Partial<Record<OAuthProvider, OAuthProviderClient>>;

export function callbackUrl(env: Env, provider: OAuthProvider): string {
    return `${env.appOrigin}/api/auth/${provider}/callback`;
}

const googleClaims = z.object({
    sub: z.string().min(1),
    email: z.string().optional(),
    email_verified: z.boolean().optional(),
    name: z.string().optional(),
    picture: z.string().optional(),
});

function googleProvider(env: Env, clientId: string, clientSecret: string): OAuthProviderClient {
    const google = new Google(clientId, clientSecret, callbackUrl(env, "google"));
    return {
        createAuthorizationURL: (state, codeVerifier) => google.createAuthorizationURL(state, codeVerifier, ["openid", "email", "profile"]),
        async fetchProfile(code, codeVerifier) {
            const tokens = await google.validateAuthorizationCode(code, codeVerifier);
            // ID token nhận trực tiếp từ token endpoint của Google qua TLS nên dùng được claims mà không cần kiểm chữ ký
            const claims = googleClaims.parse(decodeIdToken(tokens.idToken()));
            return {
                provider: "google",
                providerAccountId: claims.sub,
                email: claims.email ?? null,
                emailVerified: claims.email_verified === true,
                displayName: claims.name ?? claims.email?.split("@")[0] ?? "Google user",
                // Google mặc định trả ảnh 96px: xin bản 256px
                avatarUrl: claims.picture?.replace(/=s\d+-c$/, "=s256-c") ?? null,
            };
        },
    };
}

const githubUser = z.object({
    id: z.number(),
    login: z.string(),
    name: z.string().nullable().optional(),
    avatar_url: z.string().optional(),
});
const githubEmails = z.array(z.object({ email: z.string(), primary: z.boolean(), verified: z.boolean() }));

async function githubGet(path: string, accessToken: string): Promise<unknown> {
    const response = await fetch(`https://api.github.com${path}`, {
        headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: "application/vnd.github+json",
            "User-Agent": "memory-app",
            "X-GitHub-Api-Version": "2022-11-28",
        },
        signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`GitHub API ${path} failed with ${response.status}`);
    return response.json();
}

function githubProvider(env: Env, clientId: string, clientSecret: string): OAuthProviderClient {
    // Arctic 3.7 chưa hỗ trợ PKCE cho GitHub: dùng state + client secret
    const github = new GitHub(clientId, clientSecret, callbackUrl(env, "github"));
    return {
        createAuthorizationURL: state => github.createAuthorizationURL(state, ["read:user", "user:email"]),
        async fetchProfile(code) {
            const tokens = await github.validateAuthorizationCode(code);
            const accessToken = tokens.accessToken();
            const user = githubUser.parse(await githubGet("/user", accessToken));
            const emails = githubEmails.parse(await githubGet("/user/emails", accessToken));
            const primary = emails.find(entry => entry.primary && entry.verified) ?? null;
            return {
                provider: "github",
                providerAccountId: String(user.id),
                email: primary?.email ?? null,
                emailVerified: primary !== null,
                displayName: user.name?.trim() || user.login,
                avatarUrl: user.avatar_url ?? null,
            };
        },
    };
}

/** Bật provider nào có đủ client id/secret trong env */
export function createOAuthProviders(env: Env): OAuthProviders {
    const providers: OAuthProviders = {};
    if (env.oauth.google) providers.google = googleProvider(env, env.oauth.google.clientId, env.oauth.google.clientSecret);
    if (env.oauth.github) providers.github = githubProvider(env, env.oauth.github.clientId, env.oauth.github.clientSecret);
    return providers;
}
