# pondlet-website

The site of [pondlet](https://github.com/treeleaves30760/pondlet), served at
<https://pondlet.treeleaves30760.com>. pondlet runs the coding-agent CLIs you already have as one
team; it is pre-alpha and built from source. The site is one page, prerendered in two languages
with Vue 3, Vite and vite-ssg: English at `/` and Traditional Chinese at `/zh-tw/`, cross-linked
with `hreflang`, a header switcher, the sitemap and JSON-LD, in a light and a dark theme.

pondlet's documentation is published separately, at <https://treeleaves30760.github.io/pondlet/>
(built from the pondlet repository; this repository never builds or touches it). Every
documentation link on the page goes there; the source, roadmap and licence links go to GitHub.

The site shows the real product. Every line shown as pondlet's output is a file under
`src/content/captured/`, printed by pondlet and never edited by hand (tests hold the page to
those files). The paths in that output (`C:\work\…`) are a short neutral folder the example
teams were made in for the capture, and removed afterwards.

The built page has no inline scripts or styles and loads only same-origin assets, so it runs
under the strict Content-Security-Policy in `public/_headers`. Without JavaScript every section
is still in the HTML.

## Develop

Use Node.js 22 or newer (`.nvmrc`).

```sh
npm ci
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with hot reload. |
| `npm run lint` | ESLint over the repository. |
| `npm run typecheck` | `vue-tsc` type check. |
| `npm test` | Unit, component and render tests (Vitest, happy-dom). Excludes the built-site test. |
| `npm run build` | Prerenders both pages into `dist/` and writes `dist/sitemap.xml`. |
| `npm run test:dist` | Checks the `dist/` produced by the last `npm run build`. |
| `npm run test:screen` | The first screen in the installed Chrome, against `dist/`: the replay's panel at least 48 px above the fold at 1440 × 900, 1366 × 768, 1280 × 720 and 1920 × 1080 in both languages, the lede and buttons above the fold at 768 × 1024, whole lines in the transcript, nothing past the screen's edge. |
| `npm run preview` | Serves `dist/` locally. |
| `npm run fonts` | Rebuilds the font subsets in `src/assets/fonts/` (needs Python 3 with fontTools). |
| `npm run shots -- --out review/round-<n>` | Screenshots of the built site in every width, language and theme (system Chrome; `review/` is ignored by git). |

### Built-site test

```sh
npm run build && npm run test:dist
```

`test/dist.test.mjs` reads `dist/` and checks, for each page: the language, one title, one
description and one canonical on `https://pondlet.treeleaves30760.com`; that the page is
indexable; the reciprocal `hreflang` set (`en`, `zh-TW`, `x-default`); Open Graph and
Twitter tags with absolute URLs and the real size of the social image; the JSON-LD graph
(`WebSite`, `WebPage`, `SoftwareApplication`, `SoftwareSourceCode`, `Person`) and that it holds
no rating, review or invented date; one `h1` and no skipped heading level; a text alternative
for every image and labelled drawing; that every internal link resolves and every
documentation link is in the documentation site's form; that nothing loads from another origin;
the real output; the sitemap, `robots.txt`, the `noindex` 404 page, the headers; the weight
budget; and that nothing shipped names a user profile, a temp folder or the machine that built
it. `docs/seo.md` says what each search-engine item is and how to check it on the live site.

### Sitemap

`dist/sitemap.xml` is written by the build (`ssgOptions.onFinished` in `vite.config.ts`) from the
same locale table as the pages' `hreflang` links (`src/seo.ts`), so the two cannot drift. Its
`lastmod` is the date `SOURCE_DATE_EPOCH` gives when that is set, otherwise the date of the last
commit that changed `src/`, `public/` or `index.html`; with neither, `lastmod` is left out.

### Social images

`public/og.png` and `public/og-zh-tw.png` (1200 x 630) are screenshots of the built page's first
screen. After a change to the hero:

```sh
npm run build && node scripts/og.mjs && npm run build
```

Look at both images before committing them.

### Captured output

`scripts/capture/capture.ps1` (Windows, PowerShell) runs a pondlet build against stand-in agents
(`scripts/capture/stub.ps1`, a short script in place of each agent CLI; it calls no model) in a
throwaway config directory and writes every output verbatim. Its header says how to run it and
how to stop what it started. Copy the results into `src/content/captured/` unchanged.

## Deployment: Cloudflare Pages from GitHub Actions

The site is deployed by GitHub Actions with Wrangler's direct upload, not by Cloudflare's Git
integration. Every Cloudflare call runs inside Actions; building locally publishes nothing.

### Secrets

Two repository secrets (**Settings → Secrets and variables → Actions**):

| Secret | Value |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | API token with **Account → Cloudflare Pages → Edit** and **Zone → DNS → Edit** for the `treeleaves30760.com` zone. |
| `CLOUDFLARE_ACCOUNT_ID` | The Cloudflare account id that owns the Pages project and the zone. |

Only the deploy job's Cloudflare steps and the `cloudflare-domain` workflow receive them.

### Production deploys

`.github/workflows/ci.yml` runs on every push and pull request. On a push to `main` in
`treeleaves30760/pondlet-website` (never on pull requests or forks) it runs two jobs:

1. **`verify`**: lint, typecheck, unit tests, build and the built-site tests, then uploads `dist/`
   as the `dist` artifact (kept 7 days). It checks out the full history so the sitemap's
   `lastmod` is known.
2. **`deploy`** (after `verify` passes): first checks that both secrets exist. If either is
   missing the job ends green, with a notice and a job summary that say **not deployed: secrets
   missing**. Otherwise it downloads the artifact, so the deployed bytes are exactly the tested
   bytes, installs the Wrangler pinned in `package-lock.json`, creates the Pages project
   `pondlet-website` (production branch `main`) if the API answers 404, and runs
   `wrangler pages deploy dist --project-name pondlet-website --branch main` with the commit SHA.
   The deployment URL goes to the job summary. Deploys are serialised by the `pages-deploy`
   concurrency group and never cancelled mid-upload.

The project's own hostname is `pondlet-website.pages.dev`. Pages direct upload honours
`_headers` and the top-level `404.html`, which are all the routing the site needs: do not add an
SPA catch-all redirect (the built-site test fails if a `_redirects` file appears). Pull requests
get no preview deployment; they only run `verify`.

### Custom domain

`.github/workflows/cloudflare-domain.yml` is run by hand (**Actions → cloudflare-domain → Run
workflow**) with the same two secrets:

- **`check`** (read-only): lists the custom domains of `pondlet-website` with their status, the
  zone id of `treeleaves30760.com`, and the DNS record for `pondlet.treeleaves30760.com` (type,
  content, proxied). Any failed API call fails the job with Cloudflare's `errors[]` messages, so a
  token missing a permission shows up here first.
- **`attach`** (idempotent): attaches `pondlet.treeleaves30760.com` to `pondlet-website` if it is
  not attached, creates or corrects the proxied CNAME to `pondlet-website.pages.dev`, polls for
  up to about five minutes until Pages reports the domain `active`, then requests `/` and
  `/zh-tw/` and reports their status codes. If the domain is still pending when the job ends,
  run `attach` again later.

The hostname is registered on the project **before** the CNAME points at it: a CNAME to a Pages
project that has not registered the hostname can fail with a Cloudflare 522. Canonical URLs,
Open Graph tags, `robots.txt` and `sitemap.xml` name the production hostname even when the site
is reached at `pondlet-website.pages.dev`.

### Going live, in order

1. Create the repository and push `main`. The first `ci` run verifies and, with no secrets yet,
   ends green with "not deployed: secrets missing".
2. Add the two secrets, then re-run `ci` on `main` (**Actions → ci → Re-run all jobs**): it creates
   the project and deploys.
3. Run `cloudflare-domain` with `check`, then with `attach`.
4. Go through the post-deploy checklist below, then the search-engine steps in `docs/seo.md`.

## Post-deploy checklist

A local file server does not implement Cloudflare's `_headers` or 404 routing, so check these on
`https://pondlet-website.pages.dev/` and again on `https://pondlet.treeleaves30760.com/`:

- [ ] `curl -sI https://pondlet.treeleaves30760.com/` and `/zh-tw/` return `200` with the
      `Content-Security-Policy`, `Strict-Transport-Security` and
      `Cache-Control: public, max-age=0, must-revalidate` from `_headers`.
- [ ] Both pages answer compressed: `curl -sI -H 'Accept-Encoding: br, gzip' <page>` shows a
      `Content-Encoding` (`br` or `gzip`). Without one the page goes out as about 400 KB of plain
      HTML; `no-transform` in `_headers` does that, and `test/dist.test.mjs` refuses it.
- [ ] A file under `/assets/` returns `Cache-Control: public, max-age=31536000, immutable`.
- [ ] An unknown URL (for example `/does-not-exist`) returns **404** with the styled 404 page,
      not the home page with `200`; one under `/zh-tw/` (`/zh-tw/does-not-exist`) returns **404**
      with the Chinese one.
- [ ] `/sitemap.xml` and `/robots.txt` return `200`; the sitemap lists both pages.
- [ ] The browser console shows no CSP violation on either page, in both themes.
- [ ] The page works at desktop and phone widths, with JavaScript disabled, and with reduced
      motion; the copy buttons copy the exact commands; the language switch goes to the same
      section of the other page.
- [ ] The documentation links open pages of <https://treeleaves30760.github.io/pondlet/> (that
      site is deployed separately; until it is, they return 404).
- [ ] The link preview shows the title, description and the right social image for each
      language (paste the URL into a chat app or a preview tool).

## Repository layout

```text
index.html                 HTML shell
src/
  main.ts                  vite-ssg entry (hydrates the prerendered page)
  App.vue, routes.ts       router view; one route per language
  pages/HomePage.vue       page composition and the per-language head tags (@unhead/vue)
  seo.ts                   hreflang alternates, JSON-LD and sitemap.xml (shared with the build)
  i18n/                    locales and the en / zh-TW copy
  components/, pond/       header, sections, footer; the pond drawings and their motion
  content/site.ts          every outbound URL and every command shown on the page
  content/captured/        pondlet's real output, verbatim
  styles/, assets/         tokens, base styles, font subsets, screenshots of pondlet's page
public/                    copied verbatim: _headers, robots.txt, 404 page, favicon, social images
scripts/                   font subsets, social images, screenshots, motion frames, capture
test/                      Vitest suites; dist.test.mjs checks the built output
docs/seo.md                search-engine work, the manual steps after launch, how to check each
.github/workflows/
  ci.yml                   lint, typecheck, test, build, test:dist; deploy on main
  cloudflare-domain.yml    manual custom-domain check and attach
```

`ROADMAP.md` says what comes next; `STATE.md` is the state of the design work.

## Licence

MIT, see `LICENSE`.
