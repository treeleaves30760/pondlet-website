import type { RouteRecordRaw } from 'vue-router'
import HomePage from './pages/HomePage.vue'
import { LOCALE_KEYS, LOCALES } from './i18n/locales'

/** One prerendered page per language: `/` in English, `/zh-tw/` in Traditional Chinese. */
export const routes: RouteRecordRaw[] = LOCALE_KEYS.map((locale) => ({
  path: LOCALES[locale].path === '/' ? '/' : LOCALES[locale].path.replace(/\/$/, ''),
  name: locale,
  component: HomePage,
  props: { locale },
}))
