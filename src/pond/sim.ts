/**
 * How a fish moves for each agent state. Pure and deterministic given the time step, so the
 * still frame (no script, reduced motion) is the same pose the animation starts from.
 */
import type { Point } from './geometry'
import type { FishPlan } from './formation'

export type AgentState = 'blocked' | 'working' | 'done' | 'idle' | 'unknown'

export const SEGMENTS = 11

export interface Fish {
  plan: FishPlan
  x: number
  y: number
  heading: number
  speed: number
  phase: number
  /**
   * The body as a chain of SEGMENTS points, nose first, a fixed distance apart. Each point
   * follows the one in front of it and may bend from it by at most MAX_BEND, so however the
   * head turns (even on the spot) the body curves smoothly behind it and never folds.
   */
  segs: Point[]
  /** 0..1: how far it has surfaced (unknown fish stay deep). */
  depth: number
  /**
   * Its working lane: the middle of its laps and their size, fitted to the open water of the
   * picture it swims in (school.ts). Without one, laps of the largest size round its home.
   */
  lane?: Lane
  /** Where it is along its laps while it works (the figure's phase), undefined otherwise. */
  lap?: number
  /** Which side of its body its "done" leaf floats on (1 or -1; school.ts picks the open side). */
  leafSide?: number
}

/** A figure of eight: its middle, and `r` (it is 2.8 r wide and 1.4 r tall). */
export interface Lane {
  x: number
  y: number
  r: number
}

/**
 * The radii a fish's laps may have: no tighter than it can follow (its body bends at most
 * MAX_BEND a joint, so it turns no tighter than about 0.6 of its length; the figure's tightest
 * turn, at the ends of its loops, has a radius of 1.4 r), no wider than its place allows.
 */
export function lapRadii(plan: FishPlan): { min: number; max: number } {
  const min = bodyLength(plan) * 0.5
  return { min, max: Math.max(min * 1.15, 70) }
}

export function bodyLength(plan: FishPlan): number {
  return plan.width * 7.4
}

/** The most one joint of the body may bend from the one in front of it, in radians. */
export const MAX_BEND = 0.16

/** The body laid along a gentle curve behind a nose at `at` heading `heading`. */
export function layBody(at: Point, heading: number, length: number, curl: number): Point[] {
  const seg = length / (SEGMENTS - 1)
  const segs: Point[] = [{ ...at }]
  let a = heading + Math.PI
  for (let i = 1; i < SEGMENTS; i += 1) {
    a += curl
    const prev = segs[i - 1] as Point
    segs.push({ x: prev.x + Math.cos(a) * seg, y: prev.y + Math.sin(a) * seg })
  }
  return segs
}

/** A fish at rest at its home, its body laid along a gentle curve behind it. */
export function restingFish(plan: FishPlan, state: AgentState, bank: Point): Fish {
  const at = state === 'blocked' ? { x: bank.x + ((plan.seed % 3) - 1) * 40, y: bank.y } : plan.home
  const heading = state === 'blocked' ? -Math.PI / 2 + ((plan.seed % 5) - 2) * 0.12 : plan.heading
  const curl = (plan.seed % 2 ? 1 : -1) * 0.05
  return { plan, x: at.x, y: at.y, heading, speed: 0, phase: plan.seed % 7, segs: layBody(at, heading, bodyLength(plan), curl), depth: state === 'unknown' ? 0 : 1 }
}

/** Drags the chain after the head: each point keeps its distance and its limited bend. */
export function follow(fish: Fish): void {
  const segs = fish.segs
  const seg = bodyLength(fish.plan) / (SEGMENTS - 1)
  segs[0] = { x: fish.x, y: fish.y }
  let prevAngle = fish.heading + Math.PI
  for (let i = 1; i < segs.length; i += 1) {
    const a = segs[i - 1] as Point
    const b = segs[i] as Point
    let ang = Math.atan2(b.y - a.y, b.x - a.x)
    let d = ang - prevAngle
    while (d > Math.PI) d -= Math.PI * 2
    while (d < -Math.PI) d += Math.PI * 2
    ang = prevAngle + Math.max(-MAX_BEND, Math.min(MAX_BEND, d))
    segs[i] = { x: a.x + Math.cos(ang) * seg, y: a.y + Math.sin(ang) * seg }
    prevAngle = ang
  }
}

/**
 * The spine (nose first) with the swimming wave: a sideways travelling wave that grows towards
 * the tail and runs faster when the fish is fast. The head barely moves.
 */
export function spineOf(fish: Fish): Point[] {
  const points = fish.segs
  const amp = fish.plan.width * (0.12 + Math.min(fish.speed, 90) / 330)
  return points.map((p, i) => {
    if (i === 0) return p
    const a = points[i - 1] as Point
    const dx = p.x - a.x
    const dy = p.y - a.y
    const len = Math.hypot(dx, dy) || 1
    const s = i / (SEGMENTS - 1)
    const off = Math.sin(fish.phase - s * 3.4) * amp * Math.pow(s, 1.6)
    return { x: p.x + (-dy / len) * off, y: p.y + (dx / len) * off }
  })
}

interface Behaviour {
  target: Point
  speed: number
  turn: number
}

/** A point of a working fish's laps, a figure of eight round `lane`, at phase `a`. */
export function loopPoint(lane: Lane, a: number): Point {
  return { x: lane.x + Math.sin(a) * lane.r * 1.4, y: lane.y + Math.sin(a * 2) * lane.r * 0.7 }
}

/** How fast the figure's point moves with its phase, in units a radian. */
function loopSpeed(lane: Lane, a: number): number {
  return Math.hypot(Math.cos(a) * lane.r * 1.4, Math.cos(a * 2) * lane.r * 1.4) || 1
}

/**
 * Moves a working fish along its laps: its place on the figure is the nearest point ahead of where
 * it was (or, as it starts, the nearest point of all), and it swims for a point half a body
 * length further on. It follows the figure rather than chasing a point, so it never overshoots
 * and its laps keep to the water they were fitted to.
 */
function lapTarget(fish: Fish, lane: Lane): Point {
  const near = (a: number) => {
    const p = loopPoint(lane, a)
    return Math.hypot(p.x - fish.x, p.y - fish.y)
  }
  let best = fish.lap ?? 0
  let bestD = Infinity
  const from = fish.lap === undefined ? 0 : fish.lap - 0.15
  const span = fish.lap === undefined ? Math.PI * 2 : 0.75
  for (let i = 0; i <= 48; i += 1) {
    const a = from + (span * i) / 48
    const d = near(a)
    if (d < bestD) {
      bestD = d
      best = a
    }
  }
  fish.lap = best
  return loopPoint(lane, best + (bodyLength(fish.plan) * 0.5) / loopSpeed(lane, best))
}

/** Where the fish wants to go now, and how fast, for its state. */
export function behaviour(fish: Fish, state: AgentState, time: number, bank: Point, leader: Point | null): Behaviour {
  const { home, seed } = fish.plan
  const s = seed * 0.37
  switch (state) {
    case 'working': {
      // Laps of a figure of eight around its place: fast, always heading somewhere.
      return { target: lapTarget(fish, fish.lane ?? { ...home, r: lapRadii(fish.plan).max }), speed: 92, turn: 3.4 }
    }
    case 'blocked': {
      const spot = { x: bank.x + ((seed % 3) - 1) * 40, y: bank.y }
      return { target: spot, speed: 70, turn: 3 }
    }
    case 'done':
      return { target: { x: home.x + Math.cos(time * 0.18 + s) * 14, y: home.y + Math.sin(time * 0.21 + s) * 10 }, speed: 12, turn: 1.4 }
    case 'unknown':
      return { target: { x: home.x + Math.cos(time * 0.09 + s) * 26, y: home.y + Math.sin(time * 0.12 + s) * 18 }, speed: 10, turn: 0.9 }
    default: {
      // Idle: drift near home, leaning towards the lead.
      const lean = leader ? { x: (leader.x - home.x) * 0.06, y: (leader.y - home.y) * 0.06 } : { x: 0, y: 0 }
      return {
        target: { x: home.x + lean.x + Math.cos(time * 0.16 + s) * 34, y: home.y + lean.y + Math.sin(time * 0.13 + s * 1.7) * 24 },
        speed: 15,
        turn: 1.1,
      }
    }
  }
}

/**
 * A fish's way round what is ahead of it: given the heading it wants, the heading it takes and
 * how much of its pace it keeps (1 when the way is open). See school.ts.
 */
export type Avoid = (fish: Fish, want: number, target: Point) => { heading: number; pace: number }

/** One step of `dt` seconds. `avoid` bends the wanted heading round what lies ahead. */
export function step(fish: Fish, state: AgentState, time: number, dt: number, bank: Point, leader: Point | null, avoid?: Avoid): void {
  if (state !== 'working') fish.lap = undefined
  const b = behaviour(fish, state, time, bank, leader)
  const dx = b.target.x - fish.x
  const dy = b.target.y - fish.y
  const dist = Math.hypot(dx, dy)
  const way = avoid ? avoid(fish, Math.atan2(dy, dx), b.target) : { heading: Math.atan2(dy, dx), pace: 1 }
  const want = way.heading
  // Far from its place (its work done somewhere else, or given way), it swims back at a calm pace.
  if (state === 'idle' || state === 'done') b.speed = Math.max(b.speed, Math.min(45, dist * 0.35))
  b.speed *= way.pace
  let diff = want - fish.heading
  while (diff > Math.PI) diff -= Math.PI * 2
  while (diff < -Math.PI) diff += Math.PI * 2
  const settle = state === 'blocked' && dist < 12
  if (settle) {
    // At the bank: face the water, hang still, fins working.
    let up = -Math.PI / 2 - fish.heading
    while (up > Math.PI) up -= Math.PI * 2
    while (up < -Math.PI) up += Math.PI * 2
    fish.heading += Math.max(-1, Math.min(1, up)) * dt * 1.2
  } else {
    // A koi cannot turn tighter than about half its length: slower means a gentler turn,
    // so the body never folds over itself.
    const turn = Math.min(b.turn, Math.max(fish.speed, 6) / (bodyLength(fish.plan) * 0.45))
    fish.heading += Math.max(-turn * dt, Math.min(turn * dt, diff))
  }
  const slow = Math.min(1, dist / 40)
  // Blocked and arrived: it holds still, only its fins and tail move.
  const target = settle ? 0 : b.speed * (0.35 + 0.65 * slow)
  fish.speed += (target - fish.speed) * Math.min(1, dt * 1.6)
  fish.x += Math.cos(fish.heading) * fish.speed * dt
  fish.y += Math.sin(fish.heading) * fish.speed * dt
  fish.phase += dt * (settle ? 1.6 : 2.2 + fish.speed * 0.09)
  const surface = state === 'unknown' ? 0 : 1
  fish.depth += (surface - fish.depth) * Math.min(1, dt * 1.5)
  follow(fish)
}

/** Where a fish's "done" leaf floats: small, well clear of the body, off its middle. */
export function leafSpot(fish: Fish): Point {
  const a = fish.segs[4] ?? { x: fish.x, y: fish.y }
  const b = fish.segs[6] ?? a
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
  const mid = fish.segs[5] ?? a
  const r = fish.plan.width * 2.6 * (fish.leafSide ?? 1)
  return { x: mid.x + ((b.y - a.y) / len) * r, y: mid.y - ((b.x - a.x) / len) * r }
}
