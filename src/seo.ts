/*
 * Search-engine metadata, shared by the page head (HomePage.vue) and the build (vite.config.ts
 * writes sitemap.xml from it). Relative imports only: the Vite config loads this file without
 * the `@` alias.
 *
 * Everything here must stay true to the page's "Where it stands" section: no ratings, no
 * reviews, no dates that were not observed, no platform pondlet has not run on.
 */
import { site } from './content/site'
import { DEFAULT_LOCALE, LOCALE_KEYS, LOCALES, type Locale } from './i18n/locales'

export const absoluteUrl = (path: string): string => `${site.origin}${path}`

/**
 * The pondlet build every capture on the page comes from (`src/content/captured/version.txt`
 * prints it; test/seo.test.ts holds the two together). It is the version the site describes,
 * not a release: pondlet has none.
 */
export const capturedFrom = { version: '0.0.1', commit: 'c6a3950' } as const

/**
 * Operating systems pondlet has really run on (Status: "it compiles for Unix and has run only on
 * Windows"). Add one only when pondlet has run there.
 */
export const operatingSystems = ['Windows'] as const

/** The social image of each language: 1200 x 630 PNG (test/dist.test.mjs reads the real size). */
export const ogImages: Record<Locale, { path: string; width: number; height: number; type: string }> = {
  en: { path: '/og.png', width: 1200, height: 630, type: 'image/png' },
  'zh-TW': { path: '/og-zh-tw.png', width: 1200, height: 630, type: 'image/png' },
}

export interface Alternate {
  hreflang: string
  href: string
}

/**
 * Every language version of the page, plus `x-default` for everyone else. The list is the same on
 * every page, so each page names all the others and itself: the hreflang links are reciprocal.
 */
export function alternates(): Alternate[] {
  return [
    ...LOCALE_KEYS.map((key) => ({ hreflang: LOCALES[key].hreflang, href: absoluteUrl(LOCALES[key].path) })),
    { hreflang: 'x-default', href: absoluteUrl(LOCALES[DEFAULT_LOCALE].path) },
  ]
}

/**
 * `sitemap.xml` for both languages, each `<url>` carrying the full alternate set. `lastmod` is a
 * W3C date (YYYY-MM-DD) and is left out when unknown rather than guessed.
 */
export function sitemapXml(lastmod?: string): string {
  if (lastmod !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(lastmod)) throw new Error(`lastmod must be YYYY-MM-DD, got ${lastmod}`)
  const links = alternates().map((a) => `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${a.href}"/>`)
  const urls = LOCALE_KEYS.map((key) =>
    ['  <url>', `    <loc>${absoluteUrl(LOCALES[key].path)}</loc>`, ...(lastmod ? [`    <lastmod>${lastmod}</lastmod>`] : []), ...links, '  </url>'].join('\n'),
  )
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n')
}

/**
 * Structured data for one language version: the website, this page, the software, its source and
 * its author (the repository owner, by GitHub handle only).
 */
export function jsonLd(locale: Locale, meta: { title: string; description: string; ogAlt: string }) {
  const info = LOCALES[locale]
  const pageUrl = absoluteUrl(info.path)
  const ids = {
    website: absoluteUrl('/#website'),
    software: `${pageUrl}#software`,
    source: `${site.repo}#source`,
    owner: site.owner.url,
  }
  const image = ogImages[locale]
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': ids.website,
        url: absoluteUrl('/'),
        name: 'pondlet',
        inLanguage: LOCALE_KEYS.map((key) => LOCALES[key].htmlLang),
        publisher: { '@id': ids.owner },
      },
      {
        '@type': 'WebPage',
        '@id': `${pageUrl}#webpage`,
        url: pageUrl,
        name: meta.title,
        description: meta.description,
        inLanguage: info.htmlLang,
        isPartOf: { '@id': ids.website },
        about: { '@id': ids.software },
        primaryImageOfPage: {
          '@type': 'ImageObject',
          url: absoluteUrl(image.path),
          width: image.width,
          height: image.height,
          caption: meta.ogAlt,
        },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': ids.software,
        name: 'pondlet',
        url: pageUrl,
        description: meta.description,
        applicationCategory: 'DeveloperApplication',
        operatingSystem: operatingSystems.join(', '),
        softwareVersion: capturedFrom.version,
        license: 'https://opensource.org/licenses/MIT',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        author: { '@id': ids.owner },
        softwareHelp: { '@type': 'CreativeWork', url: site.docs.home },
        image: absoluteUrl(image.path),
        sameAs: [site.repo],
      },
      {
        '@type': 'SoftwareSourceCode',
        '@id': ids.source,
        name: 'pondlet',
        codeRepository: site.repo,
        programmingLanguage: 'Rust',
        license: 'https://opensource.org/licenses/MIT',
        author: { '@id': ids.owner },
        targetProduct: { '@id': ids.software },
      },
      {
        '@type': 'Person',
        '@id': ids.owner,
        name: site.owner.handle,
        url: site.owner.url,
      },
    ],
  }
}

/** JSON for a `<script type="application/ld+json">` block: `<` is escaped so text can never close the element. */
export const jsonLdText = (data: unknown): string => JSON.stringify(data).replace(/</g, '\\u003c')
