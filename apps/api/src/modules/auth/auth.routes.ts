import {
    devLoginSchema,
    OAUTH_PROVIDERS,
    type AuthProvidersResponse,
    type LinkError,
    type LoginError,
    type OAuthProvider,
} from "@memory/shared";
import { generateCodeVerifier, generateState } from "arctic";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { Env } from "../../config/env";
import { readCookie } from "../../lib/cookies";
import type { Db } from "../../lib/db";
import { HttpError } from "../../lib/http.error";
import { safeRedirectPath } from "@memory/shared";
import { ensureAvatar, type AvatarDeps } from "../media/avatar";
import { clearSessionCookie } from "../session/session.middleware";
import { createSession, deleteSession, sessionCookieName, sessionCookieOptions } from "../session/session.service";
import type { OAuthProviderClient, OAuthProviders } from "./auth.providers";
import { linkProfile, signInDev, signInWithProfile } from "./auth.service";

/** Cookie tạm giữ state/PKCE/đường quay về trong lúc người dùng ở trang của nhà cung cấp */
const OAUTH_COOKIE = "memory_oauth";
const OAUTH_COOKIE_MAX_AGE_MS = 10 * 60 * 1000;

const oauthCookieSchema = z.object({
    provider: z.enum(OAUTH_PROVIDERS),
    state: z.string().min(16),
    codeVerifier: z.string().min(16),
    redirect: z.string(),
    /** Chế độ liên kết: id của user đang đăng nhập lúc bấm "Liên kết" (callback phải đúng user này) */
    linkUserId: z.string().optional(),
});

type Deps = { env: Env; db: Db; providers: OAuthProviders; avatar: AvatarDeps };

export function authRoutes({ env, db, providers, avatar }: Deps) {
    const router = Router();
    const oauthCookieOptions = { httpOnly: true, secure: env.isProduction, sameSite: "lax" as const, path: "/api/auth" };

    function providerFrom(req: Request): { id: OAuthProvider; client: OAuthProviderClient } {
        const parsed = z.enum(OAUTH_PROVIDERS).safeParse(req.params.provider);
        const client = parsed.success ? providers[parsed.data] : undefined;
        if (!parsed.success || !client) throw new HttpError(404, "PROVIDER_NOT_FOUND", "Unknown or disabled provider");
        return { id: parsed.data, client };
    }

    async function startSession(req: Request, res: Response, userId: string) {
        // Đăng nhập lại khi đang có phiên: bỏ phiên cũ, luôn cấp token mới (chống session fixation)
        if (req.auth) await deleteSession(db, req.auth.sessionId);
        const token = await createSession(db, userId, req.get("user-agent"));
        res.cookie(sessionCookieName(env), token, sessionCookieOptions(env));
    }

    function loginErrorRedirect(res: Response, error: LoginError) {
        res.redirect(302, `/login?error=${error}`);
    }

    function linkResultRedirect(res: Response, result: { linked: OAuthProvider } | { error: LinkError }) {
        res.redirect(302, "linked" in result ? `/settings?linked=${result.linked}` : `/settings?error=${result.error}`);
    }

    router.get("/providers", (_req, res) => {
        const body: AuthProvidersResponse = {
            providers: OAUTH_PROVIDERS.filter(id => providers[id] !== undefined),
            devLogin: env.nodeEnv === "development",
        };
        res.json(body);
    });

    router.get("/:provider/start", (req, res) => {
        const { id, client } = providerFrom(req);
        const state = generateState();
        const codeVerifier = generateCodeVerifier();
        // mode=link: gắn thêm nhà cung cấp vào tài khoản đang đăng nhập (trang Cài đặt)
        const linking = req.query.mode === "link";
        if (linking && !req.auth) throw new HttpError(401, "UNAUTHORIZED", "Sign in required");
        const payload = {
            provider: id,
            state,
            codeVerifier,
            redirect: safeRedirectPath(req.query.redirect),
            ...(linking && req.auth && { linkUserId: req.auth.user.id }),
        };
        res.cookie(OAUTH_COOKIE, Buffer.from(JSON.stringify(payload)).toString("base64url"), {
            ...oauthCookieOptions,
            maxAge: OAUTH_COOKIE_MAX_AGE_MS,
        });
        res.redirect(302, client.createAuthorizationURL(state, codeVerifier).toString());
    });

    router.get("/:provider/callback", async (req, res) => {
        const { id, client } = providerFrom(req);
        const raw = readCookie(req, OAUTH_COOKIE);
        res.clearCookie(OAUTH_COOKIE, oauthCookieOptions);

        let saved: z.infer<typeof oauthCookieSchema> | undefined;
        try {
            saved = raw ? oauthCookieSchema.parse(JSON.parse(Buffer.from(raw, "base64url").toString("utf8"))) : undefined;
        } catch {
            saved = undefined;
        }

        // Người dùng bấm huỷ ở trang của nhà cung cấp
        if (typeof req.query.error === "string") {
            if (saved?.linkUserId) linkResultRedirect(res, { error: "cancelled" });
            else loginErrorRedirect(res, "cancelled");
            return;
        }

        const { code, state } = req.query;
        if (!saved || saved.provider !== id || typeof state !== "string" || state !== saved.state || typeof code !== "string") {
            throw new HttpError(400, "BAD_OAUTH_STATE", "Invalid or expired sign-in attempt");
        }

        // Liên kết: phiên hiện tại phải đúng là user đã bấm "Liên kết"
        if (saved.linkUserId && req.auth?.user.id !== saved.linkUserId) {
            throw new HttpError(400, "BAD_OAUTH_STATE", "Invalid or expired sign-in attempt");
        }

        let profile;
        try {
            profile = await client.fetchProfile(code, saved.codeVerifier);
        } catch (error) {
            req.log.warn({ err: error, provider: id }, "OAuth profile fetch failed");
            if (saved.linkUserId) linkResultRedirect(res, { error: "provider" });
            else loginErrorRedirect(res, "provider");
            return;
        }

        if (saved.linkUserId) {
            const result = await linkProfile(db, saved.linkUserId, profile);
            if ("linked" in result) await ensureAvatar(avatar, req.log, saved.linkUserId, profile.avatarUrl);
            linkResultRedirect(res, result);
            return;
        }

        const result = await signInWithProfile(db, env, profile);
        if (result.status === "banned") {
            loginErrorRedirect(res, "banned");
            return;
        }
        await ensureAvatar(avatar, req.log, result.user.id, profile.avatarUrl);
        await startSession(req, res, result.user.id);
        res.redirect(302, safeRedirectPath(saved.redirect));
    });

    router.post("/logout", async (req, res) => {
        if (req.auth) await deleteSession(db, req.auth.sessionId);
        clearSessionCookie(res, env);
        res.status(204).end();
    });

    // Chỉ máy dev: đăng nhập không cần Google/GitHub (E2E, thử giao diện). Production và test không có route này.
    if (env.nodeEnv === "development") {
        router.post("/dev-login", async (req, res) => {
            const input = devLoginSchema.parse(req.body);
            const result = await signInDev(db, env, input);
            if (result.status === "banned") throw new HttpError(403, "BANNED", "Account is banned");
            await startSession(req, res, result.user.id);
            res.status(204).end();
        });
    }

    return router;
}
