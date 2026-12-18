/** Arabic-Indic / Persian digits to ASCII and a decimal comma to a dot, for typed amounts. */
export function asciiNumber(text: string): string {
  return text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[,٫]/g, ".");
}

/**
 * Forces Latin digits and ASCII separators on formatted text. The `-u-nu-latn` locale tag is not
 * honoured by every JS engine (Hermes on iOS ignores it for Kurdish), so output is normalised too.
 */
export function latinDigits(text: string): string {
  return text
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\u066c/g, ",")
    .replace(/\u066b/g, ".");
}

/** Round half away from zero. Hermes on iOS rounds halves to even (626.5 -> 626), so it is done here. */
export function roundHalfUp(value: number, decimals = 0): number {
  const factor = 10 ** decimals;
  const rounded = Math.round((Math.abs(value) + Number.EPSILON) * factor) / factor;
  return value < 0 ? -rounded : rounded;
}

/** Left-to-right isolate: keeps a number, sign and currency symbol in one run inside right-to-left text. */
const LRI = "⁦";
const PDI = "⁩";
export const isolateLtr = (text: string) => `${LRI}${text}${PDI}`;

/** Same language, Latin digits: counts, prices and dates then read the same in every language. */
export function latinLocale(locale: string): string {
  const base = (locale || "en").split("@")[0]!.replace(/_/g, "-");
  return base.includes("-u-") ? base : `${base}-u-nu-latn`;
}

const numberFormats = new Map<string, Intl.NumberFormat>();

function numberFormat(locale: string, maxDecimals: number): Intl.NumberFormat {
  const key = `${locale}|${maxDecimals}`;
  let format = numberFormats.get(key);
  if (!format) {
    try {
      format = new Intl.NumberFormat(latinLocale(locale), { maximumFractionDigits: maxDecimals });
    } catch {
      format = new Intl.NumberFormat("en", { maximumFractionDigits: maxDecimals });
    }
    numberFormats.set(key, format);
  }
  return format;
}

/** Whole or decimal number with grouping and Latin digits, isolated so RTL never reorders it. */
export function formatNumber(value: number, locale: string, maxDecimals = 0): string {
  return isolateLtr(latinDigits(numberFormat(locale, maxDecimals).format(Number.isFinite(value) ? roundHalfUp(value, maxDecimals) : 0)));
}

/** Percentage such as "42%", Latin digits, isolated for RTL. */
export function formatPercent(value: number, locale: string): string {
  return isolateLtr(`${latinDigits(numberFormat(locale, 0).format(Number.isFinite(value) ? roundHalfUp(value, 0) : 0))}%`);
}

/**
 * Amount with the workspace's currency code instead of a symbol ("627 USD"): the code is the same in
 * every language, never ambiguous ("$" is shared by many currencies) and cannot flip inside RTL text.
 * An unknown or missing currency falls back to USD, as the backend does.
 */
export function money(value: number, currency: string, locale: string, maxDecimals = 2): string {
  const code = (currency || "USD").trim().toUpperCase();
  const digits = Math.min(maxDecimals, currencyDigits(code));
  const amount = numberFormatFixed(locale, digits, roundHalfUp(Number.isFinite(value) ? value : 0, digits));
  return isolateLtr(`${amount} ${code}`);
}

/** Currencies with no minor unit (CLDR), and with three. Everything else uses two. */
const ZERO_DECIMAL = new Set(["BIF", "CLP", "DJF", "GNF", "IQD", "ISK", "JPY", "KMF", "KRW", "PYG", "RWF", "UGX", "UYI", "VND", "VUV", "XAF", "XOF", "XPF"]);
const THREE_DECIMAL = new Set(["BHD", "JOD", "KWD", "LYD", "OMR", "TND"]);

/** Minor-unit digits of a currency, from a fixed table so every JS engine agrees. */
export function currencyDigits(code: string): number {
  if (ZERO_DECIMAL.has(code)) return 0;
  return THREE_DECIMAL.has(code) ? 3 : 2;
}

/** Grouped number with at most `maxDecimals` decimals, keeping trailing zeros for money (1,234.50). */
function numberFormatFixed(locale: string, maxDecimals: number, value: number): string {
  const key = `fixed|${locale}|${maxDecimals}`;
  let format = numberFormats.get(key);
  if (!format) {
    try {
      format = new Intl.NumberFormat(latinLocale(locale), { minimumFractionDigits: maxDecimals, maximumFractionDigits: maxDecimals });
    } catch {
      format = new Intl.NumberFormat("en", { minimumFractionDigits: maxDecimals, maximumFractionDigits: maxDecimals });
    }
    numberFormats.set(key, format);
  }
  return latinDigits(format.format(value));
}
