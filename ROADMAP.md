# Roadmap

The official site for pondlet. Reviewed by the jury twice (round 3, and the scored round 5 on
2026-12-05) and reworked after each. See `STATE.md` for what exists and what is weak. Nothing
is deployed.

## Now

The jury's next round, on the site after round 7 (my own rounds up to 8 are in `review/`).
`npm run build && npm run shots -- --out review/round-<n>` makes the stills;
`node scripts/motion.mjs --out review/round-<n>/motion` the frame sequences.

## Next, in order

| Step | What |
|---|---|
| 1 | The jury's findings on the round-7 rework |
| 2 | Page height at 1440: 14,1xx px against a target of about 11,100 (a fifth below 13,900). The cut needs a content decision (see STATE, weak parts): the Screens TUI at a capped size, or the graduation's line pairs and the Start outputs behind disclosures |
| 3 | When the owner decides: a capture of a real Codex team for the site, and the neutral capture folder; then the stand-in note can go where it no longer holds |
| 4 | zh mobile performance: LCP 3.9 s on the headline; try a smaller first-screen subset of the bold face |
| 5 | A person's pass: keyboard in Firefox and Safari, a screen reader, a real phone |
| 6 | Going live, after the owner's review: the public repository `treeleaves30760/pondlet-website` from one new root commit of the cleaned tree, the two Cloudflare secrets, a `ci` run on `main` (deploys to the Pages project `pondlet-website`), `cloudflare-domain` `check` then `attach` for `pondlet.treeleaves30760.com`, the README's post-deploy checklist. Prepared on `wp/seo-deploy`: CI with a deploy job that stays green without secrets, the domain workflow, `_headers`, README, LICENSE |
| 7 | After launch, by hand: Search Console and Bing Webmaster Tools, submit the sitemap, request indexing (`docs/seo.md`) |

## Rules that will not change

- The site shows the real product and claims nothing that is not shipped: no install command
  that does not work, no invented numbers, no testimonials.
- What does not carry over when graduating to KohakuTerrarium is shown, not hidden.
- Every outbound link lives in `src/content/site.ts` (a test enforces it).
- Anything shown as pondlet's output is a file under `src/content/captured/`, made by
  `scripts/capture/capture.ps1` (a test holds the page to the files); the graduation's line
  pairs are ranges of those files, checked by `test/graduation.test.ts`.
- No request to any other origin at run time (a test of the built HTML enforces it).
- The weight budget in `test/dist.test.mjs`: HTML at most 80 KB gzipped per page, the entry
  script at most 80 KB, every later script at most 20 KB, the stylesheet at most 24 KB (raised in
  round 7 from 12 and 16 KB for the drawn scenes, as the brief allowed; the entry stays at 80).

## Decided against

- Building the site before the product (the owner's decision, 2026-12-04).
- Inlining the stylesheet to remove the one render-blocking request: the CSP would need a style
  hash, the Chinese page would reach about 76 of its 80 KB budget, and the stylesheet could no
  longer be cached (`docs/seo.md`).
- A rating, reviews or a release date in the structured data: there are none.
- An editable team file with a TypeScript copy of `pondlet check`: a second implementation of
  the validator would be a claim the product does not make.
- A scroll-driven graduate section: scroll-jacking for one effect. (Delivery is scroll-scrubbed
  since round 7: the page scrolls normally and the scene follows; nothing is captured.) The case is sticky beside the
  line pairs, plays its four steps once when it comes into view, and "Again" replays them.
- A `subst` drive for short capture paths (round 5 asked for one): pondlet prints canonical
  paths, so `P:
eview-team` came out as the folder behind it. The teams were made in a folder
  of this site that names nothing private instead.
- A theme switch that avoids a frame of the system's theme on reload: it would need an inline
  script, which the CSP forbids.
- An install script or package-manager command: there is no release.
- Water behind every section (round 3 suggested considering it): long code and the loss list
  read best on the page's plain ground. The water fills the first screen and the delivery
  section (round 7), the header is its near edge, the footer returns to it.
- A pointer reaction that steers the replayed fish: only idle fish look, so the replay's states
  are never contradicted.
- A WebGL or canvas renderer for the koi: SVG holds 160 fps in headed Chrome, keeps the drawing
  crisp at 2560, and needs no dependency.
- Recolouring the TUI frame for contrast: it is a real frame in pondlet's own colours. Its
  dimmest greys (ANSI 240, and 245 on 237) fall below 4.5:1, which Lighthouse reports; that is
  a finding for pondlet's TUI, not something the site should hide by repainting it.
- A per-language split of the entry script: the two message files are about 8 KB gzipped of
  it; not worth a second page component.
