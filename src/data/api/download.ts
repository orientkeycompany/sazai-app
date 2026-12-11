import * as FileSystem from "expo-file-system/legacy";

import { env } from "@/core/config/env";
import { getStoredToken } from "@/data/api/httpClient";
import { AuthError, ServerError } from "@/data/models/auth";
import i18n from "@/l10n/i18n";
import { findLanguage } from "@/l10n/languages";

/** Downloads an authenticated mobile API file into the cache and returns its local uri. */
export async function mobileDownload(
  path: string,
  filename: string,
  query: Record<string, string | undefined> = {},
): Promise<string> {
  const token = await getStoredToken();
  if (!token) throw new AuthError("sessionExpired");
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) search.set(key, value);
  const qs = search.toString();
  const { uri, status } = await FileSystem.downloadAsync(
    `${env.apiBaseUrl}/api/mobile/v1/${path}${qs ? `?${qs}` : ""}`,
    `${FileSystem.cacheDirectory}${filename}`,
    { headers: { Authorization: `Bearer ${token}`, "Accept-Language": findLanguage(i18n.language).acceptLanguage } },
  );
  if (status >= 400) throw new ServerError(status);
  return uri;
}
