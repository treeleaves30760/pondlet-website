/*
 * The Chinese page's second font step. The stylesheet declares only the faces that hold the
 * first screen's characters (styles/fonts.css, preloaded); the faces for every other character
 * of the copy are added here, once the first screen has been drawn and the page is idle, or at
 * the visitor's first scroll, key or touch, whichever comes first. Until they arrive, and
 * without script, those characters are set in the system's face (`font-display: swap`).
 */
import rest400Url from './assets/fonts/noto-tc-400-rest.woff2?url'
import rest700Url from './assets/fonts/noto-tc-700-rest.woff2?url'
import { REST_RANGE } from './fonts-range'

let started = false

function load() {
  if (started || typeof FontFace === 'undefined' || !document.fonts) return
  started = true
  const faces: Array<[string, string, string]> = [
    [rest400Url, '300 500', REST_RANGE[400]],
    [rest700Url, '600 900', REST_RANGE[700]],
  ]
  for (const [url, weight, unicodeRange] of faces) {
    const face = new FontFace('Noto TC Pond', `url(${url}) format('woff2')`, { weight, style: 'normal', display: 'swap', unicodeRange })
    document.fonts.add(face)
    face.load().catch(() => {
      // A face that cannot load leaves the system's face in place; nothing else depends on it.
    })
  }
}

export function scheduleRestFonts() {
  if (typeof window === 'undefined') return
  const events = ['scroll', 'keydown', 'pointerdown'] as const
  const now = () => {
    for (const e of events) window.removeEventListener(e, now)
    load()
  }
  for (const e of events) window.addEventListener(e, now, { once: true, passive: true })
  const idle = () => ('requestIdleCallback' in window ? window.requestIdleCallback(now, { timeout: 2500 }) : setTimeout(now, 600))
  // After the first contentful paint: until then the first screen has the line to itself.
  if (performance.getEntriesByName('first-contentful-paint').length > 0 || typeof PerformanceObserver === 'undefined') {
    idle()
    return
  }
  try {
    const paint = new PerformanceObserver((list) => {
      if (!list.getEntriesByName('first-contentful-paint').length) return
      paint.disconnect()
      idle()
    })
    paint.observe({ type: 'paint', buffered: true })
  } catch {
    idle()
  }
}
