import { z } from "zod";

import { secureStorage } from "@/core/storage/secureStorage";
import {
  clearChallengeLocally,
  clearTokenLocally,
  formatApiError,
  getStoredToken,
  mobileRequest,
  registerUnauthorizedHandler,
  setStoredToken,
  storageKey,
} from "@/data/api/httpClient";
import {
  AuthError,
  AuthUserSchema,
  MobileChallengeSchema,
  ServerError,
  SocialRegistrationRequiredError,
  SocialRegistrationSchema,
  TwoFactorRequiredError,
  type AuthUser,
  type MobileChallenge,
} from "@/data/models/auth";
import {
  MobileFactorSetupSchema,
  type MobileFactorSetup,
} from "@/data/models/workspace";

export { formatApiError, registerUnauthorizedHandler };

const AuthTokenPayloadSchema = z.object({
  token: z.string().min(1),
  user: AuthUserSchema,
});

async function acceptAuthenticatedPayload(
  data: Record<string, unknown>,
): Promise<AuthUser> {
  const parsed = AuthTokenPayloadSchema.safeParse(data);
  if (!parsed.success) {
    throw new ServerError();
  }
  await setStoredToken(parsed.data.token);
  await clearChallengeLocally();
  return parsed.data.user;
}

async function handleSignInResult(
  data: Record<string, unknown>,
): Promise<AuthUser> {
  if ("challenge" in data) {
    const challenge = MobileChallengeSchema.safeParse(data);
    if (!challenge.success) {
      throw new ServerError();
    }
    await secureStorage.setItem(
      storageKey("challenge"),
      JSON.stringify(challenge.data),
    );
    throw new TwoFactorRequiredError(challenge.data);
  }
  return acceptAuthenticatedPayload(data);
}

async function finishSocialSignIn(
  data: Record<string, unknown>,
  appleName?: string,
): Promise<AuthUser> {
  if ("registration_ticket" in data) {
    const parsed = SocialRegistrationSchema.safeParse(data);
    if (!parsed.success) throw new ServerError();
    throw new SocialRegistrationRequiredError({
      ...parsed.data,
      name: appleName && appleName.trim().length > 0 ? appleName : parsed.data.name,
    });
  }
  return handleSignInResult(data);
}

export type AuthenticatorAction =
  | "start"
  | "confirm"
  | "recovery"
  | "show"
  | "disable";

export const authApi = {
  async restoreSession(): Promise<AuthUser | null> {
    const token = await getStoredToken();
    if (!token) return null;
    try {
      return await authApi.refreshUser();
    } catch (error) {
      if (error instanceof AuthError && error.code === "sessionExpired") {
        return null;
      }
      throw error;
    }
  },

  async refreshUser(): Promise<AuthUser> {
    const data = await mobileRequest({
      method: "GET",
      path: "auth/me",
      authenticated: true,
    });
    const parsed = AuthUserSchema.safeParse(data);
    if (!parsed.success) {
      throw new ServerError();
    }
    return parsed.data;
  },

  async login(email: string, password: string): Promise<AuthUser> {
    await clearChallengeLocally();
    const data = await mobileRequest({
      method: "POST",
      path: "auth/login",
      body: { email, password },
    });
    return handleSignInResult(data);
  },

  async register(
    name: string,
    email: string,
    password: string,
  ): Promise<AuthUser> {
    const data = await mobileRequest({
      method: "POST",
      path: "auth/register",
      body: {
        name,
        email,
        password,
        password_confirmation: password,
      },
    });
    return acceptAuthenticatedPayload(data);
  },

  async pendingChallenge(): Promise<MobileChallenge | null> {
    const saved = await secureStorage.getItem(storageKey("challenge"));
    if (!saved) return null;
    try {
      const parsed = MobileChallengeSchema.safeParse(JSON.parse(saved));
      if (parsed.success && new Date(parsed.data.expires_at).getTime() > Date.now()) {
        return parsed.data;
      }
    } catch {
      // Discard corrupt challenge.
    }
    await clearChallengeLocally();
    return null;
  },

  async clearChallenge(): Promise<void> {
    await clearChallengeLocally();
  },

  async sendTwoFactorCode(challengeId: string, channel: string): Promise<void> {
    await mobileRequest({
      method: "POST",
      path: "auth/two-factor/send",
      body: { challenge: challengeId, channel },
    });
  },

  async verifyTwoFactor(
    challengeId: string,
    code: string,
    recovery: boolean,
  ): Promise<AuthUser> {
    const data = await mobileRequest({
      method: "POST",
      path: "auth/two-factor/verify",
      body: { challenge: challengeId, code, recovery },
    });
    return acceptAuthenticatedPayload(data);
  },

  async sendPasswordReset(email: string): Promise<void> {
    await mobileRequest({
      method: "POST",
      path: "auth/password/forgot",
      body: { email },
    });
  },

  async verifyPasswordResetCode(email: string, code: string): Promise<string> {
    const data = await mobileRequest({
      method: "POST",
      path: "auth/password/verify",
      body: { email, code },
    });
    const token = data.reset_token;
    if (typeof token !== "string" || token.length !== 64) {
      throw new ServerError();
    }
    return token;
  },

  async resetPassword(
    email: string,
    resetToken: string,
    password: string,
  ): Promise<void> {
    await mobileRequest({
      method: "POST",
      path: "auth/password/reset",
      body: {
        email,
        reset_token: resetToken,
        password,
        password_confirmation: password,
      },
    });
  },

  async resendVerification(): Promise<void> {
    await mobileRequest({
      method: "POST",
      path: "auth/email/resend",
      authenticated: true,
    });
  },

  async finishSocialRegistration(
    ticket: string,
    name: string,
    workspace: string,
  ): Promise<AuthUser> {
    const data = await mobileRequest({
      method: "POST",
      path: "auth/social/register",
      body: { ticket, name, workspace },
    });
    return acceptAuthenticatedPayload(data);
  },

  async requestAppleNonce(): Promise<string> {
    const data = await mobileRequest({
      method: "POST",
      path: "auth/social/apple/nonce",
    });
    const nonce = data.nonce;
    if (typeof nonce !== "string" || nonce.length === 0) {
      throw new ServerError();
    }
    return nonce;
  },

  async socialLogin(
    provider: "google" | "apple",
    identityToken: string,
    nonce?: string,
    appleName?: string,
  ): Promise<AuthUser> {
    await clearChallengeLocally();
    const data = await mobileRequest({
      method: "POST",
      path: "auth/social/login",
      body: {
        provider,
        identity_token: identityToken,
        ...(nonce ? { nonce } : {}),
      },
    });
    return finishSocialSignIn(data, appleName);
  },

  /** Trades the one-time code from the browser Google flow for a session. */
  async googleExchange(code: string): Promise<AuthUser> {
    await clearChallengeLocally();
    const data = await mobileRequest({
      method: "POST",
      path: "auth/social/google/exchange",
      body: { code },
    });
    return finishSocialSignIn(data);
  },

  async changeAuthenticator(
    action: AuthenticatorAction,
    password: string,
    code?: string,
  ): Promise<MobileFactorSetup> {
    const subPath =
      action === "confirm"
        ? "auth/authenticator/confirm"
        : action === "recovery"
          ? "auth/authenticator/recovery-codes"
          : action === "show"
            ? "auth/authenticator/recovery-codes/show"
            : "auth/authenticator";

    const data = await mobileRequest({
      method: action === "disable" ? "DELETE" : "POST",
      path: subPath,
      authenticated: true,
      body: {
        password,
        ...(code ? { code } : {}),
      },
    });
    const parsed = MobileFactorSetupSchema.safeParse(data);
    if (!parsed.success) {
      throw new ServerError();
    }
    return parsed.data;
  },

  async logout(): Promise<void> {
    try {
      const token = await getStoredToken();
      if (token) {
        await mobileRequest({
          method: "POST",
          path: "auth/logout",
          authenticated: true,
        });
      }
    } catch (error) {
      if (!(error instanceof AuthError && error.code === "sessionExpired")) {
        // Still wipe local session even if server logout fails.
      }
    } finally {
      await clearTokenLocally();
      await clearChallengeLocally();
    }
  },
};
