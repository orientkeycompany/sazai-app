/** Arabic-Indic / Persian digits to ASCII and a decimal comma to a dot, for typed amounts. */
export function asciiNumber(text: string): string {
  return text
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[,\u066b]/g, ".");
}

/** Locale currency string; falls back to "CUR 12" when the currency code is unknown. */
export function money(value: number, currency: string, locale: string, maxDecimals = 2): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: maxDecimals,
    }).format(value);
  } catch {
    return `${currency} ${maxDecimals === 0 ? Math.round(value) : value}`;
  }
}
