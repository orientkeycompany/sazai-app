import i18n, { type TFunction } from "i18next";

import { isolate } from "@/core/utils/bidi";
import { latinDigits, latinLocale } from "@/core/utils/money";

/** "Just now", "5 min ago", "3 h ago", "2 d ago", then a short date. */
export function timeAgo(iso: string | null, t: TFunction, locale: string, now = Date.now()): string {
  if (!iso) return "";
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";
  const minutes = Math.floor((now - then) / 60_000);
  // Isolated so "1 day ago" keeps its number on the right side in Kurdish and Arabic, even inside Latin text.
  if (minutes < 1) return isolate(t("timeJustNow"));
  if (minutes < 60) return isolate(latinDigits(t("timeMinutesAgo", { count: minutes })));
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return isolate(latinDigits(t("timeHoursAgo", { count: hours })));
  const days = Math.floor(hours / 24);
  if (days < 7) return isolate(latinDigits(t("timeDaysAgo", { count: days })));
  try {
    return isolate(latinDigits(new Intl.DateTimeFormat(latinLocale(locale), { day: "numeric", month: "short" }).format(then)));
  } catch {
    return new Date(then).toISOString().slice(0, 10);
  }
}

function formatWith(iso: string | null | undefined, options: Intl.DateTimeFormatOptions, locale: string): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "";
  try {
    return isolate(latinDigits(new Intl.DateTimeFormat(latinLocale(locale), options).format(ms)));
  } catch {
    return new Date(ms).toISOString().slice(0, 10);
  }
}

/** Date and time in the UI language with Latin digits, never the device's own numbering. */
export const formatDateTime = (iso: string | null | undefined, locale = i18n.language) =>
  formatWith(iso, { dateStyle: "medium", timeStyle: "short" }, locale);

/** Date only, same rules as `formatDateTime`. */
export const formatDate = (iso: string | null | undefined, locale = i18n.language) =>
  formatWith(iso, { dateStyle: "medium" }, locale);
