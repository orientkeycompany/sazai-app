import i18n from "i18next";

import { findLanguage } from "@/l10n/languages";

/** First-strong isolate: the text takes its own direction (Kurdish date RTL, phone number LTR) without moving its neighbours. */
const FSI = "⁨";
const PDI = "⁩";
/** Right-to-left mark: sets the direction of a line whose parts are all isolated. */
const RLM = "‏";

export const isolate = (text: string) => `${FSI}${text}${PDI}`;

/**
 * Joins short facts into one "a · b · c" line that reads correctly in every language. Each part is
 * isolated so a Latin order number, a phone number and a Kurdish "1 day ago" keep their own order,
 * and in a right-to-left UI the line starts on the right even when its first part is Latin.
 */
export function metaLine(parts: (string | number | null | undefined | false)[], language = i18n.language): string {
  const line = parts
    .filter((part): part is string | number => part !== null && part !== undefined && part !== false && part !== "")
    .map((part) => isolate(String(part)))
    .join(" · ");
  if (!line) return "";
  return findLanguage(language).rtl ? `${RLM}${line}` : line;
}

/** Removes the invisible direction marks, for tests and for text sent to the clipboard or the server. */
export const stripBidi = (text: string) => text.replace(/[⁦-⁩‎‏]/g, "");
