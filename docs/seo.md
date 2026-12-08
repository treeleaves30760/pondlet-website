# Search-engine optimisation

What the site does for search engines and link previews, what a person must still do by hand
after launch, and how to check each item. The site is one product page in two languages:
`https://pondlet.treeleaves30760.com/` (English) and `/zh-tw/` (Traditional Chinese, Taiwan).

Rule for everything here: it stays true to the page's "Where it stands" section. pondlet is
pre-alpha, built from source, and has been tried with one real agent CLI (Codex) on Windows.
No ratings, no reviews, no invented dates, no platform it has not run on.

## What is done

| Item | Where | Checked by |
| --- | --- | --- |
| `lang` on each document (`en`, `zh-Hant-TW`); `lang="en"` on English runs inside the Chinese page that matter for screen readers: every terminal output, the team files, the graduation lines, the language switch | `src/i18n/locales.ts`, `TermText.vue`, `TomlView.vue`, `GraduateSection.vue`, `SiteHeader.vue` | `test/dist.test.mjs` (document `lang`) |
| One `h1` per page, headings never skip a level (h1 → h2 sections → h3 → h4) | components | `test/dist.test.mjs` |
| Title and meta description per language, written for what people search (running coding-agent CLIs such as Claude Code, Codex CLI and Gemini CLI as one team; terminal multi-agent tool; open source) and qualified as the Status section is (pre-alpha, from source, tried with Codex only) | `meta` in `src/i18n/messages/*.ts` | `test/dist.test.mjs` (exact titles, one description, its length) |
| Canonical URL on the real host, one per page | `src/pages/HomePage.vue`, `src/seo.ts` | `test/dist.test.mjs` |
| `hreflang` alternates `en`, `zh-TW` (Google documents language and language-region tags, not the three-part `zh-Hant-TW`; the page's own `lang` keeps the script), `x-default` (→ English) on both pages, reciprocal, absolute | `alternates()` in `src/seo.ts` | `test/seo.test.ts`, `test/dist.test.mjs` |
| `sitemap.xml` with both pages, the same alternates, and `lastmod` = the date of the last commit that changed `src/`, `public/` or `index.html` (left out when unknown, never guessed) | written by the build: `vite.config.ts` → `sitemapXml()` | `test/dist.test.mjs` (pages, alternates, date format, not in the future; in CI it must be present) |
| `robots.txt` allows everything and names the sitemap | `public/robots.txt` | `test/links.test.ts`, `test/dist.test.mjs` |
| 404 pages not indexed: `<meta name="robots" content="noindex">`, and `X-Robots-Tag: noindex` on `/404.html` and `/zh-tw/404.html`; Pages answers unknown paths with status 404 and the nearest 404 page up the tree, so a missing path under `/zh-tw/` gets the Chinese one | `public/404.html`, `public/zh-tw/404.html`, `public/_headers` | `test/dist.test.mjs` |
| Real pages indexable: `index, follow, max-image-preview:large`, no `noindex` anywhere in them | `HomePage.vue` | `test/dist.test.mjs` |
| Open Graph and Twitter card tags: absolute URLs, `og:locale` and `og:locale:alternate`, image type, width, height and alt; a social image per language | `HomePage.vue`, `ogImages` in `src/seo.ts` | `test/dist.test.mjs` reads the PNG header (1200 x 630) |
| JSON-LD (`@graph`): `WebSite`, `WebPage`, `SoftwareApplication` (free, MIT, `operatingSystem: Windows`, `softwareVersion: 0.0.1` = the build the captures come from, help = the documentation site), `SoftwareSourceCode` (repository, Rust, MIT), and the author/publisher as the repository owner's GitHub handle only | `jsonLd()` in `src/seo.ts`, inserted into the prerendered HTML by `vite.config.ts` (so it is not in the entry script) | `test/seo.test.ts`, `test/dist.test.mjs` |
| Documentation links go to `https://treeleaves30760.github.io/pondlet/<name>` (one page per `docs/<name>.md`, `docs/README.md` the root); source, roadmap and licence stay on GitHub; no `nofollow` | `src/content/site.ts` | `test/seo.test.ts`, `test/dist.test.mjs` |
| Every internal link (`/…`, `#…`) resolves to a built file or an element id | — | `test/dist.test.mjs` |
| Every `<img>` has `alt`, `width` and `height`; every inline SVG is either `role="img"` with a label whose ids exist, or `aria-hidden="true"` | components | `test/dist.test.mjs` |
| Caching and security headers for Cloudflare Pages: a year (`immutable`) for hashed `/assets/*`, revalidation (`max-age=0, must-revalidate`; never `no-transform`, which also stops Cloudflare from compressing the HTML) for the two pages, an hour for the social images; CSP, HSTS, COOP, `nosniff`, `DENY` framing, referrer and permissions policies | `public/_headers` | `test/dist.test.mjs` |
| Weight budget unchanged (HTML ≤ 80 KB gzipped per page, entry script ≤ 80 KB, later scripts ≤ 20 KB, stylesheet ≤ 24 KB) | — | `test/dist.test.mjs` |

### The head and render-blocking

The only render-blocking request is the one stylesheet (about 16 KB gzipped, hashed, cached for a
year). Lighthouse estimates 300 ms for it on its simulated slow 4G. Inlining it was considered and
not done: the CSP forbids inline styles unless their hash is listed, the Chinese page would grow
from about 59 to about 76 KB of its 80 KB budget, and the stylesheet could no longer be cached
across pages. The entry script is a module (deferred), the JSON-LD is a data block, and the font
preloads do not block rendering. The first paint showing a fallback font and the wrong hero
chapter is design work handled with the page's fonts, not a head problem.

### Rich results

Google shows a software rich result only with a rating or reviews; the site has neither and will
not invent them, so the JSON-LD is for understanding, not for a rich snippet. It should still
validate without errors.

## By hand, after launch (in order)

1. **Google Search Console**: add a *Domain* property for `treeleaves30760.com` (DNS TXT record
   in Cloudflare; covers every subdomain) or a *URL-prefix* property for
   `https://pondlet.treeleaves30760.com/` (verify with the DNS record, or with an HTML file:
   put the file Google gives in `public/` and deploy). Do not add a verification `<meta>` tag to
   the page unless the other methods fail.
2. **Submit the sitemap** in Search Console: `https://pondlet.treeleaves30760.com/sitemap.xml`.
3. **URL inspection** for `/` and `/zh-tw/`: *Test live URL*, then *Request indexing*.
4. **Bing Webmaster Tools**: add the site (it can import the Search Console property, or verify
   with a DNS CNAME or an XML file in `public/`), then submit the same sitemap. Bing's index also
   feeds DuckDuckGo and others. The site is verified by `public/BingSiteAuth.xml`, which must not
   be removed.
5. After a few days, Search Console's *Pages* report should list both pages as indexed, and the
   *International targeting* signals should show no `hreflang` errors.

## How to check each item on the live site

| Item | How |
| --- | --- |
| Titles, descriptions, canonical, `hreflang`, Open Graph | `curl -s https://pondlet.treeleaves30760.com/ \| grep -oE '<(title\|link rel="(canonical\|alternate)"\|meta (name\|property)="(description\|og:[a-z:_]+\|twitter:[a-z:]+)")[^>]*>'` (and the same for `/zh-tw/`) |
| JSON-LD | <https://search.google.com/test/rich-results> and <https://validator.schema.org/> with each page's URL: no errors |
| `hreflang` | Search Console's URL inspection, or any hreflang checker: each page lists both languages and `x-default`, and each target lists the page back |
| Sitemap and robots | `curl -s https://pondlet.treeleaves30760.com/sitemap.xml`; `curl -s https://pondlet.treeleaves30760.com/robots.txt`; Search Console's *Sitemaps* report says *Success* |
| 404 | `curl -sI https://pondlet.treeleaves30760.com/does-not-exist` → `404`; the body has `noindex` |
| Headers | `curl -sI https://pondlet.treeleaves30760.com/` and a file under `/assets/` (see the README's post-deploy checklist) |
| Link previews | Paste each URL into a chat app, or use a preview tool such as <https://www.opengraph.xyz/>: the title, description and the right language's image |
| Performance, accessibility, SEO scores | Chrome DevTools → Lighthouse, *Mobile*, each page; or <https://pagespeed.web.dev/> once live (field data appears only after enough visits) |
| Headings, `alt`, `lang` | `npm run build && npm run test:dist` locally; in the browser, the accessibility tree in DevTools |

## Not done, on purpose

- No `keywords` meta (ignored by search engines), no hidden text, no doorway pages, no
  `nofollow` on outbound links.
- No `aggregateRating`, `review`, `datePublished` or download URL in the JSON-LD: there is no
  rating, no review, no release and no package.
- No analytics or tag manager: the site loads nothing from other servers (a test enforces it).
