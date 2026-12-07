export type Locale = 'en' | 'zh-TW'

export interface LocaleInfo {
  /** Root-relative URL of the page in this language; the canonical URL appends it to the origin. */
  path: string
  /** BCP 47 tag for `<html lang>`. */
  htmlLang: string
  /** Tag for `<link rel="alternate" hreflang>`. */
  hreflang: string
  ogLocale: string
  /** The language's own name, for the switcher. */
  name: string
}

export const DEFAULT_LOCALE: Locale = 'en'

export const LOCALES: Record<Locale, LocaleInfo> = {
  en: { path: '/', htmlLang: 'en', hreflang: 'en', ogLocale: 'en_US', name: 'English' },
  'zh-TW': { path: '/zh-tw/', htmlLang: 'zh-Hant-TW', hreflang: 'zh-TW', ogLocale: 'zh_TW', name: '繁體中文' },
}

export const LOCALE_KEYS = Object.keys(LOCALES) as Locale[]
