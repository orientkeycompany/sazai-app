import type { TFunction } from "i18next";

/** "Just now", "5 min ago", "3 h ago", "2 d ago", then a short date. */
export function timeAgo(iso: string | null, t: TFunction, locale: string, now = Date.now()): string {
  if (!iso) return "";
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";
  const minutes = Math.floor((now - then) / 60_000);
  if (minutes < 1) return t("timeJustNow");
  if (minutes < 60) return t("timeMinutesAgo", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("timeHoursAgo", { count: hours });
  const days = Math.floor(hours / 24);
  if (days < 7) return t("timeDaysAgo", { count: days });
  try {
    return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(then);
  } catch {
    return new Date(then).toISOString().slice(0, 10);
  }
}
