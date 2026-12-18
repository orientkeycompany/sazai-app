import { currencyDigits, formatNumber, formatPercent, isolateLtr, latinDigits, latinLocale, money, roundHalfUp } from "@/core/utils/money";
import { formatDate } from "@/core/utils/time";

const strip = (text: string) => text.replace(/[⁦⁩]/g, "");

describe("number and date formatting", () => {
  it("pins Latin digits for every UI language", () => {
    expect(latinLocale("ar")).toBe("ar-u-nu-latn");
    expect(latinLocale("ckb")).toBe("ckb-u-nu-latn");
    expect(latinLocale("en")).toBe("en-u-nu-latn");
    expect(latinLocale("")).toBe("en-u-nu-latn");
  });

  it("rewrites native digits and separators that an engine leaves in", () => {
    expect(latinDigits("\u0663\u0667")).toBe("37");
    expect(latinDigits("\u06f1\u06f2\u066c\u06f3\u06f4\u06f5\u066b\u06f5")).toBe("12,345.5");
    expect(latinDigits("US$ 627")).toBe("US$ 627");
  });

  it("formats counts and percentages without native digits", () => {
    for (const locale of ["en", "ar", "ckb", "fa"]) {
      expect(strip(formatNumber(1234567, locale))).not.toMatch(/[٠-٩۰-۹]/);
      expect(strip(formatPercent(42, locale))).toMatch(/42/);
      expect(strip(formatPercent(42, locale))).not.toMatch(/[٠-٩۰-۹]/);
    }
    expect(strip(formatNumber(1500, "en"))).toBe("1,500");
  });

  it("keeps currency in Latin digits and isolated from right-to-left text", () => {
    const text = money(627, "USD", "ar", 0);
    expect(text.startsWith("⁦")).toBe(true);
    expect(text.endsWith("⁩")).toBe(true);
    expect(strip(text)).not.toMatch(/[٠-٩۰-۹]/);
    expect(strip(text)).toMatch(/627/);
    expect(strip(money(1234.5, "USD", "en"))).toBe("1,234.50 USD");
    expect(strip(money(627, "iqd", "ckb", 0))).toBe("627 IQD");
    expect(strip(money(5, "", "en", 0))).toBe("5 USD");
  });

  it("rounds halves away from zero on every engine", () => {
    expect(roundHalfUp(626.5)).toBe(627);
    expect(roundHalfUp(-626.5)).toBe(-627);
    expect(roundHalfUp(2.345, 2)).toBe(2.35);
    expect(strip(money(626.5, "USD", "en", 0))).toBe("627 USD");
    expect(strip(formatNumber(0.5, "en"))).toBe("1");
  });

  it("uses each currency's own decimal places", () => {
    expect(currencyDigits("IQD")).toBe(0);
    expect(currencyDigits("USD")).toBe(2);
    expect(currencyDigits("KWD")).toBe(3);
    expect(strip(money(15000, "IQD", "ckb"))).toBe("15,000 IQD");
    expect(strip(money(12500000, "IQD", "en", 2))).toBe("12,500,000 IQD");
    expect(strip(money(1500, "JPY", "en"))).toBe("1,500 JPY");
    expect(strip(money(1.5, "KWD", "en", 3))).toBe("1.500 KWD");
    expect(strip(money(1.5, "KWD", "en"))).toBe("1.50 KWD");
    expect(strip(money(10.5, "USD", "en", 0))).toBe("11 USD");
  });

  it("falls back for an unknown currency and for non-finite numbers", () => {
    expect(strip(money(5, "ZZZZ", "en", 0))).toBe("5 ZZZZ");
    expect(strip(formatNumber(Number.NaN, "en"))).toBe("0");
  });

  it("formats dates in Latin digits and tolerates bad input", () => {
    expect(formatDate(null, "ar")).toBe("");
    expect(formatDate("not a date", "en")).toBe("");
    expect(strip(formatDate("2026-12-17T10:00:00Z", "ar"))).not.toMatch(/[٠-٩۰-۹]/);
    expect(isolateLtr("1")).toBe("⁦1⁩");
  });
});
