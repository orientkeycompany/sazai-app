export interface AppLanguage {
  code: string;
  acceptLanguage: string;
  native: string;
  english: string;
  sample: string;
  rtl: boolean;
}

export const APP_LANGUAGES: readonly AppLanguage[] = [
  {
    code: "ckb",
    acceptLanguage: "ckb",
    native: "کوردی (سۆرانی)",
    english: "Kurdish (Sorani)",
    sample: "بەیانی باش، بەخێربێیت بۆ Saz AI.",
    rtl: true,
  },
  {
    code: "ar",
    acceptLanguage: "ar",
    native: "العربية",
    english: "Arabic",
    sample: "صباح الخير، مرحباً بك في Saz AI.",
    rtl: true,
  },
  {
    code: "en",
    acceptLanguage: "en",
    native: "English",
    english: "English",
    sample: "Good morning, welcome to Saz AI.",
    rtl: false,
  },
  {
    code: "fr",
    acceptLanguage: "fr",
    native: "Français",
    english: "French",
    sample: "Bonjour, bienvenue sur Saz AI.",
    rtl: false,
  },
  {
    code: "tr",
    acceptLanguage: "tr",
    native: "Türkçe",
    english: "Turkish",
    sample: "Günaydın, Saz AI'a hoş geldiniz.",
    rtl: false,
  },
  {
    code: "es",
    acceptLanguage: "es",
    native: "Español",
    english: "Spanish",
    sample: "Buenos días, bienvenido a Saz AI.",
    rtl: false,
  },
  {
    code: "id",
    acceptLanguage: "id",
    native: "Bahasa Indonesia",
    english: "Indonesian",
    sample: "Selamat pagi, selamat datang di Saz AI.",
    rtl: false,
  },
  {
    code: "pt",
    acceptLanguage: "pt-BR",
    native: "Português (Brasil)",
    english: "Portuguese (Brazil)",
    sample: "Bom dia, bem-vindo ao Saz AI.",
    rtl: false,
  },
  {
    code: "de",
    acceptLanguage: "de",
    native: "Deutsch",
    english: "German",
    sample: "Guten Morgen, willkommen bei Saz AI.",
    rtl: false,
  },
  {
    code: "it",
    acceptLanguage: "it",
    native: "Italiano",
    english: "Italian",
    sample: "Buongiorno, benvenuto su Saz AI.",
    rtl: false,
  },
  {
    code: "ja",
    acceptLanguage: "ja",
    native: "日本語",
    english: "Japanese",
    sample: "おはようございます。Saz AI へようこそ。",
    rtl: false,
  },
  {
    code: "zh",
    acceptLanguage: "zh-CN",
    native: "简体中文",
    english: "Chinese (Simplified)",
    sample: "早上好，欢迎使用 Saz AI。",
    rtl: false,
  },
] as const;

export function findLanguage(code: string | undefined): AppLanguage {
  return (
    APP_LANGUAGES.find((lang) => lang.code === code) ??
    APP_LANGUAGES.find((lang) => lang.code === "en") ??
    APP_LANGUAGES[0]
  );
}
