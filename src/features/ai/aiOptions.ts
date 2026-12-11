import type { TFunction } from "i18next";

import type { PickerOption } from "@/components/ui/OptionPickerModal";
import { AI_LANGUAGE_OPTIONS, AI_LENGTHS, AI_TONES, type AiLanguage, type AiLength, type AiTone } from "@/data/models/ai";
import { APP_LANGUAGES } from "@/l10n/languages";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Language names stay native, so no per-language keys are needed. */
export function languageOptions(t: TFunction): PickerOption<AiLanguage>[] {
  return AI_LANGUAGE_OPTIONS.map((code) => ({
    value: code,
    label: code === "auto" ? t("aiLangAuto") : (APP_LANGUAGES.find((l) => l.acceptLanguage === code)?.native ?? code),
  }));
}

export function toneOptions(t: TFunction): PickerOption<AiTone>[] {
  return AI_TONES.map((v) => ({ value: v, label: t(`aiTone${cap(v)}`) }));
}

export function lengthOptions(t: TFunction): PickerOption<AiLength>[] {
  return AI_LENGTHS.map((v) => ({ value: v, label: t(`aiLength${cap(v)}`) }));
}
