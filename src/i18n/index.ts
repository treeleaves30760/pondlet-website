import { inject, provide, type InjectionKey } from 'vue'
import { DEFAULT_LOCALE, LOCALES, type Locale, type LocaleInfo } from './locales'
import { en, type Messages } from './messages/en'
import { zhTW } from './messages/zh-TW'

export * from './locales'
export type { Messages }

export const MESSAGES: Record<Locale, Messages> = { en, 'zh-TW': zhTW }

export interface I18n {
  locale: Locale
  info: LocaleInfo
  t: Messages
}

const KEY: InjectionKey<I18n> = Symbol('i18n')

export function createI18n(locale: Locale): I18n {
  return { locale, info: LOCALES[locale], t: MESSAGES[locale] }
}

/** Called by the page: every component below it reads this locale. */
export function provideI18n(locale: Locale): I18n {
  const i18n = createI18n(locale)
  provide(KEY, i18n)
  return i18n
}

/** The page's locale, or English when a component is rendered on its own (tests). */
export function useI18n(): I18n {
  return inject(KEY, null) ?? createI18n(DEFAULT_LOCALE)
}
