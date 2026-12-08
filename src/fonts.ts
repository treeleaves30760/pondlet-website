/*
 * The font files the first screen needs. Importing them with `?url` makes Vite emit the same
 * hashed assets that `styles/fonts.css` references, so the page can preload exactly the files
 * the @font-face rules will fetch. The English page never needs the Chinese faces.
 */
import recursiveUrl from './assets/fonts/recursive.woff2?url'
import notoFirstUrl from './assets/fonts/noto-tc-400-first.woff2?url'
import notoBoldFirstUrl from './assets/fonts/noto-tc-700-first.woff2?url'
import headlineUrl from './assets/fonts/gensen-rounded-heavy-headline.woff2?url'
import type { Locale } from './i18n/locales'

const preload = (href: string) => ({
  rel: 'preload' as const,
  as: 'font' as const,
  type: 'font/woff2',
  href,
  crossorigin: '' as const,
})

/**
 * The Chinese page preloads its headline's own face (3.7 KB, the headline's characters only) and
 * the two small files that hold the rest of the first screen's characters (bold and regular;
 * about 24 KB each). The rest of the Chinese text comes from the `-rest` files, fetched when a
 * section that needs them is laid out.
 */
export function fontPreloads(locale: Locale) {
  return locale === 'en' ? [preload(recursiveUrl)] : [preload(recursiveUrl), preload(headlineUrl), preload(notoBoldFirstUrl), preload(notoFirstUrl)]
}
