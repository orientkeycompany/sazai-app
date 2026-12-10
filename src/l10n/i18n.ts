import AsyncStorage from "@react-native-async-storage/async-storage";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import ar from "./ar.json";
import ckb from "./ckb.json";
import de from "./de.json";
import en from "./en.json";
import es from "./es.json";
import fr from "./fr.json";
import id from "./id.json";
import it from "./it.json";
import ja from "./ja.json";
import { APP_LANGUAGES } from "./languages";
import pt from "./pt.json";
import tr from "./tr.json";
import zh from "./zh.json";

const LOCALE_STORAGE_KEY = "saz.mobile.locale";
const VALID_CODES = new Set(APP_LANGUAGES.map((l) => l.code));

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources: {
      ckb: { translation: ckb },
      ar: { translation: ar },
      en: { translation: en },
      fr: { translation: fr },
      tr: { translation: tr },
      es: { translation: es },
      id: { translation: id },
      pt: { translation: pt },
      de: { translation: de },
      it: { translation: it },
      ja: { translation: ja },
      zh: { translation: zh },
    },
    lng: "en",
    fallbackLng: "en",
    interpolation: {
      escapeValue: false,
    },
  });
}

export async function hydrateLocale(): Promise<string> {
  try {
    const saved = await AsyncStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved && VALID_CODES.has(saved)) {
      await i18n.changeLanguage(saved);
      return saved;
    }
  } catch {
    // Ignore storage read errors.
  }
  return i18n.language || "en";
}

export async function setAppLocale(code: string): Promise<void> {
  const next = VALID_CODES.has(code) ? code : "en";
  await i18n.changeLanguage(next);
  try {
    await AsyncStorage.setItem(LOCALE_STORAGE_KEY, next);
  } catch {
    // Ignore storage write errors.
  }
}

export default i18n;
