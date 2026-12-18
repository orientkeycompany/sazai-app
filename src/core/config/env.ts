import Constants from "expo-constants";
import { Platform } from "react-native";

const DEFAULT_DEV_PORT = "8000";
const DEFAULT_PROD_URL = "https://sazai.net";
const DEFAULT_PROD_REVERB_HOST = "sazai.net";
const FALLBACK_LAN_HOST = "192.168.0.101";

export interface ResolveApiUrlOptions {
  appEnv?: string;
  configuredUrl?: string;
  apiPort?: string;
  prodUrl?: string;
  hostUri?: string | null;
  linkingUri?: string | null;
  platformOs?: string;
  isDev?: boolean;
}

export interface ResolveReverbHostOptions {
  appEnv?: string;
  configuredHost?: string;
  hostUri?: string | null;
  linkingUri?: string | null;
  platformOs?: string;
  isDev?: boolean;
}

function extractHost(uri: string | null | undefined): string | null {
  if (!uri) return null;
  const cleaned = uri
    .replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//, "")
    .split("/")[0]
    ?.trim();
  if (!cleaned) return null;
  const host = cleaned.split(":")[0]?.trim();
  return host || null;
}

function detectLanHost(options: {
  hostUri?: string | null;
  linkingUri?: string | null;
  platformOs?: string;
}): string {
  const hostUri = options.hostUri ?? Constants.expoConfig?.hostUri ?? null;
  const linkingUri = options.linkingUri ?? Constants.linkingUri ?? null;
  const platformOs = options.platformOs ?? Platform.OS;

  return (
    extractHost(hostUri) ??
    extractHost(linkingUri) ??
    (platformOs === "web" ? "127.0.0.1" : FALLBACK_LAN_HOST)
  );
}

/**
 * Production unless the build is a dev bundle or explicitly "dev"/"staging". A release build with a
 * mistyped `EXPO_PUBLIC_APP_ENV` (for example "pro") therefore still gets the HTTPS-only rules.
 */
export function isProductionEnv(appEnv: string, isDev: boolean): boolean {
  const name = appEnv.trim().toLowerCase();
  if (name === "prod" || name === "production") return true;
  return !isDev && name !== "dev" && name !== "development" && name !== "staging";
}

function parseBool(value: string | undefined, fallback = false): boolean {
  if (!value) return fallback;
  const normalized = value.trim().toLowerCase();
  if (normalized === "true" || normalized === "1") return true;
  if (normalized === "false" || normalized === "0") return false;
  return fallback;
}

/**
 * Resolves the Laravel backend base URL.
 * In dev with EXPO_PUBLIC_API_BASE_URL=auto, uses the Metro bundler's LAN IP
 * so Expo Go on a physical phone reaches Laravel on the same Wi-Fi network.
 */
export function resolveApiBaseUrl(options: ResolveApiUrlOptions = {}): string {
  const isDev = options.isDev ?? (typeof __DEV__ !== "undefined" ? __DEV__ : false);
  const appEnv = (
    options.appEnv ??
    process.env.EXPO_PUBLIC_APP_ENV ??
    (isDev ? "dev" : "prod")
  ).trim();
  const prodUrl = (
    options.prodUrl ??
    process.env.EXPO_PUBLIC_PROD_API_URL ??
    DEFAULT_PROD_URL
  )
    .trim()
    .replace(/\/+$/, "");

  const configured = (
    options.configuredUrl ??
    process.env.EXPO_PUBLIC_API_BASE_URL ??
    "auto"
  ).trim();

  if (isProductionEnv(appEnv, isDev)) {
    const target =
      configured && configured !== "auto" ? configured.replace(/\/+$/, "") : prodUrl;
    if (!target.startsWith("https://")) {
      return prodUrl.startsWith("https://") ? prodUrl : DEFAULT_PROD_URL;
    }
    return target;
  }

  if (configured && configured !== "auto") {
    return configured.replace(/\/+$/, "");
  }

  const port = (
    options.apiPort ??
    process.env.EXPO_PUBLIC_API_PORT ??
    DEFAULT_DEV_PORT
  ).trim();

  return `http://${detectLanHost(options)}:${port}`;
}

/** Resolves the Laravel Reverb WebSocket host (LAN IP in dev when set to auto). */
export function resolveReverbHost(
  options: ResolveReverbHostOptions = {},
): string {
  const isDev = options.isDev ?? (typeof __DEV__ !== "undefined" ? __DEV__ : false);
  const appEnv = (
    options.appEnv ??
    process.env.EXPO_PUBLIC_APP_ENV ??
    (isDev ? "dev" : "prod")
  ).trim();

  const configured = (
    options.configuredHost ??
    process.env.EXPO_PUBLIC_REVERB_HOST ??
    "auto"
  ).trim();

  if (isProductionEnv(appEnv, isDev)) {
    return configured && configured !== "auto"
      ? configured
      : DEFAULT_PROD_REVERB_HOST;
  }

  if (configured && configured !== "auto") {
    return configured;
  }

  return detectLanHost(options);
}

export const env = {
  get appEnv(): string {
    return process.env.EXPO_PUBLIC_APP_ENV ?? (__DEV__ ? "dev" : "prod");
  },
  get isProd(): boolean {
    return isProductionEnv(env.appEnv, typeof __DEV__ !== "undefined" ? __DEV__ : false);
  },
  get apiBaseUrl(): string {
    return resolveApiBaseUrl();
  },
  get reverbHost(): string {
    return resolveReverbHost();
  },
  get reverbPort(): number {
    const raw = Number(process.env.EXPO_PUBLIC_REVERB_PORT ?? (env.isProd ? 443 : 8080));
    return Number.isFinite(raw) && raw > 0 ? raw : env.isProd ? 443 : 8080;
  },
  get reverbScheme(): "ws" | "wss" {
    const raw = (process.env.EXPO_PUBLIC_REVERB_SCHEME ?? (env.isProd ? "wss" : "ws")).trim();
    if (env.isProd) return "wss";
    return raw === "wss" ? "wss" : "ws";
  },
  get reverbAppKey(): string {
    return (process.env.EXPO_PUBLIC_REVERB_APP_KEY ?? "").trim();
  },
  reverbAuthPath: "/api/mobile/v1/broadcasting/auth",
  get reverbEnabled(): boolean {
    return env.reverbAppKey.length > 0;
  },
  get googleSignIn(): boolean {
    return parseBool(process.env.EXPO_PUBLIC_GOOGLE_SIGN_IN, false);
  },
  get appleSignIn(): boolean {
    return parseBool(process.env.EXPO_PUBLIC_APPLE_SIGN_IN, false);
  },
  get googleServerClientId(): string {
    return (process.env.EXPO_PUBLIC_GOOGLE_SERVER_CLIENT_ID ?? "").trim();
  },
  get googleIosClientId(): string {
    return (process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? "").trim();
  },
};
