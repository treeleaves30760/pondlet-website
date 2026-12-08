/**
 * The hero's pond box and the boxes laid over its water (headline, words, the replay's panel), in
 * CSS pixels from the pond box's top-left corner, by viewport width, for each page. The label rule
 * (test/tags.test.ts) and scripts/tagdebug.ts read them from here.
 *
 * MEASURED in Chrome on the built site (round 13, after the panel moved above the fold; reduced
 * motion, web fonts loaded): 360 x 800, 390 x 844, 768 x 1024, 1280 x 720, 1366 x 768, 1440 x 900,
 * 1920 x 1080, 2560 x 1440. Only boxes that lie over the pond are kept (below 1100 px the words and
 * the panel sit above and below the pond, so nothing lies over it).
 */
export type Size = { w: number; h: number }
/** A box in CSS pixels: x, y its top-left corner. */
export type CssBox = { x: number; y: number; w: number; h: number }
type Hero = Record<number, { box: Size; keepOut: CssBox[]; measured: boolean }>

/** The English page. */
export const HERO: Hero = {
  360: { box: { w: 360, h: 320 }, keepOut: [], measured: true },
  390: { box: { w: 390, h: 337.6 }, keepOut: [], measured: true },
  768: { box: { w: 768, h: 522.2 }, keepOut: [{ x: 30, y: -196, w: 709, h: 204 }], measured: true },
  1280: { box: { w: 1280, h: 658.9 }, keepOut: [{ x: 43, y: 19, w: 585, h: 122 }, { x: 43, y: 141, w: 585, h: 201 }, { x: 43, y: 366, w: 585, h: 240 }], measured: true },
  1366: { box: { w: 1366, h: 706.9 }, keepOut: [{ x: 45, y: 20, w: 625, h: 144 }, { x: 45, y: 164, w: 625, h: 207 }, { x: 45, y: 407, w: 625, h: 247 }], measured: true },
  1440: { box: { w: 1440, h: 838.9 }, keepOut: [{ x: 47, y: 23, w: 660, h: 189 }, { x: 47, y: 212, w: 660, h: 217 }, { x: 47, y: 473, w: 660, h: 313 }], measured: true },
  1920: { box: { w: 1920, h: 1018.9 }, keepOut: [{ x: 160, y: 27, w: 784, h: 227 }, { x: 160, y: 254, w: 784, h: 231 }, { x: 160, y: 600, w: 784, h: 363 }], measured: true },
  2560: { box: { w: 2560, h: 1371.2 }, keepOut: [{ x: 497, y: 35, w: 767, h: 303 }, { x: 497, y: 338, w: 767, h: 273 }, { x: 497, y: 917, w: 767, h: 382 }], measured: true },
}

/** The Chinese page (its headline and words are a little taller). */
export const HERO_ZH: Hero = {
  360: { box: { w: 360, h: 320 }, keepOut: [], measured: true },
  390: { box: { w: 390, h: 337.6 }, keepOut: [], measured: true },
  768: { box: { w: 768, h: 522.2 }, keepOut: [{ x: 30, y: -215, w: 709, h: 223 }], measured: true },
  1280: { box: { w: 1280, h: 658.9 }, keepOut: [{ x: 43, y: 19, w: 585, h: 130 }, { x: 43, y: 149, w: 585, h: 195 }, { x: 43, y: 366, w: 585, h: 240 }], measured: true },
  1366: { box: { w: 1366, h: 706.9 }, keepOut: [{ x: 45, y: 20, w: 625, h: 151 }, { x: 45, y: 171, w: 625, h: 201 }, { x: 45, y: 407, w: 625, h: 247 }], measured: true },
  1440: { box: { w: 1440, h: 838.9 }, keepOut: [{ x: 47, y: 23, w: 660, h: 192 }, { x: 47, y: 215, w: 660, h: 239 }, { x: 47, y: 473, w: 660, h: 313 }], measured: true },
  1920: { box: { w: 1920, h: 1018.9 }, keepOut: [{ x: 160, y: 27, w: 784, h: 231 }, { x: 160, y: 258, w: 784, h: 255 }, { x: 160, y: 600, w: 784, h: 363 }], measured: true },
  2560: { box: { w: 2560, h: 1371.2 }, keepOut: [{ x: 497, y: 35, w: 767, h: 308 }, { x: 497, y: 343, w: 767, h: 302 }, { x: 497, y: 917, w: 767, h: 382 }], measured: true },
}

/** Every width the hero is tested at. */
export const HERO_WIDTHS = Object.keys(HERO).map(Number)
