export const LANGUAGE_IDS = ["en", "el", "de", "es"] as const;

export type LanguageId = (typeof LANGUAGE_IDS)[number];

export const DEFAULT_LANGUAGE: LanguageId = "en";

export type Language = {
  id: LanguageId;
  label: string;
  script: string;
};

export const LANGUAGES: Record<LanguageId, Language> = {
  en: { id: "en", label: "English", script: "Latin alphabet" },
  el: { id: "el", label: "Greek", script: "Greek alphabet" },
  de: { id: "de", label: "German", script: "Latin alphabet" },
  es: { id: "es", label: "Spanish", script: "Latin alphabet" },
};
