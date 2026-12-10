import rawCountries from "@/data/assets/workspace_countries.json";

export interface WorkspaceCountry {
  code: string;
  timezone: string;
  en: string;
  ckb: string;
  ar: string;
}

type RawCountryRow = [string, string, string, string, string];

export const WORKSPACE_COUNTRIES: readonly WorkspaceCountry[] = (
  rawCountries as RawCountryRow[]
).map(([code, timezone, en, ckb, ar]) => ({
  code,
  timezone,
  en,
  ckb,
  ar,
}));

export function getLocalizedCountryName(
  country: WorkspaceCountry,
  locale: string,
): string {
  if (locale === "ckb") return country.ckb;
  if (locale === "ar") return country.ar;
  return country.en;
}

export function findCountryByValue(
  value: string | null | undefined,
): WorkspaceCountry | undefined {
  if (!value) return undefined;
  const normalized = value.trim();
  if (!normalized) return undefined;
  return WORKSPACE_COUNTRIES.find(
    (c) =>
      c.code === normalized ||
      c.en === normalized ||
      c.ckb === normalized ||
      c.ar === normalized,
  );
}
