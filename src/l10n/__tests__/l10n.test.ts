jest.mock(
  "@react-native-async-storage/async-storage",
  () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

import i18n from "../i18n";
import ar from "../ar.json";
import ckb from "../ckb.json";
import de from "../de.json";
import en from "../en.json";
import es from "../es.json";
import fr from "../fr.json";
import id from "../id.json";
import itLocale from "../it.json";
import ja from "../ja.json";
import { APP_LANGUAGES, findLanguage } from "../languages";
import pt from "../pt.json";
import tr from "../tr.json";
import zh from "../zh.json";

const LOCALES: Record<string, Record<string, string>> = {
  ckb,
  ar,
  en,
  fr,
  tr,
  es,
  id,
  pt,
  de,
  it: itLocale,
  ja,
  zh,
};

describe("l10n translations", () => {
  const englishKeys = Object.keys(en).sort();

  it("loads all 12 APP_LANGUAGES into i18next", () => {
    for (const lang of APP_LANGUAGES) {
      expect(i18n.hasResourceBundle(lang.code, "translation")).toBe(true);
    }
  });

  it("maps pt and zh to backend-supported Accept-Language tags", () => {
    expect(findLanguage("pt").acceptLanguage).toBe("pt-BR");
    expect(findLanguage("zh").acceptLanguage).toBe("zh-CN");
    expect(findLanguage("ckb").acceptLanguage).toBe("ckb");
  });

  it.each(Object.entries(LOCALES))(
    "locale %s has full key parity, key order, and valid placeholders",
    (code, bundle) => {
      const enOrder = Object.keys(en);
      expect(Object.keys(bundle)).toEqual(enOrder);

      for (const key of enOrder) {
        expect(typeof bundle[key]).toBe("string");
        expect(bundle[key].trim().length).toBeGreaterThan(0);

        const enPlaceholders = (en[key as keyof typeof en].match(/\{\{[^}]+\}\}/g) ?? []).sort();
        const curPlaceholders = (bundle[key].match(/\{\{[^}]+\}\}/g) ?? []).sort();
        expect(curPlaceholders).toEqual(enPlaceholders);
      }

      if (code === "ckb") {
        for (const [key, value] of Object.entries(bundle)) {
          expect(value).not.toMatch(/[\u064A\u0643\u0629]/);
          expect(value).not.toMatch(/ئینبۆکس|ئیببۆکس|کارگەیە/);
          expect(typeof key).toBe("string");
        }
      }

      expect(bundle.resendCodeCooldown).toContain("{{seconds}}");
      expect(bundle.termsSignIn).toContain("[terms]");
      expect(bundle.termsSignIn).toContain("[privacy]");
      expect(bundle.termsRegister).toContain("[terms]");
      expect(bundle.termsRegister).toContain("[privacy]");
      expect(bundle.legalTermsBody).toContain("## ");
      expect(bundle.legalPrivacyBody).toContain("## ");
    },
  );
});
