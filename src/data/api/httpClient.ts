import { env } from "@/core/config/env";
import { secureStorage } from "@/core/storage/secureStorage";
import {
  AppError,
  AuthError,
  NetworkError,
  ServerError,
} from "@/data/models/auth";
import i18n from "@/l10n/i18n";
import { findLanguage } from "@/l10n/languages";

const REQUEST_TIMEOUT_MS = 15_000;

export function storageKey(kind: "token" | "challenge"): string {
  const safeOrigin = env.apiBaseUrl.replace(/[^a-zA-Z0-9._-]/g, "_");
  return `saz.mobile.${kind}.${safeOrigin}`;
}

type UnauthorizedHandler = () => Promise<void> | void;

let memoryToken: string | null = null;
let unauthorizedHandler: UnauthorizedHandler | null = null;
let unauthorizedInFlight: Promise<void> | null = null;

export function registerUnauthorizedHandler(handler: UnauthorizedHandler): void {
  unauthorizedHandler = handler;
}

async function triggerSingleFlightUnauthorized(): Promise<void> {
  if (!unauthorizedHandler) return;
  if (!unauthorizedInFlight) {
    unauthorizedInFlight = Promise.resolve(unauthorizedHandler()).finally(() => {
      unauthorizedInFlight = null;
    });
  }
  await unauthorizedInFlight;
}

export async function getStoredToken(): Promise<string | null> {
  if (memoryToken) return memoryToken;
  const stored = await secureStorage.getItem(storageKey("token"));
  if (stored) memoryToken = stored;
  return stored;
}

export async function setStoredToken(token: string): Promise<void> {
  await secureStorage.setItem(storageKey("token"), token);
  memoryToken = token;
}

export async function clearTokenLocally(): Promise<void> {
  memoryToken = null;
  etagCache.clear();
  await secureStorage.deleteItem(storageKey("token"));
}

export async function clearChallengeLocally(): Promise<void> {
  await secureStorage.deleteItem(storageKey("challenge"));
}

function extractFieldMessage(
  fields: Record<string, unknown> | undefined,
  key: string,
): string | undefined {
  if (!fields) return undefined;
  const val = fields[key];
  if (Array.isArray(val)) {
    const first = val.find((item) => typeof item === "string");
    return typeof first === "string" ? first : undefined;
  }
  return undefined;
}

async function extractErrorMessage(response: Response): Promise<string | undefined> {
  try {
    const decoded: unknown = await response.json();
    if (!decoded || typeof decoded !== "object") return undefined;
    const errorObj = (decoded as Record<string, unknown>).error;
    if (!errorObj || typeof errorObj !== "object") return undefined;
    const message = (errorObj as Record<string, unknown>).message;
    return typeof message === "string" && message.trim().length > 0
      ? message
      : undefined;
  } catch {
    return undefined;
  }
}

export interface MobileRequestOptions {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Path relative to `/api/mobile/v1/`, e.g. `auth/login` or `workspaces/options`. */
  path: string;
  /** JSON object, or `FormData` for multipart uploads (fetch sets the boundary). */
  body?: Record<string, unknown> | FormData;
  query?: Record<string, string | number | undefined>;
  authenticated?: boolean;
  headers?: Record<string, string>;
  /** Overrides the 15 s default (uploads need longer). */
  timeoutMs?: number;
}

/** Slow-changing GET endpoints that support ETag revalidation. */
const ETAG_PATHS = new Set([
  "workspaces/options",
  "profile/options",
  "profile/avatar/presets",
  "campaigns/options",
  "legal/terms",
  "legal/privacy",
]);

const etagCache = new Map<string, { etag: string; body: Record<string, unknown> }>();

/** Sends the request and returns the whole JSON envelope (`data`, `meta`, extras). */
export async function mobileEnvelope(
  options: MobileRequestOptions,
): Promise<Record<string, unknown>> {
  const { method, path, body, query, authenticated = false, headers: extraHeaders, timeoutMs } = options;
  const normalizedPath = path.replace(/^\/+/, "");
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const qs = search.toString();
  const url = `${env.apiBaseUrl}/api/mobile/v1/${normalizedPath}${qs ? `?${qs}` : ""}`;

  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Language": findLanguage(i18n.language).acceptLanguage,
    ...extraHeaders,
  };

  if (authenticated) {
    const token = await getStoredToken();
    if (!token) {
      throw new AuthError("sessionExpired");
    }
    headers.Authorization = `Bearer ${token}`;
  }

  // Key covers token, language and extra headers, so a user, locale or workspace change never reuses a body.
  const etagKey =
    method === "GET" && !qs && ETAG_PATHS.has(normalizedPath)
      ? JSON.stringify([url, headers])
      : null;
  const cached = etagKey ? etagCache.get(etagKey) : undefined;
  if (cached) headers["If-None-Match"] = cached.etag;

  const multipart = body instanceof FormData;
  if (body !== undefined && !multipart) {
    headers["Content-Type"] = "application/json; charset=utf-8";
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs ?? REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: multipart ? body : body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new NetworkError();
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 204) {
    return {};
  }

  if (response.status === 304) {
    if (!cached) throw new ServerError(304);
    return cached.body;
  }

  if (response.status === 401 && authenticated) {
    const serverMessage = await extractErrorMessage(response);
    await clearTokenLocally();
    await triggerSingleFlightUnauthorized();
    throw new AuthError("sessionExpired", serverMessage);
  }

  if (response.status === 429) {
    const serverMessage = await extractErrorMessage(response);
    throw new AuthError("rateLimited", serverMessage);
  }

  if (response.status >= 500 || response.status < 200) {
    throw new ServerError(response.status, await extractErrorMessage(response));
  }

  let decoded: unknown;
  try {
    decoded = await response.json();
  } catch {
    throw new ServerError(response.status);
  }

  if (!decoded || typeof decoded !== "object") {
    throw new ServerError(response.status);
  }

  const record = decoded as Record<string, unknown>;

  if (response.status >= 300) {
    const errorObj =
      record.error && typeof record.error === "object"
        ? (record.error as Record<string, unknown>)
        : undefined;
    const serverMessage =
      typeof errorObj?.message === "string" && errorObj.message.trim().length > 0
        ? errorObj.message
        : undefined;
    const fields =
      errorObj?.fields && typeof errorObj.fields === "object"
        ? (errorObj.fields as Record<string, unknown>)
        : undefined;

    if (errorObj?.code === "INVALID_CREDENTIALS") {
      throw new AuthError("invalidCredentials", serverMessage);
    }
    if (fields && "challenge" in fields) {
      await clearChallengeLocally();
      throw new AuthError(
        "challengeExpired",
        extractFieldMessage(fields, "challenge") ?? serverMessage,
      );
    }
    if (fields && "password" in fields) {
      throw new AuthError(
        "passwordRejected",
        extractFieldMessage(fields, "password") ?? serverMessage,
      );
    }
    if (fields && "code" in fields) {
      throw new AuthError(
        "invalidCode",
        extractFieldMessage(fields, "code") ?? serverMessage,
      );
    }
    if (normalizedPath === "auth/register" && fields && "email" in fields) {
      throw new AuthError(
        "emailTaken",
        extractFieldMessage(fields, "email") ?? serverMessage,
      );
    }
    if (fields) {
      const firstKey = Object.keys(fields)[0];
      if (firstKey) {
        throw new AuthError(
          "validation",
          extractFieldMessage(fields, firstKey) ?? serverMessage,
        );
      }
    }
    if (serverMessage) {
      throw new AuthError("validation", serverMessage);
    }
    throw new ServerError(response.status);
  }

  const etag = response.headers.get("ETag");
  if (etagKey) {
    if (etag) etagCache.set(etagKey, { etag, body: record });
    else etagCache.delete(etagKey);
  }

  return record;
}

export async function mobileRequest(
  options: MobileRequestOptions,
): Promise<Record<string, unknown>> {
  const record = await mobileEnvelope(options);
  if (Object.keys(record).length === 0) return {};
  const data = record.data;
  if (!data || typeof data !== "object") {
    throw new ServerError();
  }
  return data as Record<string, unknown>;
}

export function formatApiError(
  error: unknown,
  t: (key: string) => string,
): string {
  if (error instanceof NetworkError) {
    return t("errConnectionFailed");
  }
  if (error instanceof AuthError) {
    if (error.serverMessage) return error.serverMessage;
    switch (error.code) {
      case "invalidCredentials":
        return t("errInvalidCredentials");
      case "sessionExpired":
        return t("errSessionExpired");
      case "rateLimited":
        return t("errRateLimited");
      case "challengeExpired":
        return t("errChallengeExpired");
      case "emailTaken":
        return t("errEmailTaken");
      case "invalidCode":
        return t("errTwoFactorCodeInvalid");
      case "passwordRejected":
        return t("errPasswordShort");
      case "cancelled":
        return t("errSignInCancelled");
      default:
        return t("errServer");
    }
  }
  if (error instanceof ServerError && error.serverMessage) {
    return error.serverMessage;
  }
  if (error instanceof AppError) {
    return t("errServer");
  }
  return t("errServer");
}
