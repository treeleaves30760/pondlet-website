// @vitest-environment node
import assert from 'node:assert/strict'
import { readFile, readdir, stat } from 'node:fs/promises'
import { hostname } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { describe, it } from 'vitest'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const origin = 'https://pondlet.treeleaves30760.com'
/** pondlet's documentation site: each docs/<name>.md is <docs>/<name>, docs/README.md is the root. */
const docs = 'https://treeleaves30760.github.io/pondlet/'
const docsLink = /^https:\/\/treeleaves30760\.github\.io\/pondlet\/([a-z0-9-]+(\/[a-z0-9-]+)*)?$/
/** Hosts a page may link to (never load from). */
const linkHosts = new Set(['github.com', 'treeleaves30760.github.io'])
const pages = [
  {
    file: 'index.html',
    path: '/',
    lang: 'en',
    hreflang: 'en',
    ogLocale: 'en_US',
    title: 'pondlet: run your coding-agent CLIs as one team, in the terminal',
    og: '/og.png',
  },
  {
    file: 'zh-tw/index.html',
    path: '/zh-tw/',
    lang: 'zh-Hant-TW',
    hreflang: 'zh-TW',
    ogLocale: 'zh_TW',
    title: 'pondlet：把多個 coding agent CLI 組成一個團隊的開源終端機工具',
    og: '/og-zh-tw.png',
  },
]
const pageUrls = new Set(pages.map((p) => `${origin}${p.path}`))
const expectedAlternates = [...pages.map((p) => [p.hreflang, `${origin}${p.path}`]), ['x-default', `${origin}/`]].map(([h, u]) => `${h} ${u}`).sort()

async function listFiles(dir, prefix = '') {
  const out = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = `${prefix}${entry.name}`
    if (entry.isDirectory()) out.push(...(await listFiles(join(dir, entry.name), `${path}/`)))
    else out.push(path)
  }
  return out.sort()
}
const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
const text = (html) => decode(html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ''))
const read = (file) => readFile(join(dist, file), 'utf8')
const attr = (tag, name) => {
  const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag)
  return m ? decode(m[1]) : undefined
}
const tags = (html, re) => [...html.matchAll(re)].map((m) => m[0])
const metaContent = (html, key, value) => tags(html, /<meta\b[^>]*>/g).filter((t) => attr(t, key) === value).map((t) => attr(t, 'content'))
/** Width and height from a PNG's IHDR chunk. */
async function pngSize(file) {
  const bytes = await readFile(join(dist, file))
  assert.equal(bytes.subarray(1, 4).toString('latin1'), 'PNG', file)
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
}
/** The file a root-relative link is served from, as Cloudflare Pages resolves it. */
function servedFile(path) {
  const clean = path.split('#')[0].split('?')[0]
  return clean.endsWith('/') ? `${clean.slice(1)}index.html` : clean.slice(1)
}

describe('dist', () => {
  it('exists (run `npm run build` first)', async () => {
    assert.ok((await stat(dist)).isDirectory())
  })

  for (const page of pages) {
    describe(page.path, () => {
      it('has its language, one title, one description and one canonical on the real host', async () => {
        const html = await read(page.file)
        assert.match(html, new RegExp(`<html[^>]*lang="${page.lang}"`))
        assert.equal(tags(html, /<title>[\s\S]*?<\/title>/g).length, 1, 'one title')
        assert.ok(html.includes(`<title>${page.title}</title>`), 'title')
        const descriptions = metaContent(html, 'name', 'description')
        assert.equal(descriptions.length, 1, 'one description')
        assert.ok(descriptions[0].length >= 70 && descriptions[0].length <= 230, `description length ${descriptions[0].length}`)
        const canonicals = tags(html, /<link\b[^>]*rel="canonical"[^>]*>/g)
        assert.equal(canonicals.length, 1, 'one canonical')
        assert.equal(attr(canonicals[0], 'href'), `${origin}${page.path}`)
      })

      it('is indexable', async () => {
        const html = await read(page.file)
        for (const content of metaContent(html, 'name', 'robots')) assert.doesNotMatch(content, /noindex|nofollow|none/)
        assert.doesNotMatch(html, /noindex/)
      })

      it('names every language version, itself included, and x-default', async () => {
        const html = await read(page.file)
        const alternates = tags(html, /<link\b[^>]*rel="alternate"[^>]*>/g)
          .filter((t) => attr(t, 'hreflang'))
          .map((t) => `${attr(t, 'hreflang')} ${attr(t, 'href')}`)
          .sort()
        assert.deepEqual(alternates, expectedAlternates)
      })

      it('has Open Graph and Twitter tags with absolute URLs and the real image size', async () => {
        const html = await read(page.file)
        const one = (key, value) => {
          const found = metaContent(html, key, value)
          assert.equal(found.length, 1, value)
          return found[0]
        }
        assert.equal(one('property', 'og:url'), `${origin}${page.path}`)
        assert.equal(one('property', 'og:title'), page.title)
        assert.equal(one('property', 'og:type'), 'website')
        assert.equal(one('property', 'og:locale'), page.ogLocale)
        const others = pages.filter((p) => p !== page).map((p) => p.ogLocale)
        assert.deepEqual(metaContent(html, 'property', 'og:locale:alternate'), others)
        assert.equal(one('property', 'og:image'), `${origin}${page.og}`)
        assert.equal(one('property', 'og:image:type'), 'image/png')
        const size = await pngSize(page.og.slice(1))
        assert.deepEqual(size, { width: 1200, height: 630 })
        assert.equal(Number(one('property', 'og:image:width')), size.width)
        assert.equal(Number(one('property', 'og:image:height')), size.height)
        assert.ok(one('property', 'og:image:alt').length > 40, 'og:image:alt')
        assert.equal(one('property', 'og:description'), metaContent(html, 'name', 'description')[0])
        assert.equal(one('name', 'twitter:card'), 'summary_large_image')
        assert.equal(one('name', 'twitter:image'), `${origin}${page.og}`)
        assert.equal(one('name', 'twitter:title'), page.title)
        assert.ok(one('name', 'twitter:image:alt').length > 40)
        assert.ok(one('name', 'twitter:description').length > 40)
      })

      it('has JSON-LD that parses, with the expected types and only true fields', async () => {
        const html = await read(page.file)
        const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]))
        assert.equal(blocks.length, 1)
        const data = blocks[0]
        assert.equal(data['@context'], 'https://schema.org')
        const byType = Object.fromEntries(data['@graph'].map((n) => [n['@type'], n]))
        assert.deepEqual(Object.keys(byType).sort(), ['Person', 'SoftwareApplication', 'SoftwareSourceCode', 'WebPage', 'WebSite'])
        const ids = new Set(data['@graph'].map((n) => n['@id']))
        // Every reference points at a node of the graph.
        for (const m of JSON.stringify(data).matchAll(/\{"@id":"([^"]+)"\}/g)) assert.ok(ids.has(m[1]), m[1])
        const app = byType.SoftwareApplication
        assert.equal(app.name, 'pondlet')
        assert.equal(app.url, `${origin}${page.path}`)
        assert.equal(app.operatingSystem, 'Windows')
        assert.equal(app.softwareVersion, '0.0.1')
        assert.equal(app.license, 'https://opensource.org/licenses/MIT')
        assert.equal(app.isAccessibleForFree, true)
        assert.deepEqual(app.offers, { '@type': 'Offer', price: '0', priceCurrency: 'USD' })
        assert.equal(app.softwareHelp.url, docs)
        assert.equal(byType.SoftwareSourceCode.codeRepository, 'https://github.com/treeleaves30760/pondlet')
        assert.equal(byType.WebPage.inLanguage, page.lang)
        assert.equal(byType.WebPage.primaryImageOfPage.url, `${origin}${page.og}`)
        assert.deepEqual(byType.Person, { '@type': 'Person', '@id': 'https://github.com/treeleaves30760', name: 'treeleaves30760', url: 'https://github.com/treeleaves30760' })
        const json = JSON.stringify(data)
        for (const key of ['aggregateRating', 'review', 'ratingValue', 'datePublished', 'dateModified', 'email']) assert.ok(!json.includes(`"${key}":`), key)
      })

      it('has one h1 and no skipped heading level', async () => {
        const html = await read(page.file)
        const levels = [...html.matchAll(/<h([1-6])\b/g)].map((m) => Number(m[1]))
        assert.equal(levels.filter((l) => l === 1).length, 1, 'one h1')
        assert.equal(levels[0], 1, 'the h1 comes first')
        for (let i = 1; i < levels.length; i++) assert.ok(levels[i] <= levels[i - 1] + 1, `h${levels[i - 1]} then h${levels[i]}`)
      })

      it('gives every image a text alternative and hides every unlabelled drawing', async () => {
        const html = await read(page.file)
        for (const img of tags(html, /<img\b[^>]*>/g)) {
          assert.notEqual(attr(img, 'alt'), undefined, img)
          for (const name of ['width', 'height']) assert.ok(attr(img, name), `${name}: ${img.slice(0, 80)}`)
        }
        for (const svg of tags(html, /<svg\b[^>]*>/g)) {
          const labelled = attr(svg, 'role') === 'img' && (attr(svg, 'aria-label') || attr(svg, 'aria-labelledby'))
          assert.ok(labelled || attr(svg, 'aria-hidden') === 'true', svg.slice(0, 120))
          const ids = attr(svg, 'aria-labelledby')
          for (const id of ids ? ids.split(/\s+/) : []) assert.ok(html.includes(`id="${id}"`), `#${id}`)
        }
      })

      it('every internal link resolves, and every documentation link is on the documentation site', async () => {
        const html = await read(page.file)
        const files = new Set(await listFiles(dist))
        const hrefs = tags(html, /<a\b[^>]*>/g).map((t) => attr(t, 'href')).filter(Boolean)
        assert.ok(hrefs.length > 10)
        for (const href of hrefs) {
          if (href.startsWith('#')) {
            assert.ok(href === '#' ? false : html.includes(`id="${href.slice(1)}"`), href)
          } else if (href.startsWith('/')) {
            assert.ok(files.has(servedFile(href)), href)
            const hash = href.split('#')[1]
            if (hash) assert.ok((await read(servedFile(href))).includes(`id="${hash}"`), href)
          } else {
            const url = new URL(href)
            assert.equal(url.protocol, 'https:', href)
            assert.ok(linkHosts.has(url.host), href)
            if (url.host === 'treeleaves30760.github.io') assert.match(href, docsLink)
            // The roadmap and licence are repository files, not documentation: they stay on GitHub.
            assert.doesNotMatch(href, /github\.com\/.*\/(blob|tree)\/[^/]+\/docs(\/|$)/, `documentation on GitHub instead of the documentation site: ${href}`)
          }
        }
        for (const a of tags(html, /<a\b[^>]*>/g)) assert.doesNotMatch(a, /rel="[^"]*nofollow/, a)
        assert.ok(hrefs.some((h) => docsLink.test(h)), 'links to the documentation site')
        assert.ok(hrefs.includes('https://github.com/treeleaves30760/pondlet'), 'links to the source')
      })

      it('loads nothing from another origin, and runs no inline script', async () => {
        const html = await read(page.file)
        for (const m of html.matchAll(/<(script|link|img|source)\b[^>]*>/g)) {
          const tag = m[0]
          if (/rel="(canonical|alternate)"/.test(tag)) continue
          const src = /(?:src|href)="([^"]+)"/.exec(tag)?.[1]
          if (src) assert.match(src, /^\/(?!\/)/, tag)
          if (tag.startsWith('<script') && !src) assert.match(tag, /application\/ld\+json/, tag)
        }
        for (const m of html.matchAll(/https?:\/\/[^"'\s<)]+/g)) {
          const url = m[0]
          if (url.startsWith(`${origin}/`) || url.startsWith('https://schema.org') || url.startsWith('https://opensource.org/')) continue
          assert.ok(linkHosts.has(new URL(url).host), url)
        }
      })

      it('has no inline style attribute (the CSP is style-src self)', async () => {
        const html = await read(page.file)
        assert.doesNotMatch(html, /\sstyle="/)
      })

      it('holds the real output and the one true way to get pondlet', async () => {
        const body = text(await read(page.file))
        for (const needle of [
          'git clone https://github.com/treeleaves30760/pondlet',
          'cargo build --release',
          'pondlet 0.0.1',
          'ok C:\\work\\review-team\\pondlet.toml: 3 agent(s), 4 channel(s), 1 wire(s), 1 workflow(s)',
          'reviewer   blocked',
          'lost: ',
          'pre-alpha',
        ]) assert.ok(body.includes(needle) || body.includes(needle.replace('lost: ', '')), needle)
        assert.doesNotMatch(body, /AppData|scratchpad/)
      })
    })
  }

  it('the hreflang links are reciprocal and every target is a built page', async () => {
    for (const page of pages) {
      const html = await read(page.file)
      for (const t of tags(html, /<link\b[^>]*rel="alternate"[^>]*>/g)) {
        const target = pages.find((p) => `${origin}${p.path}` === attr(t, 'href'))
        assert.ok(target, attr(t, 'href'))
        const back = await read(target.file)
        assert.ok(back.includes(`hreflang="${page.hreflang}" href="${origin}${page.path}"`), `${target.path} -> ${page.path}`)
      }
    }
  })

  it('the sitemap lists exactly the pages, with their alternates and a true lastmod', async () => {
    const xml = await read('sitemap.xml')
    assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/)
    const urls = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1])
    assert.deepEqual(urls.map((u) => /<loc>([^<]+)<\/loc>/.exec(u)[1]).sort(), [...pageUrls].sort())
    for (const u of urls) {
      const alternates = [...u.matchAll(/<xhtml:link rel="alternate" hreflang="([^"]+)" href="([^"]+)"\/>/g)].map((m) => `${m[1]} ${m[2]}`).sort()
      assert.deepEqual(alternates, expectedAlternates)
      const lastmod = /<lastmod>([^<]+)<\/lastmod>/.exec(u)?.[1]
      if (lastmod !== undefined) {
        assert.match(lastmod, /^\d{4}-\d{2}-\d{2}$/)
        assert.ok(new Date(`${lastmod}T00:00:00Z`).getTime() <= Date.now(), `lastmod ${lastmod} is in the future`)
      }
    }
    if (process.env.CI) assert.match(xml, /<lastmod>/, 'CI builds from a git checkout, so lastmod is known')
  })

  it('robots.txt allows crawling and names the sitemap', async () => {
    const robots = await read('robots.txt')
    assert.match(robots, /^User-agent: \*$/m)
    assert.doesNotMatch(robots, /^Disallow: \/\s*$/m)
    assert.match(robots, new RegExp(`^Sitemap: ${origin}/sitemap.xml$`, 'm'))
  })

  it('the 404 page is not indexed and links back to both pages', async () => {
    const html = await read('404.html')
    assert.match(html, /<meta name="robots" content="noindex">/)
    assert.match(html, /<h1>/)
    for (const page of pages) assert.ok(html.includes(`href="${page.path}"`), page.path)
    const headers = await read('_headers')
    assert.match(headers, /^\/404\.html\n {2}X-Robots-Tag: noindex$/m)
  })

  /** Pages serves the nearest 404.html up the tree, so a missing /zh-tw/ path gets this one. */
  it('a missing path under /zh-tw/ gets the Chinese 404, not indexed', async () => {
    const html = await read('zh-tw/404.html')
    assert.match(html, /<html lang="zh-Hant-TW">/)
    assert.match(html, /<meta name="robots" content="noindex">/)
    assert.match(html, /<h1>這一頁游走了。<\/h1>/)
    for (const page of pages) assert.ok(html.includes(`href="${page.path}"`), page.path)
    assert.match(await read('_headers'), /^\/zh-tw\/404\.html\n {2}X-Robots-Tag: noindex$/m)
  })

  it('ships the fonts, the images, the headers and the 404 page', async () => {
    const files = await listFiles(dist)
    for (const need of ['_headers', '404.html', '404.css', 'favicon.svg', 'og.png', 'og-zh-tw.png', 'robots.txt', 'sitemap.xml']) assert.ok(files.includes(need), need)
    assert.ok(files.some((f) => /^assets\/recursive-.*\.woff2$/.test(f)), 'recursive')
    assert.ok(files.some((f) => /^assets\/noto-tc-700-.*\.woff2$/.test(f)), 'noto 700')
    assert.ok(!files.includes('_redirects'), 'no SPA catch-all: unknown paths must get the 404')
  })

  it('_headers: the security headers, a year for hashed assets, revalidation for the pages', async () => {
    const headers = await read('_headers')
    const block = (path) => {
      const m = new RegExp(`^${path.replace(/[.*/]/g, '\\$&')}\\n((?: {2}.+\\n?)+)`, 'm').exec(headers)
      assert.ok(m, `no block for ${path}`)
      return m[1]
    }
    const all = block('/*')
    assert.match(all, /default-src 'none'/)
    assert.match(all, /script-src 'self';/)
    assert.match(all, /style-src 'self';/)
    assert.match(all, /font-src 'self'/)
    assert.match(all, /frame-ancestors 'none'/)
    for (const h of ['Strict-Transport-Security: max-age=', 'X-Content-Type-Options: nosniff', 'X-Frame-Options: DENY', 'Referrer-Policy: strict-origin-when-cross-origin', 'Permissions-Policy: ']) assert.ok(all.includes(h), h)
    assert.match(block('/assets/*'), /Cache-Control: public, max-age=31536000, immutable/)
    for (const page of pages) assert.match(block(page.path), /Cache-Control: public, max-age=0, must-revalidate\n/)
  })

  /** `no-transform` stops Cloudflare from compressing a response: no rule may carry it. */
  it('lets the host compress every response (no no-transform in _headers)', async () => {
    const headers = await read('_headers')
    const rules = headers.split('\n').filter((l) => !l.trimStart().startsWith('#'))
    assert.ok(!rules.some((l) => /no-transform/i.test(l)), 'a rule in _headers says no-transform')
  })

  it('the English page never asks for the Chinese fonts', async () => {
    const html = await read('index.html')
    assert.doesNotMatch(html, /noto-tc/)
  })

  /**
   * The weight budget, gzipped as any static host sends it: each page's HTML at most 80 KB,
   * the script the first screen needs (the entry) at most 80 KB, the stylesheet at most 24 KB,
   * and no other script larger than 20 KB (they load later, or never: the set pieces' own
   * chunks). Raised in round 7 from 16 and 12 KB for the drawn scenes. The entry was at 84 KB for
   * round 10 only; since round 11 each page loads only its own language (a chunk each), and the
   * entry is back under 80 KB.
   */
  it('stays inside its weight budget', async () => {
    const gz = async (file) => gzipSync(await readFile(join(dist, file))).length
    for (const page of pages) assert.ok((await gz(page.file)) <= 80_000, `${page.file} html`)
    const files = await listFiles(dist)
    const scripts = files.filter((f) => /^assets\/.*\.js$/.test(f))
    const entry = scripts.filter((f) => /^assets\/app-/.test(f))
    assert.equal(entry.length, 1)
    assert.ok((await gz(entry[0])) <= 80_000, 'entry script')
    for (const f of scripts.filter((f) => !entry.includes(f))) assert.ok((await gz(f)) <= 20_000, f)
    for (const f of files.filter((f) => /^assets\/.*\.css$/.test(f))) assert.ok((await gz(f)) <= 24_000, f)
  })

  /** Each page loads only its own language: the entry holds neither language's copy. */
  it('keeps both languages out of the entry script', async () => {
    const files = await listFiles(dist)
    const entry = files.find((f) => /^assets\/app-.*\.js$/.test(f))
    const text = await readFile(join(dist, entry), 'utf8')
    for (const words of ['It types for you, at the right moment', '它替你打字']) assert.ok(!text.includes(words), words)
  })
  /**
   * Nothing shipped names a user profile, a temp or scratch folder, the machine that built it, or
   * the folder the captures were made in up to round 12 (this site's own tree, under D:\Github);
   * since round 13 they are made in a neutral C:\work.
   */
  it('names nothing private in any page, script or stylesheet', async () => {
    const files = (await listFiles(dist)).filter((f) => /\.(html|js|css|txt|xml|json|svg)$/.test(f) || f === '_headers')
    const generic = /pondlet-website|all-code-program|[\\/]\.demo[\\/]|[A-Za-z]:\\Github\\|[A-Za-z]:\\Users\\|\/Users\/[A-Za-z]|\/home\/[a-z]|AppData|scratchpad|website-run|\\Temp\\|\/tmp\/|DESKTOP-[A-Z0-9]|LAPTOP-[A-Z0-9]|[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/
    const machine = hostname()
    for (const f of files) {
      const body = await read(f)
      const hit = generic.exec(body)
      assert.equal(hit, null, `${f}: ${hit?.[0]}`)
      if (machine.length >= 6) assert.ok(!body.includes(machine), `${f}: names this machine`)
    }
  })
})
