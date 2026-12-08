/**
 * The hero's boxes over its pond, measured from the page: one function, run by HeroSection.vue
 * on the page and by scripts/hero-boxes.mjs (which writes test/fixtures/hero-boxes.ts) and
 * scripts/first-screen.mjs in Chrome, so the tests hold the very boxes the page passes the pond.
 *
 * It is self-contained (no imports, no module state): the scripts hand it to the browser as text.
 * Every box is in CSS pixels from the pond box's top-left corner, its x, y the top-left corner.
 */
export interface HeroBoxes {
  /** The pond box's size. */
  box: { w: number; h: number }
  /** What fish and their tags keep clear of: the headline, the words, the replay's panel, whole. */
  keepOut: Array<{ x: number; y: number; w: number; h: number }>
  /**
   * What is drawn there, line by line: the headline's lines, the lede's, each button, the status
   * line (with its link "Where it stands") and the panel. A pad and its label, which stay where
   * the team file puts them, keep clear of these.
   */
  ink: Array<{ x: number; y: number; w: number; h: number }>
  /**
   * The part of the pond that is the first screen, less a margin (tags stay inside it): on a wide
   * screen the pond lies under the whole first screen, from the header to the fold; on a narrower
   * one it is a picture of its own, scrolled to, and the whole picture is its first screen.
   */
  visible: { x: number; y: number; w: number; h: number }
}

/** How far inside the first screen's edges (the header, the fold, the sides) a tag keeps, in CSS pixels. */
export const FIRST_SCREEN_EDGE = 12

export function measureHeroBoxes(root: Element, wide: boolean, edge: number): HeroBoxes | null {
  const pond = root.querySelector('.pond-box')?.getBoundingClientRect()
  if (!pond) return null
  const round = (n: number) => Math.round(n * 10) / 10
  const rel = (r: { left: number; top: number; width: number; height: number }) => ({ x: round(r.left - pond.left), y: round(r.top - pond.top), w: round(r.width), h: round(r.height) })
  // Text by its lines: the rects of its glyph runs, joined where they share a line.
  type Edges = { left: number; top: number; right: number; bottom: number }
  const linesOf = (el: Element): Edges[] => {
    // Its text only (not the boxes of the elements in it, such as the status link's 44 px target).
    const runs: DOMRect[] = []
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const range = document.createRange()
      range.selectNodeContents(n)
      runs.push(...[...range.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5))
    }
    runs.sort((a, b) => a.top - b.top || a.left - b.left)
    const mine: Edges[] = []
    for (const r of runs) {
      const same = mine.find((l) => Math.min(l.bottom, r.bottom) - Math.max(l.top, r.top) > Math.min(l.bottom - l.top, r.height) / 2)
      if (same) {
        same.left = Math.min(same.left, r.left)
        same.right = Math.max(same.right, r.right)
        same.top = Math.min(same.top, r.top)
        same.bottom = Math.max(same.bottom, r.bottom)
      } else mine.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom })
    }
    return mine
  }
  const lines: Edges[] = []
  for (const s of ['.title', '.lede', '.status']) {
    const el = root.querySelector(s)
    if (el) lines.push(...linesOf(el))
  }
  // Each element whole and, for the headline and the words, as far as their text reaches: the
  // headline's lines do not wrap and on a wide screen reach past its column; the status link's
  // target reaches below the words. (The panel's transcript scrolls inside it: its box alone.)
  const keepOut = ['.title', '.text', '.dock']
    .map((s) => root.querySelector(s))
    .filter((el): el is Element => Boolean(el))
    .map((el) => {
      const r = el.getBoundingClientRect()
      const all = [{ left: r.left, top: r.top, right: r.right, bottom: r.bottom }, ...(el.matches('.dock') ? [] : [...linesOf(el), ...[...el.querySelectorAll('.hit')].map((e) => e.getBoundingClientRect())])]
      const left = Math.min(...all.map((l) => l.left))
      const top = Math.min(...all.map((l) => l.top))
      return rel({ left, top, width: Math.max(...all.map((l) => l.right)) - left, height: Math.max(...all.map((l) => l.bottom)) - top })
    })
  const ink = [
    ...lines.map((l) => rel({ left: l.left, top: l.top, width: l.right - l.left, height: l.bottom - l.top })),
    ...[...root.querySelectorAll('.actions .button, .dock')].map((e) => rel(e.getBoundingClientRect())),
  ]
  // The first screen as the page first shows it (scrolled to the top), in the pond box's terms.
  let visible = { x: 0, y: 0, w: round(pond.width), h: round(pond.height) }
  if (wide) {
    const header = document.querySelector('.site-header')?.getBoundingClientRect()
    const top = pond.top + window.scrollY
    const y0 = Math.max(0, (header ? header.height : 0) - top) + edge
    const y1 = Math.min(pond.height, window.innerHeight - top) - edge
    const x1 = Math.min(pond.width, document.documentElement.clientWidth - pond.left) - edge
    visible = { x: edge, y: round(y0), w: round(x1 - edge), h: round(y1 - y0) }
  }
  return { box: { w: round(pond.width), h: round(pond.height) }, keepOut, ink, visible }
}
