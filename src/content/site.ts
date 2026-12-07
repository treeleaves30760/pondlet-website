/**
 * Every outbound link of the site, and every command a visitor could copy. Nothing else in the
 * source names a URL (test/links.test.ts holds it to that).
 *
 * Checked on 2026-12-05: `git ls-remote https://github.com/treeleaves30760/pondlet` answers
 * without credentials (the repository is public, `main` at 8661c51), and so does
 * KohakuTerrarium's upstream. No release of pondlet is published.
 */
const owner = 'treeleaves30760'
const repo = `https://github.com/${owner}/pondlet`
const blob = `${repo}/blob/main`

/**
 * pondlet's documentation site. Each `docs/<name>.md` of the pondlet repository is published as
 * `<docsSite>/<name>` (no extension); `docs/README.md` is the root. Documentation links go
 * there, never to the Markdown files on GitHub (test/dist.test.mjs holds every built link to
 * that form). Source, roadmap and licence stay on GitHub.
 */
export const docsSite = `https://${owner}.github.io/pondlet`
const doc = (name: string) => `${docsSite}/${name}`

export const site = {
  /**
   * The site's address, chosen by the owner (2026-12-07): served by Cloudflare Pages from the
   * project `pondlet-website`. It is the only place the address is written in source. It ends up
   * in the built pages' canonical link, hreflang alternates, og:url, og:image, twitter:image and
   * the JSON-LD, in the sitemap the build writes, and in public/robots.txt (a static file;
   * test/links.test.ts checks it uses this same value).
   */
  origin: 'https://pondlet.treeleaves30760.com',
  /** The repository owner, named by GitHub handle only (the JSON-LD's author and publisher). */
  owner: { handle: owner, url: `https://github.com/${owner}` },
  repo,
  roadmap: `${blob}/ROADMAP.md`,
  licence: `${blob}/LICENSE`,
  docs: {
    home: `${docsSite}/`,
    gettingStarted: doc('getting-started'),
    concepts: doc('concepts'),
    teamFile: doc('team-file'),
    topAgent: doc('top-agent'),
    tui: doc('tui'),
    page: doc('page'),
    layouts: doc('layouts'),
    mods: doc('mods'),
    graduate: doc('graduate'),
    security: doc('security'),
    stateSources: doc('state-sources'),
  },
  examples: {
    teams: `${repo}/tree/main/examples/teams`,
    mods: `${repo}/tree/main/examples/mods`,
    layouts: `${repo}/tree/main/layouts`,
  },
  kohakuTerrarium: 'https://github.com/Kohaku-Lab/KohakuTerrarium',
} as const

/**
 * The commands the site tells a visitor to run. Each one is in pondlet's README or
 * docs/getting-started.md at the commit above, and the build was run from a fresh clone.
 */
export const commands = {
  clone: `git clone ${repo}`,
  cd: 'cd pondlet',
  project: 'cd path/to/your-project',
  build: 'cargo build --release',
  install: 'cargo install --path crates/pondlet',
  version: 'pondlet --version',
  initList: 'pondlet init --list',
  init: 'pondlet init --template review-team',
  check: 'pondlet check',
  up: 'pondlet up',
  ls: 'pondlet ls',
  run: 'pondlet run review "fix the failing test in parser.rs"',
  runLog: 'pondlet run log',
  tui: 'pondlet tui',
  page: 'pondlet page',
  down: 'pondlet down',
  graduate: 'pondlet graduate --to kt',
  skill: 'pondlet skill install',
} as const
