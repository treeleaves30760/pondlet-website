# Roadmap

The official site for pondlet. Reviewed by the jury twice (round 3, and the scored round 5 on
2026-12-05), then three more times (rounds 7, 12 and 13), and reworked after each. See `STATE.md`
for what exists and what is weak. Deployed at `https://pondlet-website.pages.dev` from `main`
(round 12, `0deb2e4`, is what is live; round 13 is not merged).

## Now

Round 13 is on `wp/round-13`, waiting for acceptance: every output recaptured in a neutral folder
(`C:\work`), the first screen held above the fold by a browser test (`npm run test:screen`), the
hero's choreography with no overlaps, the sections below the first screen composed as scenes,
the Chinese headline in its own face, SEO 100 (see STATE.md, "Round 13"). Round 12 is on `main`
and deployed (CI run 47902719568); the custom domain is not attached yet. `npm run build && npm
run shots -- --out review/round-<n> --full` makes the stills; `--walk --widths 360` the phone
walk-through; `node scripts/motion.mjs --out review/round-<n>/motion` the frame sequences.

## Next, in order

Notes from the acceptance of round 13, for the next round:

- Delivery's bank still carries a bare "you" tag while the hero says "you are here": one voice.
- The choreography test's "near its place" bound (460 units of a 1000-unit pond) proves little:
  make it relative (a resting fish nearer its own place than any other fish's place, or inside its
  own lane).
- The captured `pondlet check` in Team file shows the note about Codex's update prompt, which a
  newcomer cannot place: capture `check` for a team that does not run Codex, or one sentence beside
  it (the output itself is never edited).
- The Chinese page at 360 shifts by 0.18 on about half the cold throttled loads (also in round
  12): diagnose.
- The hero's extra 70 ms of blocking time (Lighthouse phone, en) and the entry script at 72 of
  80 KB.
- The label rule in motion: five cases are held at their measured levels (`NOT_YET_ZERO` in
  `test/tags.test.ts`, 50 of 92,096 frames); decided on acceptance to keep them, since nothing a
  visitor sees breaks the rule any more and tuning moves breaches rather than removing them.

| Step | What |
|---|---|
| 1 | The glass case on a phone: no label touches anything any more (round 12), but at 11 px several stand off on long leaders across the pond; consider a larger phone drawing of the floor alone after the lid closes |
| 2 | Page height at 1440: 14,764 px after round 12 (from 16,426). Further cuts need a content decision: Delivery's scroll travel (2.4 screens) and Graduate's six line pairs are the largest parts left |
| 3 | One world for the middle: the team pond, the state tiles, the screens and the glass case are designed moments now but separate panels on the ground; tie them as the hero and Delivery are tied to the water |
| 4 | When the owner decides: a capture of a real Codex team for the site (the capture folder is neutral since round 13); then the stand-in note can go where it no longer holds |
| 5 | zh mobile performance: on the deployed, compressed page Lighthouse 83–95, LCP 2.6–3.5 s on the headline; try a smaller first-screen subset of the bold face |
| 6 | Chinese line breaks: the build's break marks come from ICU's dictionary plus a hand list (`src/i18n/zhbreak.ts`); new copy must be checked in Chrome (the round-12 zhcheck) and the list extended where a word is split |
| 7 | A person's pass: keyboard in Firefox and Safari, a screen reader, a real phone |
| 8 | The custom domain: the site is live on `pondlet-website.pages.dev` (every push to `main` is verified and deployed by `ci`; round 12 checked there: both pages `br`, both 404 pages in their language). Still to come, when the owner says: `cloudflare-domain` `check` then `attach` for `pondlet.treeleaves30760.com`, and the README's post-deploy checklist on that host |
| 9 | After launch, by hand: Search Console and Bing Webmaster Tools, submit the sitemap, request indexing (`docs/seo.md`) |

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
  since round 7, pinned since round 11: the page scrolls normally and the scene follows; nothing is captured.) The case plays its four steps once when it comes into view, and "Again" replays them.
- A `subst` drive for short capture paths (round 5 asked for one): pondlet prints canonical
  paths, so `P:\review-team` came out as the folder behind it. The teams were made in a folder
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
