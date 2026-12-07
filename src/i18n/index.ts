import { inject, provide, type InjectionKey } from 'vue'
import { DEFAULT_LOCALE, LOCALES, type Locale, type LocaleInfo } from './locales'
import type { Messages } from './messages/en'

export * from './locales'
export type { Messages }

/*
 * Each page ships only its own language: the messages are a chunk per language, loaded before
 * the page is rendered or hydrated (the router waits for it, see main.ts), never both. Tests and
 * the build's head take both from `i18n/all.ts`.
 */
const loaded: Partial<Record<Locale, Messages>> = {}

export function registerMessages(locale: Locale, messages: Messages): void {
  loaded[locale] = messages
}

export async function loadMessages(locale: Locale): Promise<Messages> {
  const have = loaded[locale]
  if (have) return have
  const messages = locale === 'zh-TW' ? (await import('./messages/zh-TW')).zhTW : (await import('./messages/en')).en
  loaded[locale] = messages
  return messages
}

export interface I18n {
  locale: Locale
  info: LocaleInfo
  t: Messages
}

const KEY: InjectionKey<I18n> = Symbol('i18n')

export function createI18n(locale: Locale): I18n {
  const t = loaded[locale]
  if (!t) throw new Error(`messages for ${locale} are not loaded`)
  return { locale, info: LOCALES[locale], t }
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
