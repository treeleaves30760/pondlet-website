/**
 * The pond's shapes, as pure functions of numbers: the water's outline, the stones on its rim,
 * a koi's body from its spine, lily pads and ginkgo leaves. The same functions draw the still
 * frame the HTML is prerendered with and every frame of the animation.
 */
export interface Point {
  x: number
  y: number
}

/** A small seeded random generator (mulberry32): the same seed, the same pond. */
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const f1 = (n: number) => (Math.round(n * 10) / 10).toString()

/** A closed smooth path through points (Catmull-Rom as cubic Béziers). */
export function closedCurve(points: Point[], tension = 1): string {
  const n = points.length
  if (n < 3) return ''
  const at = (i: number) => points[((i % n) + n) % n] as Point
  let d = `M${f1(at(0).x)} ${f1(at(0).y)}`
  for (let i = 0; i < n; i += 1) {
    const p0 = at(i - 1)
    const p1 = at(i)
    const p2 = at(i + 1)
    const p3 = at(i + 2)
    const c1 = { x: p1.x + ((p2.x - p0.x) / 6) * tension, y: p1.y + ((p2.y - p0.y) / 6) * tension }
    const c2 = { x: p2.x - ((p3.x - p1.x) / 6) * tension, y: p2.y - ((p3.y - p1.y) / 6) * tension }
    d += `C${f1(c1.x)} ${f1(c1.y)} ${f1(c2.x)} ${f1(c2.y)} ${f1(p2.x)} ${f1(p2.y)}`
  }
  return `${d}Z`
}

/** An open smooth path through points. */
export function openCurve(points: Point[]): string {
  const n = points.length
  if (n < 2) return ''
  const at = (i: number) => points[Math.max(0, Math.min(n - 1, i))] as Point
  let d = `M${f1(at(0).x)} ${f1(at(0).y)}`
  for (let i = 0; i < n - 1; i += 1) {
    const p0 = at(i - 1)
    const p1 = at(i)
    const p2 = at(i + 1)
    const p3 = at(i + 2)
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 }
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 }
    d += `C${f1(c1.x)} ${f1(c1.y)} ${f1(c2.x)} ${f1(c2.y)} ${f1(p2.x)} ${f1(p2.y)}`
  }
  return d
}

export interface PondShape {
  /** The water's edge. */
  outline: Point[]
  path: string
  stones: StonePlace[]
  moss: Array<{ x: number; y: number; r: number }>
}

/**
 * An irregular pond inside a `width` x `height` box: an ellipse whose radius wanders, a ring of
 * rim stones just outside the water, and moss between them. The bottom edge is the bank nearest
 * the visitor.
 */
export function pondShape(seed: number, width: number, height: number, margin = 46): PondShape {
  const random = rng(seed)
  const cx = width / 2
  const cy = height / 2
  const rx = width / 2 - margin
  const ry = height / 2 - margin
  const count = 14
  const wobble = Array.from({ length: 4 }, () => ({ k: 2 + Math.floor(random() * 3), phase: random() * Math.PI * 2, amp: 0.025 + random() * 0.035 }))
  const outline: Point[] = []
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2
    let r = 1
    for (const w of wobble) r += Math.sin(a * w.k + w.phase) * w.amp
    r = Math.min(r, 1.02)
    outline.push({ x: cx + Math.cos(a) * rx * r, y: cy + Math.sin(a) * ry * r })
  }
  const path = closedCurve(outline)
  const stones: PondShape['stones'] = []
  const moss: PondShape['moss'] = []
  const radiusAt = (a: number) => {
    let r = 1
    for (const w of wobble) r += Math.sin(a * w.k + w.phase) * w.amp
    return Math.min(r, 1.02)
  }
  // Two rows of rim stones: large ones on the water's edge, smaller ones behind them.
  for (const row of [
    { count: 30, out: 1.035, size: [18, 34] as const },
    { count: 44, out: 1.11, size: [9, 19] as const },
  ]) {
    for (let i = 0; i < row.count; i += 1) {
      const a = (i / row.count) * Math.PI * 2 + (random() - 0.5) * 0.09
      const r = radiusAt(a)
      const out = row.out + random() * 0.03
      const x = cx + Math.cos(a) * rx * r * out
      const y = cy + Math.sin(a) * ry * r * out
      const size = row.size[0] + random() * (row.size[1] - row.size[0])
      stones.push(stone(random, x, y, size))
      if (random() < 0.2) {
        const tuft = 2 + Math.floor(random() * 3)
        for (let k = 0; k < tuft; k += 1) {
          moss.push({ x: x + (random() - 0.5) * size * 1.6, y: y + (random() - 0.5) * size * 0.9, r: 2.5 + random() * 5.5 })
        }
      }
    }
  }
  return { outline, path, stones, moss }
}

/** Where one stone lies: which of the shared shapes, how large, turned how far, how light. */
export interface StonePlace {
  proto: number
  x: number
  y: number
  size: number
  rot: number
  shade: number
}

/**
 * Twelve stone shapes of radius about 10, drawn once and placed many times (`<use>`), so a bank
 * of a hundred stones costs a hundred short tags, not a hundred long paths. Two are long flat
 * slabs, two small pebbles, the rest rounded lumps.
 */
export const STONE_SHAPES: readonly string[] = (() => {
  const random = rng(4242)
  return Array.from({ length: 12 }, (_, i) => {
    const slab = i < 2
    const pebble = i >= 10
    const s = pebble ? 6 : slab ? 12 : 10
    const sides = slab ? 10 : 8
    const stretch = slab ? 1.8 : 1.05 + random() * 0.3
    const squash = slab ? 0.55 : 0.68 + random() * 0.3
    const pts: Point[] = []
    for (let k = 0; k < sides; k += 1) {
      const a = (k / sides) * Math.PI * 2
      const r = s * (0.8 + random() * 0.24)
      pts.push({ x: Math.cos(a) * r * stretch, y: Math.sin(a) * r * squash })
    }
    return closedCurve(pts, 0.95)
  })
})()

export function stone(random: () => number, x: number, y: number, size: number): StonePlace {
  return { proto: Math.floor(random() * STONE_SHAPES.length), x, y, size: size / 10, rot: Math.round(random() * 180), shade: random() }
}

/**
 * The near shore for open water: a band of stones across the bottom of the picture, from
 * `x0` to `x1` around the line `y`, with moss between them. The visitor stands beyond it.
 */
export function shore(seed: number, x0: number, x1: number, y: number): Pick<PondShape, 'stones' | 'moss'> {
  const random = rng(seed * 31 + 5)
  const stones: PondShape['stones'] = []
  const moss: PondShape['moss'] = []
  for (const row of [
    { dy: 0, gap: 40, size: [11, 24] as const },
    { dy: 26, gap: 36, size: [9, 20] as const },
    { dy: 54, gap: 44, size: [13, 28] as const },
  ]) {
    let x = x0 - random() * row.gap
    while (x < x1 + row.gap) {
      const wave = Math.sin(x / 210 + seed) * 10
      const size = row.size[0] + random() * (row.size[1] - row.size[0])
      const sy = y + row.dy + wave + (random() - 0.5) * 10
      stones.push(stone(random, x, sy, size))
      if (random() < 0.16) {
        for (let k = 0; k < 2 + Math.floor(random() * 2); k += 1) {
          moss.push({ x: x + (random() - 0.5) * size * 1.4, y: sy + (random() - 0.5) * size * 0.6, r: 2 + random() * 3.5 })
        }
      }
      x += row.gap * (0.7 + random() * 0.6)
    }
  }
  return { stones, moss }
}

/** Is a point inside a closed polygon (the pond's outline points)? */
export function inside(point: Point, polygon: Point[]): boolean {
  let hit = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i] as Point
    const b = polygon[j] as Point
    if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}

/**
 * The tail's rays: open lines from its root out towards the edge of both lobes. Drawn in the
 * tail's own path, they take its stroke (a thin light line) and add no area to its fill.
 */
function tailRays(root: Point, a: Point, notch: Point, b: Point): string {
  let out = ''
  const edge = [a, notch, b]
  for (let i = 0; i <= 6; i += 1) {
    const u = i / 6
    const from = u < 0.5 ? (edge[0] as Point) : (edge[1] as Point)
    const to = u < 0.5 ? (edge[1] as Point) : (edge[2] as Point)
    const v = u < 0.5 ? u * 2 : (u - 0.5) * 2
    const p = { x: from.x + (to.x - from.x) * v, y: from.y + (to.y - from.y) * v }
    const q = { x: root.x + (p.x - root.x) * 0.88, y: root.y + (p.y - root.y) * 0.88 }
    out += `M${f1(root.x)} ${f1(root.y)}L${f1(q.x)} ${f1(q.y)}`
  }
  return out
}

/** How wide a koi is at a fraction `s` of its length (0 at the nose, 1 at the tail's root). */
export function koiWidth(s: number): number {
  if (s < 0.26) return 0.3 + 0.7 * Math.sin((s / 0.26) * (Math.PI / 2))
  return 1 - Math.pow((s - 0.26) / 0.74, 1.35) * 0.88
}

export interface KoiShape {
  body: string
  tail: string
  fins: string
  /** The dorsal fin: a thin ridge along the back, seen from above. */
  dorsal: string
  eyes: string
  /** Patches of colour, drawn clipped to the body. */
  patches: string[]
  head: Point
  /** Unit vector the head points along. */
  dir: Point
}

/**
 * A koi from its spine: `spine[0]` is the nose, the last point the root of the tail. `width` is
 * the widest half-width; `phase` drives the tail and fins; `patches` are spans of the body
 * (`from`/`to` along it, `side` -1..1 across it, `size` of its width).
 */
export function koiShape(
  spine: Point[],
  width: number,
  phase: number,
  patches: ReadonlyArray<{ from: number; to: number; side: number; size: number }>,
): KoiShape {
  const n = spine.length
  const normals: Point[] = []
  for (let i = 0; i < n; i += 1) {
    const a = spine[Math.max(0, i - 1)] as Point
    const b = spine[Math.min(n - 1, i + 1)] as Point
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = Math.hypot(dx, dy) || 1
    normals.push({ x: -dy / len, y: dx / len })
  }
  const left: Point[] = []
  const right: Point[] = []
  for (let i = 0; i < n; i += 1) {
    const p = spine[i] as Point
    const nn = normals[i] as Point
    const w = koiWidth(i / (n - 1)) * width
    left.push({ x: p.x + nn.x * w, y: p.y + nn.y * w })
    right.push({ x: p.x - nn.x * w, y: p.y - nn.y * w })
  }
  const nose = spine[0] as Point
  const second = spine[1] as Point
  const dirLen = Math.hypot(nose.x - second.x, nose.y - second.y) || 1
  const dir = { x: (nose.x - second.x) / dirLen, y: (nose.y - second.y) / dirLen }
  const tip = { x: nose.x + dir.x * width * 0.35, y: nose.y + dir.y * width * 0.35 }
  const body = closedCurve([tip, ...left.slice(1), ...right.slice(1).reverse()], 0.95)

  // The tail: two soft lobes from the root that trail the body's last bend and sway behind it.
  const root = spine[n - 1] as Point
  const before = spine[n - 3] as Point
  const tl = Math.hypot(root.x - before.x, root.y - before.y) || 1
  const back = { x: (root.x - before.x) / tl, y: (root.y - before.y) / tl }
  const rot = (v: Point, a: number) => ({ x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a) })
  const sway = Math.sin(phase - 1.1) * 0.38
  const lag = Math.sin(phase - 2.2) * 0.3
  const tailLen = width * 2.5
  const mid = rot(back, sway)
  const end = rot(back, sway + lag)
  const lobe = (side: 1 | -1) => {
    const d = rot(end, 0.55 * side)
    return { x: root.x + mid.x * tailLen * 0.45 + d.x * tailLen * 0.65, y: root.y + mid.y * tailLen * 0.45 + d.y * tailLen * 0.65 }
  }
  const a = lobe(1)
  const b = lobe(-1)
  const notch = { x: root.x + mid.x * tailLen * 0.62, y: root.y + mid.y * tailLen * 0.62 }
  const rootL = left[n - 1] as Point
  const rootR = right[n - 1] as Point
  const ca = { x: root.x + rot(mid, 0.5).x * tailLen * 0.55, y: root.y + rot(mid, 0.5).y * tailLen * 0.55 }
  const cb = { x: root.x + rot(mid, -0.5).x * tailLen * 0.55, y: root.y + rot(mid, -0.5).y * tailLen * 0.55 }
  const tail = `M${f1(rootL.x)} ${f1(rootL.y)}Q${f1(ca.x)} ${f1(ca.y)} ${f1(a.x)} ${f1(a.y)}Q${f1((a.x + notch.x) / 2 + mid.x * width * 0.3)} ${f1((a.y + notch.y) / 2 + mid.y * width * 0.3)} ${f1(notch.x)} ${f1(notch.y)}Q${f1((b.x + notch.x) / 2 + mid.x * width * 0.3)} ${f1((b.y + notch.y) / 2 + mid.y * width * 0.3)} ${f1(b.x)} ${f1(b.y)}Q${f1(cb.x)} ${f1(cb.y)} ${f1(rootR.x)} ${f1(rootR.y)}Z${tailRays(root, a, notch, b)}`

  // The dorsal ridge, from just behind the head to before the tail.
  const d0 = Math.round((n - 1) * 0.3)
  const d1 = Math.round((n - 1) * 0.78)
  let dorsal = ''
  {
    const l: Point[] = []
    const r: Point[] = []
    for (let i = d0; i <= d1; i += 1) {
      const p = spine[i] as Point
      const nn = normals[i] as Point
      const t = (i - d0) / Math.max(1, d1 - d0)
      const w = width * 0.13 * Math.sin(t * Math.PI) + 0.6
      l.push({ x: p.x + nn.x * w, y: p.y + nn.y * w })
      r.push({ x: p.x - nn.x * w, y: p.y - nn.y * w })
    }
    dorsal = closedCurve([...l, ...r.reverse()], 0.8)
  }

  // Pectoral fins: two leaves a quarter of the way down, beating with the phase.
  const fi = Math.max(1, Math.round((n - 1) * 0.24))
  const fp = spine[fi] as Point
  const fn = normals[fi] as Point
  const along = { x: (spine[fi + 1] as Point).x - fp.x, y: (spine[fi + 1] as Point).y - fp.y }
  const al = Math.hypot(along.x, along.y) || 1
  const ad = { x: along.x / al, y: along.y / al }
  // The fins open and close with the stroke.
  const beat = 0.4 + Math.sin(phase) * 0.28
  let fins = ''
  for (const side of [1, -1]) {
    const base = { x: fp.x + fn.x * width * 0.8 * side, y: fp.y + fn.y * width * 0.8 * side }
    const out = { x: fn.x * side * Math.cos(beat) + ad.x * Math.sin(beat) * 1.6, y: fn.y * side * Math.cos(beat) + ad.y * Math.sin(beat) * 1.6 }
    const ol = Math.hypot(out.x, out.y) || 1
    const o = { x: out.x / ol, y: out.y / ol }
    const len = width * 1.6
    const end = { x: base.x + o.x * len, y: base.y + o.y * len }
    const c1 = { x: base.x + o.x * len * 0.5 - ad.x * width * 0.55, y: base.y + o.y * len * 0.5 - ad.y * width * 0.55 }
    const c2 = { x: base.x + o.x * len * 0.5 + ad.x * width * 0.45, y: base.y + o.y * len * 0.5 + ad.y * width * 0.45 }
    fins += `M${f1(base.x)} ${f1(base.y)}Q${f1(c1.x)} ${f1(c1.y)} ${f1(end.x)} ${f1(end.y)}Q${f1(c2.x)} ${f1(c2.y)} ${f1(base.x + ad.x * width * 0.5)} ${f1(base.y + ad.y * width * 0.5)}Z`
  }

  // Pelvic fins: a smaller pair halfway down, beating a little behind the pectorals.
  {
    const pi = Math.round((n - 1) * 0.56)
    const pp = spine[pi] as Point
    const pn = normals[pi] as Point
    const nxt = spine[pi + 1] as Point
    const pl = Math.hypot(nxt.x - pp.x, nxt.y - pp.y) || 1
    const pd = { x: (nxt.x - pp.x) / pl, y: (nxt.y - pp.y) / pl }
    const pbeat = 0.55 + Math.sin(phase - 0.9) * 0.2
    const pw = koiWidth(pi / (n - 1)) * width
    for (const side of [1, -1]) {
      const base = { x: pp.x + pn.x * pw * 0.7 * side, y: pp.y + pn.y * pw * 0.7 * side }
      const o = { x: pn.x * side * Math.cos(pbeat) + pd.x * Math.sin(pbeat) * 1.8, y: pn.y * side * Math.cos(pbeat) + pd.y * Math.sin(pbeat) * 1.8 }
      const ol = Math.hypot(o.x, o.y) || 1
      const len = width * 0.85
      const end = { x: base.x + (o.x / ol) * len, y: base.y + (o.y / ol) * len }
      fins += `M${f1(base.x)} ${f1(base.y)}Q${f1(end.x - pd.x * width * 0.3)} ${f1(end.y - pd.y * width * 0.3)} ${f1(end.x)} ${f1(end.y)}Q${f1(base.x + pd.x * width * 0.5)} ${f1(base.y + pd.y * width * 0.5)} ${f1(base.x + pd.x * width * 0.4)} ${f1(base.y + pd.y * width * 0.4)}Z`
    }
  }

  const patchPaths = patches.map((patch) => {
    const i0 = Math.max(0, Math.floor(patch.from * (n - 1)))
    const i1 = Math.min(n - 1, Math.ceil(patch.to * (n - 1)))
    const l: Point[] = []
    const r: Point[] = []
    for (let i = i0; i <= i1; i += 1) {
      const p = spine[i] as Point
      const nn = normals[i] as Point
      const t = (i - i0) / Math.max(1, i1 - i0)
      const swell = Math.sin(t * Math.PI) * 0.75 + 0.25
      const w = koiWidth(i / (n - 1)) * width
      const centre = patch.side * w
      const half = w * patch.size * swell
      l.push({ x: p.x + nn.x * (centre + half), y: p.y + nn.y * (centre + half) })
      r.push({ x: p.x + nn.x * (centre - half), y: p.y + nn.y * (centre - half) })
    }
    return closedCurve([...l, ...r.reverse()], 0.9)
  })

  // Two small eyes just behind the nose.
  const ei = 1
  const ep = spine[ei] as Point
  const en = normals[ei] as Point
  const er = Math.max(1.2, width * 0.11)
  let eyes = ''
  for (const side of [1, -1]) {
    const ex = ep.x + en.x * width * 0.52 * side + dir.x * width * 0.25
    const ey = ep.y + en.y * width * 0.52 * side + dir.y * width * 0.25
    eyes += `M${f1(ex - er)} ${f1(ey)}a${f1(er)} ${f1(er)} 0 1 0 ${f1(er * 2)} 0a${f1(er)} ${f1(er)} 0 1 0 ${f1(-er * 2)} 0`
  }

  return { body, tail, fins, dorsal, eyes, patches: patchPaths, head: nose, dir }
}

/** A lily pad: a disc with a notch cut towards `angle`. */
export function lilyPad(x: number, y: number, r: number, angle: number): string {
  const notch = 0.36
  const a0 = angle + notch / 2
  const a1 = angle - notch / 2 + Math.PI * 2
  const p0 = { x: x + Math.cos(a0) * r, y: y + Math.sin(a0) * r }
  const p1 = { x: x + Math.cos(a1) * r, y: y + Math.sin(a1) * r }
  return `M${f1(x)} ${f1(y)}L${f1(p0.x)} ${f1(p0.y)}A${f1(r)} ${f1(r)} 0 1 1 ${f1(p1.x)} ${f1(p1.y)}Z`
}

/**
 * A lily pad's veins: from the stem at the centre out to the rim, curving a little, on every
 * side except across the notch.
 */
export function padVeins(x: number, y: number, r: number, angle: number): string {
  let out = ''
  const n = 9
  for (let i = 1; i < n; i += 1) {
    const a = angle + 0.3 + (i / n) * (Math.PI * 2 - 0.6)
    const bend = 0.12
    const mid = { x: x + Math.cos(a + bend) * r * 0.5, y: y + Math.sin(a + bend) * r * 0.5 }
    const end = { x: x + Math.cos(a) * r * 0.9, y: y + Math.sin(a) * r * 0.9 }
    out += `M${f1(x)} ${f1(y)}Q${f1(mid.x)} ${f1(mid.y)} ${f1(end.x)} ${f1(end.y)}`
  }
  return out
}

/** A ginkgo leaf: a fan on a short stem, pointing along `angle`, `size` across. */
export function ginkgoLeaf(x: number, y: number, size: number, angle: number): string {
  const rot = (px: number, py: number) => ({
    x: x + px * Math.cos(angle) - py * Math.sin(angle),
    y: y + px * Math.sin(angle) + py * Math.cos(angle),
  })
  const s = size
  const stem0 = rot(-s * 0.9, 0)
  const base = rot(-s * 0.1, 0)
  const l = rot(s * 0.55, -s * 0.62)
  const r = rot(s * 0.55, s * 0.62)
  const cl = rot(s * 0.95, -s * 0.38)
  const cm = rot(s * 0.62, 0)
  const cr = rot(s * 0.95, s * 0.38)
  return `M${f1(stem0.x)} ${f1(stem0.y)}L${f1(base.x)} ${f1(base.y)}L${f1(l.x)} ${f1(l.y)}Q${f1(cl.x)} ${f1(cl.y)} ${f1(cm.x)} ${f1(cm.y)}Q${f1(cr.x)} ${f1(cr.y)} ${f1(r.x)} ${f1(r.y)}Z`
}

/** A wobbly circle, for ripples. */
export function ring(x: number, y: number, r: number): string {
  return `M${f1(x - r)} ${f1(y)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(r * 2)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-r * 2)} 0`
}
