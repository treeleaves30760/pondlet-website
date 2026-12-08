# pondlet-website — handover state

Date: 2026-12-08. Built, given an outside design review five times (round 3, the scores of round 5,
round 7, the fourth review before round 12, the fifth before round 13), and reworked after each.
Internal review evidence is kept in `review/` (git-ignored: `npm run shots` makes it again).
Deployed from `main` to `https://pondlet-website.pages.dev` (round 12, `0deb2e4`, is live; round 13
is on `wp/round-13`, not merged); the custom domain is not attached. Captures are from pondlet at
648091a (round 13); the claims in the copy were checked against pondlet's docs at c6a3950.

## Round 13 (2026-12-08, branch wp/round-13): the fifth review

The fifth review scored the deployed round 12 at 6.71 (design 6.4, usability 6.9, creativity 7.2,
content 6.4): over the Honorable Mention line for the first time, "the art direction is carried in
about 40 % of the page". Evidence: `review/round-13/` (git-ignored).

1. **Recapture in a neutral folder.** Every output and every screenshot of pondlet's page was
   taken again from pondlet 648091a, pondlet's `main` at the end of the round (taken first from
   767b87f; the two differ only in times, pids, ids and ages), built into a scratch target
   (`-j 4`), stand-in agents only,
   the teams in `C:\work` (made for the capture, removed after it), config and outputs in a
   scratch folder. `capture.ps1` refuses a root that exists; `finish.ps1` captures `down` and
   `serve stop` and checks by pid that the daemon and agents are gone. In substance the output is
   unchanged; the run took four seconds instead of three, and the hero's caption says so. The
   private-string tests now refuse `pondlet-website`, `all-code-program`, `\.demo\` and a drive's
   `\Github\`.
2. **The first screen.** The panel (caption and controls included) ends 53 px above the fold at
   1440×900, 1366×768 and 1280×720 and 56 px at 1920×1080, in both languages (before: 13 / −18 px
   at 1440, −101 to −142 px on the shorter screens): headline and lede scale with the height too,
   the transcript is a whole number of lines (9; 10 from 1000 px tall; 6 below 820) that snaps by
   line and wraps long lines with a hanging indent. `npm run test:screen` (Chrome against `dist/`,
   also in CI) holds it, with the 768 buttons above the fold and nothing past the screen's edge.
   768: headline, lede, buttons, then the pond. Nothing moves after it arrives: the panel fades in
   where it stands (it slid 22 px), its width no longer follows the chapters' words (a late font
   changed its height), the theme control is a switch named "Dark theme" (`aria-pressed`, a sun or
   moon by CSS from the first paint) whose width never changes, and the header's right group keeps
   one width. Cold throttled load at 1440: panel and nav still from the first styled frame (nav
   1.2 px at the English font swap). "you" is a plate on the bank: "you are here" with a ring.
   The light theme leaves the water dark on purpose: the hero, Delivery and the footer are the
   pond, and the pond is the same at night and by day; the ground and its sections follow the
   theme.
3. **Choreography: no overlaps** (the ceiling of rounds 10-12 is reversed). A fish, its tag and
   its leader move as one unit and units are kept apart whole; working fish swim figure-of-eight
   laps fitted to the open water at each size; resting fish drift near their places; right of way
   blocked > working > the rest, with a second's look-ahead; tags prefer a cone ahead of the fish
   and a last repair moves a tag or a fish a few units. `test/tags.test.ts`, 8 widths × 2
   languages, every frame twice round, boxes measured in Chrome (`test/fixtures/hero-boxes.ts`):
   fish bodies never meet (fins touch by at most 4 units), zero breaches; tags **not yet zero**:
   50 of 92,096 frames in 5 of 16 cases (en 390 12, zh-TW 390 23, en 1280 10, en 1366 2, zh-TW
   1920 3), each held at its level (`NOT_YET_ZERO`). In Chrome, one real loop each at 360, 768,
   1440 and 2560 in both languages: no tag on a tag, pad or pad name, no leader across a tag, no
   fish over a fish (round 12: fish overlapped up to 740 px² at 1440, 468 at 768). The first
   version cost 8-13× more per frame (TBT 350-640 ms); now per frame in node 0.45 ms mean, 1.15
   p95, 7 ms max at 1440 (round 12: 0.36 / 0.62 / 2.5). `test/choreography.test.ts` holds pace,
   turning, the bank and nearness to place.
4. **Below the first screen.** Every water edge is a bank (`Shore.vue`), never a gradient band.
   Team, Screens, Try it and Graduate open with a composed full-width moment; Try it is a stream
   with eight stepping stones. Delivery's opening has "800 ms" as its figure (the display moment
   below the fold); Status recomposed across the width. Graduate: one pair on the page, the other
   five behind a disclosure, labels inside the glass, the case whole under the header, "Again" by
   the case. Heading ornaments vary by section. Ledes at body size, three sizes per section (the
   lower half of Delivery keeps its own). Lists come up in sequence as they scroll in (CSS, off
   under reduced motion). At 360 an anchored page no longer overflows (42 px).
5. **Chinese headline.** Stills of both options: `review/round-13/zh-headline.png`. Built: GenSen
   Rounded 2 TW Heavy (SIL OFL 1.1) for the Han, cut to the headline's 12 characters (3.7 KB,
   preloaded on the Chinese page), "coding agent" in Recursive. The other option, one voice by
   wording (寫程式助手, all in Noto 900), loses the term the rest of the page uses.
6. **SEO 92 → 100.** The only failing audit was `robots-txt`: Lighthouse fetches it from inside the
   page and `connect-src 'none'` blocked it. `connect-src 'self'` lets the page's own scripts
   request this origin only. Measured locally with the CSP served: 92/92 → 100/100.

Gate: lint, types, 197 unit tests (16 files), build, 35 dist tests, `npm run test:screen` held.
Gzipped: HTML 63.2 / 68.6 KB (80); entry 72.0 KB (80; 65.6 before, the choreography); largest
later script 9.9 KB (20); CSS 21.7 KB (24). Page height at 1440: 14,764 → 12,409 px (en), 14,778 →
12,384 (zh); at 390: 20,058 → 17,340 (en), 19,657 → 16,943 (zh). Lighthouse phone, local gzip with
the CSP, two runs, against round 12's build in the same minutes (load 8 %): en 92/92 (TBT 120 ms)
against 94/94 (50 ms); zh 86/85 (240-260 ms) against 85/89 (150-280 ms); accessibility, best
practices, SEO 100. Cold throttled load (1.6 Mbps, CPU ×4), CLS 0 at 1440 and 360 in both
languages, except an intermittent shift at 360 zh: **0.18**, about half the runs, at 2.1-2.9 s,
from a node covering the screen under the header that is gone from the page by the time it is
reported (replaced, as a hydration replaces a node). Round 12's build shows the same shift (3 of 3
runs, with the panel moving too); not diagnosed this round. Load: 4-27 % while measured.

Still short of the winners (my own reading):

- The tags are not at zero in five cases, and long leaders still cross other fish often (counted,
  not asserted): on a phone the three tags stand in a column below the school, joined by long
  lines; it reads as a diagram.
- Delivery below its opening keeps its own type sizes, and its pinned scene is still 2.4 screens
  of scroll.
- The middle is now scenes, but Team and Status are still mostly text beside a picture; the page
  is one sixth shorter, not yet a third.
- The hero costs more main-thread time than in round 12 (TBT +70 ms en); the entry script grew by
  6.4 KB.
- Captures are still stand-ins; a real Codex team waits on the owner.
- An intermittent layout shift of 0.18 on the Chinese page at 360 on a cold throttled load (also in
  round 12), not yet diagnosed.
- No person has used it with a keyboard in Firefox or Safari, a screen reader or a real phone.

## Round 12 (2026-12-08, branch wp/round-12): the fourth review

The fourth review scored the deployed site 6.49 of 10 (design 6.3, usability 6.5, creativity 7.0,
content 6.2): "the art direction stops and the rest reads as well-styled documentation".
Evidence: `review/round-12/` (git-ignored).

1. **Compressed pages** (landed alone, `fe4408c`, deployed). `no-transform` in `_headers` kept
   Cloudflare from compressing the two pages: `/` went out as 403,326 bytes with no
   `Content-Encoding`. Now `br`: 52,828 bytes for `/`, 56,381 for `/zh-tw/`. Lighthouse phone on
   the deployed pages, two runs each: en 80/80 → 98/98 (LCP 3.9–4.0 → 2.1 s), zh 78/66 → 95/83
   (LCP 4.2–5.1 → 2.6–3.5 s). A dist test refuses `no-transform`; the README's post-deploy
   checklist asks for a `Content-Encoding`. (`robots-txt` fails only on `pages.dev`, where
   Lighthouse cannot fetch it; the file is served.)
2. **Defects.**
   - Hero on a phone: the pond is no longer pinned, so the panel never slides under it. Pond and
     panel fit one screen (724 of 783 px at 390×844, 723 of 739 at 360×800); choosing a chapter
     with the pond out of sight scrolls it back. Measured in 50 px steps, both languages and
     themes: no overlap at any position.
   - Delivery: the action (every label and thing at every moment, `ACTION`) is scaled into a
     slot: on a wide screen the grid's second column, at most 56rem, centred; on a narrow one
     everything above the words, standing on its bottom edge (no empty band). In Chrome the action
     spans x 656–1330 of 1440 and 1167–2017 of 2560.
   - Delivery labels: every label and thing is a box (`sceneItems`), and the drawing places its
     chips by the same rules. The state chip rides above the fish's highest point; quiet and
     delivered stack on it. `#review` sits above its pad. The card fades at the bank instead of
     flying under the prompt, and the fades are retimed. `test/delivery.test.ts` sweeps scene
     time by 0.005 at every label scale from 1 to 1.25, in both languages: nothing within 4 px.
     A Chrome scrub at 360, 768, 1440 and 2560, in both languages: nothing within 3 px.
     The four stills (reduced motion) show the whole action and are drawn two by two from 1100 px,
     in one column below that, and edge to edge on a phone. Their label scale is at most 1.21.
   - Graduate's case: each label takes the nearest clear place, from its preferred places and then
     a grid. It keeps 5 px from other labels and 2.5 px from outlines, pads and the wire's own
     line. A leader may cross only what it names, and labels that still touch are re-placed
     earlier. On a phone the case runs edge to edge. `test/terrarium.test.ts` sweeps every svg
     width from 340 to 900 px. Two-line row labels in the map get text leading.
   - Chinese typography: the build places U+200B between the words of the Chinese copy (ICU's
     dictionary plus the copy's own words it splits, `src/i18n/zhbreak.ts`), keeps a numeral, its
     measure word and its noun together, and the page sets `keep-all`. Measured in Chrome, breaks
     between two Han characters with no break mark: 87/75/22/33 → 0/0/0/0 at 360/390/768/1440;
     no Han text has negative tracking. The headline's 。 is set at the text weight (a ring, not
     an "o"). Latin words in Chinese text are set at 460 (Noto's 400 face is unchanged).
   - `public/zh-tw/404.html`: a missing path under `/zh-tw/` gets the Chinese 404 (Pages serves
     the nearest one up the tree). The language switch carries the current section's anchor.
3. **Art direction of the middle.**
   - Team: the pond at full size beside the five words is the picture. The file shows the lines
     the words light, in two columns with each gap counted, and "Show the whole file" opens the
     rest in place (`:has`; every line is in the HTML).
   - Five states: said once, in the tiles; the table is gone.
   - Screens: the dark page is the picture, and four other views are one choice away (a radio
     group with `:has`, no script). The TUI sits in a terminal window, 100 columns at 13.6 px
     (858×569).
   - Graduate: the lost lines are four cards (what carries over, what stays behind), read from
     the printed lines. All 14 lines are one disclosure away, word for word.
   - Footnotes: one mark left, in the hero's caption; the note about the stand-ins is in Status.
   - Page height at 1440: 16,426 → 14,764 px (en), 16,569 → 14,778 (zh). At 390:
     21,567 → 20,058 (en), 21,568 → 19,657 (zh).
4. **Entrance**, CSS only, before hydration: the water from the first paint, then the pads, the
   fish, the tags, and the panel slides in, all by about 1.1 s. Opacity and transform only, and
   off under reduced motion. CLS 0; the LCP element is still the headline (Lighthouse).
5. **Hero panel on desktop**: the chapters have the head to themselves, on one line each at
   1440. The controls sit under the transcript, and the transcript is ten lines in every chapter
   (stable height). The 27-line review run scrolls, the newest line in view.

Landed after acceptance with two more commits: `507a8ca` (lint silent) and `0deb2e4` (the Chinese
copy never splits a term of Latin words: "agent CLI", "coding agent" and the others in
`LATIN_TERMS`; 3/1/1/1 splits at 360/390/768/1440 before, 0 after). Merged to `main` and deployed
by CI run 47902719568 (verify and deploy green, delayed by GitHub's Actions outage); on the
deployed site both pages 200 with `br`, both 404 pages 404 in their language, no console error,
failed or other-origin request at 1440 and 390, the language switch keeps the section;
Lighthouse phone en 97, zh 95. (Correction, round 13: `robots-txt` failed because the CSP's
`connect-src 'none'` blocked Lighthouse's in-page fetch, on every host, not only on `pages.dev`.)

Gate: lint, types, 175 unit tests (14 files), 35 dist tests. Gzipped: HTML 59.0 / 64.1 KB (80);
entry 65.6 KB (80); largest later script 9.6 KB (20); CSS 19.5 KB (24). Lighthouse phone, local
gzip, two runs: en 94/94 before and after; zh 88/77 before, 86/91 after (TBT varies on this
machine).

Still not at the level of the winners (my own reading):

- The page is 10 % shorter, not "clearly" shorter. Delivery is still 4,400 px at 1440, most of it
  scroll travel, and Graduate is 2,500 px with six pairs of code.
- The middle is designed moments now, but they are panels on a ground. Nothing ties the team
  pond, the states tiles, the screens and the glass case into one continuous world, the way the
  hero and Delivery are.
- On a phone the glass case is legal but crowded. At 11 px its labels need long leaders across
  the pond, which reads as a diagram, not a picture.
- The Chinese break marks come from a dictionary plus a hand list. A new sentence can still break
  inside a word the dictionary does not know until it is added to the list (the zhcheck run
  finds it).
- The team file excerpt is still about 50 lines. It is the file's structure, but long for a
  picture.

## Round 11 (2026-12-08, branch wp/art-11): art direction below the hero

Three outside reviews (about 6.3, 6.3 and 6.4 of 10) agreed: the idea and the first screen are
strong, what lies below the first screen is not yet. This round works through the third review's
advice in its order. Evidence: `review/round-11/` (git-ignored): `stills/` (joined full pages,
360, 768, 1440, 2560, both languages and themes), `phone/walk-*`, `delivery/` (the scene scrolled
forwards, backwards and by anchor, at 1440 and 360; reduced-motion and no-script stills),
`stepper/` (the eight steps; keyboard, deep link and no-script log), `replay/` (hero replay sheets
and the in-browser box check), `life/` (a heading arriving), `work/` (graduation before and after).

1. **Delivery, a pinned scene.** The scene is pinned (`position: sticky`, native scrolling,
   nothing captured) for three screens of scrolling, and plays four beats, each beat's words over
   the water beside it (below it on a narrow screen, on the bank's own colour): the agent works
   while two messages wait; it says idle and the quiet of 800 ms runs out (a closing ring); the
   two become one message, each part under its header; the text goes into the agent's prompt at
   once; Enter only once the text shows, the fish works, "delivered". The scene is a function of
   the scroll position (`pond/delivery.ts`), so backwards plays backwards and a jump by link lands
   on the right frame (checked: #graduate, then #delivery, then the middle). Under reduced
   motion or without script, CSS shows four still pictures with their words. `test/delivery.test.ts`
   holds the choreography to pondlet's delivery rule (docs/concepts.md) and the labels to 12 px.
   The empty band at 1440 and 2560 is gone (the scene fills the pinned screen).
2. **Graduation.** The case is the section's picture, with its steps, caption and command in a
   column of exactly its height; the six pairs are full-width rows (team file, arrow, terrarium
   file); the lower block is two columns. Measured at 1440 and 2560, both languages: columns of
   a row end within 79-90 px (a tenth of a screen is 90 and 144), no empty band over 110 / 162 px
   (a quarter is 225 / 360). Phone and 768 checked.
3. **Try it, one terminal.** One window: a rail of tabs 01-08 and the step beside it (sentence,
   commands with Copy, the captured output, a link on to the next step). Copy has a strip of its
   own above the text at every width (step 04's long path ran under it at 1440; measured now: no
   text under Copy in any step at 360, 768, 1440, 2560). The tabs are links to
   each step's anchor, so `#step-run` works before the section hydrates (CSS `:target`);
   hydrated, the tabs pattern (arrows, Home, End, roving focus) and the address follow without a
   jump. Without script all eight steps stand in order. Test: the prerendered tabs and panels.
   Also found and fixed: a page opened at a place landed up to 970 px off before this round
   (sections not yet drawn counted at an estimate); it is now laid out whole when the address
   names a place, and every section link lands (checked at 1440 and 360, both languages).
4. **One language per page.** The messages are a chunk per language, loaded before render and
   hydration (a router guard). Entry script 82.5 -> 67.0 KB gzipped; budget back to 80 KB; a
   test keeps both languages out of the entry. The obsolete "Decided against" entry for this
   split was removed from the roadmap: it said the split was not worth a second page component,
   and it needed none.
5. **Light theme.** Three kinds of surface, one rule each: water (first screen, delivery, footer)
   deep green in both themes, meeting the ground at a shore; ground; screens (every terminal,
   code block, captured page, the Try-it window, both sides of the graduation's pairs, the team
   file) dark in both themes with one edge, radius and shadow (`--screen-*` tokens). Contrast,
   whole page laid out, both themes, computed colours: no failure of the site's own on the ground.
   Text over the water was checked by pixels as far as that method holds (it cannot judge text
   that wraps inline), and by Lighthouse on the first screen. Lighthouse reports no contrast
   failure now; the captured TUI frame's own greys are unchanged (they sit in a section
   Lighthouse does not reach).
6. **Labels in motion: not done.** Still the ceiling of round 10. Fitting the working fish's loop
   to the clear water removed the Chinese 360 crossings (128 bad frames to 39) but moved others
   (English 1440 went from 44 to 144, over the ceiling): the motion is chaotic, and tuning moves
   breaches rather than removing them. A true zero needs a rule that makes overlap impossible:
   either a tag with nowhere clear to go fades out until it has a place (a state label is then
   briefly missing), or tags dock in fixed places joined to their fish by a line. Both change what
   the hero shows; that is a design decision. `TAGS_DEBUG="zh-TW 360"` lists every breach.
   Decided on acceptance: neither, for now; the ceiling stays, revisited only if the next outside
   review names it.
7. **Life.** As the koi above a heading reaches the end of its line, a thin ring spreads and the
   heading settles (moves only, never fades: a fading heading was below AA for its first frames).
   Buttons, tabs, Copy, Again and Next lift a pixel under the pointer and give when pressed; a
   disclosure's mark turns. CSS only, transforms only, off under reduced motion. The pond already
   answers the pointer (a ring; only an idle fish turns to look).

Gate: lint and typecheck clean; unit tests 13 files / 166 passed; build; built site 33 / 33.
Gzipped: entry 67.0 KB (80), largest later script 9.1 KB (20), stylesheet 19.4 KB (24), HTML
61.9 / 66.6 KB (80). Lighthouse 12.8.2
mobile, two runs each, same machine, before (main f47a767) -> after: en 93/93 -> 94/94, zh 87/89
-> 91/87; TBT en 10-30 -> 40-50 ms, zh 180-220 -> 50-220 ms; accessibility 97 -> 100; CLS 0.
Cold throttled load: CLS en 1440 0.0022 -> 0.0022, zh 1440 0.0006 -> 0.0006, 360 0 -> 0.

## Round 10 (2026-12-07/08, branch wp/defects): the defects of round 9 and the third juror

Evidence: `review/round-10/` (PNGs are git-ignored, as every round's): `stills/` (sections and
joined full pages at 360, 768, 1440, 2560, both languages and themes), `phone/walk-*` (the
phone walk-through), `load/` (first second of load, before and after, with CLS), `replay/`
(hero replay frames and contact sheets at 1440 and 360), `audit.json` (DOM checks).

1. **Glass case.** Test written (`test/terrarium.test.ts`): at the svg widths measured at 360,
   768, 1100, 1440, 2560, both languages, everything drawn at any moment (lid up included) lies
   in the view box, every label is ≥ 11 CSS px, labels keep apart and off every outline and pad
   (the ones they name included). The placement had to change for that: labels avoid outlines,
   pads and the glass's front edges, prefer the floor near their thing, and one that must stand
   off gets a leader (and a pill, for contrast on pale glass). In the browser (audit.json) the
   svg lies inside its column and the screen at all five widths; smallest label 11.1 px at 360.
   On a phone the channel labels stand above the case on posts; it reads, but it is crowded.
2. **Message headers.** Open beside the table from 1100 px; below, a disclosure with the page's
   one "+" marker (`details.fold` in base.css, now used by every disclosure). The juror's
   "malformed `details-marker{display:none}`" was not found in source or build: the rules there
   are valid `::-webkit-details-marker`. The real cause of "a heading over nothing": the summary
   was `display: flex`, which drops the list-item marker, and nothing else drew one.
3. **Labels.** `pond/school.ts` (new) holds the school apart from its drawing, so tests run the
   page's code. Fish are moved clear of pads and pad labels every frame (push, then a ring search
   when caught between two), and of other fish's tags. Tags sit in slots round the body; a moving
   tag stays while clear with room, else travels by a clear route (round, or out beyond the fish's
   enclosing circle and back), at most 1100 units/s, so it never jumps. Keep-out boxes include
   "you" and the hero's headline, words and panel (measured by HeroSection). `test/tags.test.ts`:
   every static pose (four teams; the hero at each chapter's end; both languages; 360, 768,
   1440, 2560) holds the rule exactly. A fish's home is its clear still pose; the picture's
   edges are walls (a fish may overhang by 120 units, never above the line of the pads), and the
   test checks that no fish's head leaves the picture in any frame (none does). Tags are placed
   afresh when the picture changes size (first measurement, resize). **The replay does not yet
   hold the rule in every frame:** of 5756 frames per case, 8–128 break it (0.1–2.2 %), the
   longest run 59 frames (1 s, zh 360: the developer over a pad label); typically a tag pressed
   against a pad label while it finds its way out. The test holds that level as a ceiling
   (≤ 2.5 %, ≤ 60 frames) and says so; the target is 0. In the browser (replay/dom-check.json, a
   coarse box check every 0.5 s) 1440 flags 7 of 92 frames, 360 flags 1, all tag-over-fin
   corners; the contact sheets show no tag off the picture or on a pad.
4. **Phone stills.** `shots.mjs --full` takes the page screen by screen and joins the screens
   (`scripts/png.mjs`; a clip below 16 384 px comes back blank, and `content-visibility: auto`
   leaves far sections unpainted in Chrome's own full-page capture). `--walk`: 360 × 800, scale
   3, touch, every screen to the footer. The phone page is ~21 500 CSS px tall.
5. **"Tried with a real agent CLI"** in three labelled parts (what ran; not yet seen; why Enter
   waits). Same words, both languages.
6. **TUI frame.** Box-drawing characters are drawn by the cell (CSS strokes from cell edge to
   edge, `.bx` in base.css; the glyph stays in the text in invisible ink, so copy gives the
   capture). The frame is set in Recursive Mono (every character and weight 0.6 em), line height
   1.2 em (Recursive's ascent + descent, so row backgrounds meet), no ligatures, 100 columns (46
   on a phone) scaled to fit. Captured text untouched. Compared with the same snapshot set as a
   terminal sets it (`tui-reference-cascadia.png`: Cascadia Mono, Windows Terminal's font, at its
   own cell height, in Chrome): same columns, titles in the border's notch; there even Cascadia
   leaves hairline gaps in vertical lines, which the cell drawing does not. The cause was a fallback font for box characters with other advances and a 1.2 line
   height that left gaps between rows.
7. **First paint.** The prerender is chapter 1 (the state the replay starts in). Local fallback
   faces fitted to Recursive (Arial 113.8 %, Arial Bold 106.1 %, Courier New 100 %, with
   Recursive's ascent/descent; measured in Chrome on the page's text). CLS on a throttled cold
   load (1.6 Mbps, 150 ms, CPU ×4): en 1440 0.0156 → 0.0022, zh 1440 0.0571 → 0.0006, 360
   0 → 0. The swap at ~1.5 s now moves no line (load/ sheet). The pond's own view still
   changes inside its svg when it measures its box on a phone (not a layout shift).
8. **Try it.** Copy in each block's top-right corner at every width (a strip above the text
   below 900 px); lines never break inside a word; blocks scroll sideways, show a scrollbar and
   fade at the edge while there is more. Copy is drawn from the start (the section hydrates on
   the first click and Vue replays it).
9. **Small ones.** 404 headline balanced (`public/404.css`, one rule). zh
   phone ledes break normally (keep-all only from 641 px). zh headline full stop kerned
   (-0.32 em). zh code, terminals and the transcript untracked (the 0.02 em body tracking ran
   78 columns past the panel). Footnote marks and the hero status link are 44 px boxes with
   equal negative margins (audit.json: 44 × 44, status link 44 tall). "you" in the delivery scene
   on a plate. Delivery begins one space below the team section, with a shore gradient instead
   of a seam. State-tile names on a strip above the water (the koi passed under them).
10. **Paths in captures (report only).** The full path `D:\Github\all-code-program\
    pondlet-website\.demo\…` is in `check-*.txt` (team section, all four teams; Start "Check
    it"), `init-review-team*.txt` (Start "Write a team", folded), `grad-*.txt` (graduation
    "whole output"), `tui-states*.txt` (the TUI frame's first row) and `_commands.txt`; the
    shortened `…\pondlet-website\.demo\…` in `ls-idle`, `ls-after-run`, `status-developer` (hero
    transcript) and in the page screenshots' agent lists. Nothing was edited.

Gate (2026-12-08): lint clean, typecheck clean, unit tests 11 files / 152 passed, build, built
site 13 / 13 passed. The entry script's budget was raised from 80 to 84 KB gzipped
(`test/dist.test.mjs`): the label rule took it from 79.5 to 82.4 KB. Every page still carries
both languages' text (7.5 KB en + 9.5 KB zh gzipped); shipping only its own would bring it back
under 80. Lighthouse 12.8.2 mobile, two runs each, same machine: after en 93 / 93 (LCP 2.9 s,
TBT 30 ms, CLS 0), zh 89 / 89 (LCP 3.2 s, TBT 170–180 ms, CLS 0); the build before this round
en 93 / 93, zh 84 / 91 (TBT 100–290 ms). Accessibility 97 (colour contrast, unchanged), best
practices and SEO 100.

## Round 9 (stopped early on 2026-12-05)

- **Point 7 (zh performance), done and committed.** Cause underneath: vite-ssg mounted with
  `createApp` (no `hydration: true`), so the prerendered DOM was thrown away and the page was
  laid out twice; every lazy-hydration strategy in HomePage.vue was moot. Fixed (`main.ts`), plus
  `content-visibility: auto` on sections below the first screen, the Chinese faces split per
  weight into first-screen files (preloaded) and rest files (added after the first paint,
  `fonts-rest.ts`), Noto in the code font stack, no module preloads. Lighthouse 12.8.2 mobile,
  same machine: before en 91–93 / zh 76–77 (LCP 3.9 s, TBT 330–360 ms); after en 93 / zh 86–90
  (LCP 3.2–3.3 s, TBT 150–230 ms). Not yet a steady 90. The remaining blocking time includes a
  Chrome-internal pass (`AIPageContentGenerationMainFrame`) that lays the whole page out ~1.5 s
  after load (79 ms on zh, 38 ms on en, observed).
- **Points 1 and 5 (graduation case), fixed in code, committed, not yet tested or re-shot.**
  Geometry moved to `src/pond/terrarium.ts`; the view box is computed from everything drawn at
  any moment (lid up included), skins fade before they reach the lid's height, labels are never
  under 11 CSS px (measured: 11.1 px at 360, 11.2 at 1100, 12.1 at 1440, 14.0 at 2560) and are
  placed by rule clear of each other; the svg fills its column at every width measured (360,
  768, 1100, 1440, 2560). The test asked for (extent inside view box, labels apart) is NOT written.
- **Point 4 (360 stills), found, not fixed:** the page is right; the capture is wrong. Chrome's
  full-page capture repeats from 16,384 px; the 360 page is ~21,500 px tall. Stills must be taken
  in slices (clip under 16,384) and stitched, or viewport by viewport. Not done.
- **Points 2, 3, 6, 8: not started.** No round-9 stills, no phone walk-through.

## What the site is

One idea: **a pond seen from above is the live picture of a team, and beside it is the text
pondlet really printed.** The pond is an illustration (SVG, labelled as a drawing); every fact
sits in a terminal panel docked on the water, and every line in it is a file pondlet wrote.
Every section opens on the water (a ripple above its heading) and the footer returns to it.

Sections, in order (`src/pages/HomePage.vue`):

1. **Hero** — open water from edge to edge in both themes; the headline on it in three set
   lines; the school of koi around it, a shore of stones, "you" beyond it. Two-sentence lede,
   two buttons, one status line (pre-alpha, build from source, tried with Codex only, with open
   problems, and a link to Status). Docked on the water: four chapter tabs (each with a dot per
   moment), previous moment, play/pause, next moment, and the transcript (real `pondlet`
   output). It plays by itself while on screen and loops until the visitor takes the controls;
   under reduced motion it is still. On a phone the pond is a strip of 40% of the screen pinned
   under the header, with the tabs and transcript below it.
2. **One file says who is on the team** — four example teams; the real `pondlet.toml` (wrapped
   lines hang at their own indentation), a still pond, a legend, the real `pondlet check`. Five
   words are lit once each while the section is on screen (bar and background on the lines;
   nothing is dimmed). On a phone the pond is pinned while the words and the file scroll.
3. **It types for you, at the right moment** — the page's second set piece: a scene pinned for
   three screens of scrolling, four beats (wait, with the 800 ms of quiet; gather; type in one go;
   confirm), each beat's words beside it; under reduced motion or without script, four stills.
   Then the five states as small looping pictures of their behaviour, the table under them as
   reference, and the message headers. Hydrated when it comes near.
4. **Watch it in a terminal, or in a browser tab** — `pondlet page` (developer selected, its
   terminal full, inbox filled), light and phone as a set; `pondlet tui` as coloured text; the
   dashboard template with the digest and changes mods (a real `git status`: one file
   modified, one new); layouts and mods.
5. **Try it today, from source** — one terminal window whose eight steps are tabs (build, go to
   your project, init, check, up, run, watch, down), each with its commands, Copy and the real
   output, and a link on to the next; without script, all eight in order.
6. **When the team outgrows the pond** — a tall glass case with a lid, the section's picture,
   then six rows of real lines (`pondlet.toml`, an arrow, the `terrarium.yaml` pondlet wrote). Four numbered
   steps light in turn: seen from above; tipped into the case; the agent CLIs leave (koi become
   empty outlines, their name tags stay); the lid closes, and the glass names what stays
   (roles, channels, wire, limits). The four "lost" lines in full, the other ten behind a
   disclosure; the Chinese page puts a Chinese gloss above each English line. Under reduced
   motion the finished case with a caption that says what it shows.
7. **Where it stands** — the Codex facts (below), built, not yet, what it will not be.
8. Footer on the water: the closing line, the one note about the stand-ins (the asterisks on
   the page point to it), links.

## Round 7: set pieces, five lines each

**Koi (everywhere).** View: from above. Beats: swims, turns, rests. What moves: a spine chain
that follows its head with a bend limit (`sim.ts`, MAX_BEND 0.16) or, in scenes driven by time or
scroll, a body laid back along the head's own path (`path.ts`); a travelling wave, fins that open
and close, a fanning tail, patches clipped to the body, a soft shadow. Reduced motion: the resting
pose. Phone: the same drawing; tags placed by rule (`tags.ts`) with leader lines, never on a fish,
a pad or a pad label.

**Hero.** View: open water edge to edge, the replay docked on it. Beats: the four chapters.
What moves: the school; a ring where the pointer is and the nearest idle fish turning to it (mouse
moves, any tap; never a fish whose state the replay set). Reduced motion: the still pond, no
pointer reaction. Phone: headline, lede, buttons, then the pond pinned under the header and the
replay; tabs two by two. Pause stops the replay and every ambient CSS animation; a chapter click
keeps it paused.

**Delivery.** View: full-bleed water, a bank on your side, the message at its edge, the fish
working in open water, `#review` on a pad. Beats: wait; gather into one; the fish comes to the
bank idle and the message goes in; it starts work and the message is marked delivered. What
moves: scrubbed by scroll (sticky scene in a 140vh track), reversible; the step texts light with
the beat. Reduced motion: the last beat as a still with all four steps shown. Phone: a square
scene and only the current step's text.

**Five states.** View: five tiles on water, each with its glyph and name. Beats: a loop per state
(blocked: at the bank, rings; working: fast circuit, wake; done: a leaf floats clear of the head;
idle: drifting; unknown: still). What moves: the koi on a path inside its tile (a rAF clock, only
while visible). Reduced motion: one still frame per tile. Phone: one column. The table and the
message headers stay under them.

**Graduation.** View: one oblique three-quarter view of a glass terrarium, the pond lying on its
floor in the same projection. Beats: the team in its case; each agent CLI's skin lifts off its koi
and drifts up, leaving a clear outline; the lid comes down as one motion; roles on the outlines,
channels on the pads, the wire between developer and reviewer, the limits on the case. What moves:
one clock (7 s, rAF), played once in view, "Again" replays. Reduced motion: the end with its
caption. Phone: the same drawing at full width, steps under it.

**Section openers.** The site's koi (generated from the same geometry into
`public/koi-opener.svg`) crosses above each heading with scroll (scroll-driven animation; resting
at the start where unsupported or under reduced motion). The footer koi is KoiArt; the 404 koi
comes from `scripts/koi-path.ts`; its words now say "This page has swum off".

## Round 5 (the review's scores and 21 points), point by point

| # | Point | What changed |
|---|---|---|
| 1 | Private path in captures | Every capture and page screenshot retaken. A `subst` drive does not help: pondlet prints the canonical path, so `P:\review-team` came out as the scratch folder again. The teams were made in `D:\Github\all-code-program\pondlet-website\.demo` (ignored by git, deleted afterwards), which names no user, temp or staging folder. The team folder is a git repository with one modified and one new file. `shown()` renames nothing now. `test/captures.test.ts` and a new built-site test fail on `Users\`, `AppData`, `scratchpad`, `website-run`, `Temp\` and the machine name in HTML, JS and CSS |
| 2 | Codex statement | Status says, once: two-agent team with Codex 0.171.0; later with 0.174.0 a typed message was not submitted; `run = ["codex"]` failed on Windows (os error 193); both being fixed, neither merged. Hero line: "tried with one real agent CLI, Codex, with open problems". The old PATH note in "Try it" is gone (Status covers it) |
| 3 | Delivery condition | The Wait step: no hooks and no OSC state signal means nothing typed unless `deliver = "unconfirmed"` |
| 4 | Graduation picture | The koi become dashed empty outlines; the glass then names roles, channels, wire, limits |
| 5 | Inbox return marks | The stand-in team's `role_text` is one line each (capture.ps1); no retouching |
| 6 | Delivery and states drawn | See section 3 above |
| 7 | Pond in every section | Ripple opener on every section head; lily-pad bullets in Status; delivery and state drawings; footer on the water with a koi; 404 in Recursive with a koi |
| 8 | Graduation | Taller case (viewBox 1000x820) with lid, handle and front edge; sticky at ≥1100 px; four-step sequence (0.9 / 1.9 / 1.7 / 1.5 s) with numbered labels; hang at own indentation; losses collapsed; Chinese glosses |
| 9 | Hero school | Fish keep a minimum distance (two half-lengths plus room for a tag); a tag that would land on another fish moves above its fish; the done leaf is 40% smaller and beside the shoulder; previous/next controls; fins and tail have rays and a translucent membrane |
| 10 | Hero text | One status line with a link; one stand-in note in the footer, asterisks where needed |
| 11 | Lead page capture | Recaptured at 1100x700 @2.25 with developer selected: terminal full, inbox filled |
| 12 | Phone | Pinned pond strip in the hero and the team section |
| 13 | Labels | Pond labels scale so no label is under 12.5 px; pad labels stay inside the picture; code never under 11 px (wide TUI and transcript scroll instead) |
| 14 | Navigation | Current section beside the name at every width; below 1100 px a menu (a `<details>`, works without script) with sections, language and a theme switch (stored in localStorage); header hydrates when idle |
| 15 | Touch targets | Standalone document links 44 px tall |
| 16 | Tour contrast | No dimming: unlit lines keep their normal colours; lit lines get a 5 px bar and a background; the tour runs once |
| 17 | Play button | `aria-pressed` removed; the label says what it does |
| 18 | Reduced motion graduation | The finished case is shown with its caption (also announced, `aria-live`, when the sequence ends) |
| 19 | Try it | `cd path/to/your-project` step; tui and page in separate blocks, "each in a terminal of its own" |
| 20 | Chinese line breaks | keep-all on Chinese headings, tabs and labels; `text-wrap: pretty` on paragraphs, `balance` on headings; comma after "coding agent" dropped; 你交代 → 交代 |
| 21 | Chinese wording | All listed replacements made; 牠 for fish; only the bold Chinese face is preloaded |

## Sizes and scores (2026-12-05, after round 7)

Stylesheet 15.8 KB gzipped (budget raised to 24 KB); entry script 78.2 KB gzipped (80 KB);
largest later chunks: captures 6.5 KB, GraduateSection 4.9 KB, DeliverySection 4.5 KB (20 KB).

Lighthouse 12 mobile (scratch gzip server): en 92 / a11y 97 / best practices 100 / SEO 100
(FCP 2.5 s, LCP 2.8 s, TBT 70 ms, CLS 0); zh 77 / 97 / 100 / 100 (FCP 2.7 s, LCP 3.9 s, TBT
320 ms, CLS 0). The one contrast failure is still the TUI frame's grey (ANSI 245 on 237, 3.29:1).

Frame times, headed Chrome 1440x900, 8 s each (the display runs at 160 Hz, 6.25 ms a frame):
hero replay median 6.3 ms, worst 6.5 ms; delivery scrubbed down and back median 6.2, worst 6.5;
graduation median 6.2, worst 6.4. No frame over 20 ms, no long animation frame.

Focus ring on water (#f2fbf8, set on the hero, header, delivery and footer), against the
lightest 2 % of water pixels in the stills: hero 3.31:1 light / 3.44:1 dark; delivery 5.35:1;
footer 4.39:1. The header is dark in both themes. Pond labels at full opacity: dark #cfe3d8 on
#10302d 10.5:1; light #eaf2ec on #2b6b64 5.4:1.

Page height at 1440 (en): 13,900 before round 7; 14,834 mid-round;
14,149 at the end. **Not the fifth lower that was the target** (see weak parts).

Overflow at 360, 768, 1440 and 2560, both languages and themes: 0 px.

## Review round 6

Found in the round-5 review and fixed: a 328 px overflow at 768 (the Start grid's single column
was `1fr` and let the new block wrapper grow); the state pictures turned about the wrong point
(SVG `transform-origin` against a view box that does not start at 0 0: every turning group now
holds an invisible circle centred on its origin); the strip's fish swam away from its message;
the wake did not orbit with its fish; the section opener read as an eye (now a line of ripples);
the chapter tabs were squeezed into three lines by the play button (icon-only above 640 px);
Chinese ledes broke inside words (管/理): keep-all on ledes.

Phone sequences show the hero's pond staying under the header while a chapter plays, and the
team pond pinned while a word is lit.
## Claims a reader could act on, and what makes them true

| Claim | Backed by |
|---|---|
| `git clone https://github.com/treeleaves30760/pondlet`, `cd pondlet`, `cargo build --release` | public clone at c6a3950 built on 2026-12-05, `pondlet 0.0.1` |
| The commands in "Try it" and their output | run against that release binary; outputs in `src/content/captured/`, exit codes in `_commands.txt` |
| pondlet ran with the real Codex CLI 0.171.0 and 0.174.0 on Windows (two-agent team, `run = ["codex"]`, each message typed, submitted and answered, with and without hooks); not yet seen: briefing, `pondlet report` by Codex, wire, workflow run; no other agent CLI; nothing on Linux or macOS | the project's record of the Codex test runs, 5 Dec 2026, after c6a3950 |
| Text goes in as one bracketed paste; nothing typed into a program without bracketed paste; Enter only once the screen shows the text; not within 10 s: Enter not pressed, "typed, not sent"; hooks silent 30 s: not ready; Codex started with its update prompt off for that run | pondlet `docs/concepts.md`, `docs/troubleshooting.md`, `docs/state-sources.md` at c6a3950 |
| An agent with neither hooks nor OSC 7501 gets no typed delivery unless `deliver = "unconfirmed"` | pondlet `docs/concepts.md` at c6a3950, the delivery rule, step 1 |
| Graduation lines, the 14 losses, KohakuTerrarium 2.2.0 loader | the real `graduate --to kt` output and files; docs/graduate.md |

Captured output is shown exactly as captured (`src/content/shown.ts` only trims). The paths in
it are `D:\Github\all-code-program\pondlet-website\.demo\…`, the folder the teams were made in.
**Correction of the round-4 state:** it said the page screenshots showing the scratch path were
acceptable. They were not: they showed a user-profile temp folder. All were retaken (point 1).

## Stack and dependencies

Vite 8, Vue 3.5, TypeScript, vite-ssg, `@unhead/vue`, vitest, eslint, playwright-core (system
Chrome for shots, WebP, social images, motion frames). Font sources (dev only, subsets
committed): `@fontsource-variable/recursive`, `@fontsource/noto-sans-tc`. `subset-font`.
Python 3 + fontTools for merging CJK chunks (`npm run fonts`). No new dependency in round 5.

## Commands

`npm run dev | build | lint | typecheck | test | test:dist`, `npm run fonts`,
`node scripts/og.mjs` (after a build; then build again), `node scripts/images.mjs out name=file.png[@width] …`,
`npm run shots -- --out review/round-<n>`, `node scripts/motion.mjs --out review/round-<n>/motion`,
`npx vite-node scripts/koi-path.ts` (the 404 page's koi).

## Weak parts (most serious first)

1. **Page height.** 14,149 px at 1440 against about 11,100 asked. The delivery scene's scroll
   track (140vh) and the larger state tiles added height; a layout pass took 510 px
   off Screens, Start and Team. What is left needs a content decision: the TUI at a capped size
   (now it fills 1346 px at 21.5 px type), the graduation's six line pairs or the Start outputs
   behind disclosures.
2. **Captures are stand-ins.** pondlet has run with the real Codex; whether a real Codex team will
   be captured for the site is not yet decided.
3. **zh mobile performance** 77 (LCP 3.9 s, TBT 320 ms on simulated slow 4G).
4. **The graduation's skins** rise inside the open case and fade before the lid; at phone width
   the outlines and labels are small.
5. **Hero tags on a phone** sit close together when lead and developer swim side by side (they do
   not overlap; they touch).
6. **The section-opener koi** is a background image moved by scroll-driven animation: Firefox and
   Safari without `animation-timeline` show it resting at the start of the line.
7. **Paths in the captures** show `D:\Github\all-code-program\pondlet-website\.demo\…` (a
   neutral folder is not yet decided).
8. No person has used it with a keyboard in Firefox/Safari, a screen reader or a real phone.

## Not done

No deploy. No real-device test. No capture of a real agent CLI (not yet decided).
