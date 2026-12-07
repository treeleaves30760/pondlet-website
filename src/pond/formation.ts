/**
 * Where everything sits in the pond for a given team: each agent's home (the top agent near
 * the top, its children around it, theirs around them: the school keeps near its lead, with no
 * lines drawn), each channel's lily pad, and the bank where a blocked agent comes to you.
 */
import { parentOf, type Team } from '@/content/teamfile'
import { inside, pondShape, type Point, type PondShape } from './geometry'

export const WIDTH = 1000
export const HEIGHT = 640

export type Variety = 'kohaku' | 'shiro' | 'ogon' | 'asagi'

export interface FishPlan {
  name: string
  home: Point
  /** Where it faces at rest, in radians. */
  heading: number
  width: number
  variety: Variety
  isRoot: boolean
  seed: number
  patches: ReadonlyArray<{ from: number; to: number; side: number; size: number }>
}

export interface PadPlan {
  channel: string
  x: number
  y: number
  r: number
  angle: number
}

export interface Formation {
  pond: PondShape
  fish: FishPlan[]
  pads: PadPlan[]
  /** The built-in conductor, drawn as a stone the school keeps near. */
  stone: (Point & { name: string }) | null
  /** Where a blocked agent waits: the bank nearest the visitor. */
  bank: Point
  /** Where "you" are: just past the bank, outside the water. */
  you: Point
  wires: Array<{ from: string; to: string }>
}

/** The koi variety follows the program the agent runs. */
export function varietyOf(program: string): Variety {
  if (program === 'claude') return 'kohaku'
  if (program === 'codex') return 'shiro'
  if (program === 'gemini') return 'ogon'
  return 'asagi'
}

export const PATCHES: Record<Variety, FishPlan['patches']> = {
  kohaku: [
    { from: 0.04, to: 0.3, side: 0.12, size: 0.7 },
    { from: 0.42, to: 0.72, side: -0.25, size: 0.62 },
    { from: 0.78, to: 1, side: 0.2, size: 0.5 },
  ],
  shiro: [
    { from: 0.2, to: 0.32, side: 0.45, size: 0.3 },
    { from: 0.46, to: 0.6, side: -0.4, size: 0.34 },
    { from: 0.66, to: 0.76, side: 0.35, size: 0.26 },
    { from: 0.84, to: 0.94, side: -0.2, size: 0.24 },
  ],
  ogon: [{ from: 0.02, to: 0.22, side: 0, size: 0.55 }],
  asagi: [{ from: 0.15, to: 0.95, side: 0, size: 0.38 }],
}

export function formation(team: Team, seed = 7): Formation {
  const pond = pondShape(seed, WIDTH, HEIGHT)
  const cx = WIDTH / 2
  const cy = HEIGHT / 2
  const conductor = team.agents.find((a) => a.conductor && a.name === team.root) ?? null
  const fishAgents = team.agents.filter((a) => !a.conductor)
  const homes = new Map<string, Point>()
  const top = { x: cx, y: cy - 140 }
  if (team.root) homes.set(team.root, top)

  const childrenOf = (name: string | null) =>
    team.agents.filter((a) => a.name !== team.root && parentOf(team, a) === name).map((a) => a.name)

  if (team.root) {
    // The root's children on an arc below it, theirs around each child, further out.
    const level1 = childrenOf(team.root)
    const span = Math.min(Math.PI * 0.95, 1.05 * Math.max(1, level1.length - 1) + 0.25)
    level1.forEach((name, i) => {
      const t = level1.length === 1 ? 0.5 : i / (level1.length - 1)
      const a = Math.PI / 2 + (t - 0.5) * span
      const p = { x: top.x + Math.cos(a) * 300, y: top.y + Math.sin(a) * 190 }
      homes.set(name, p)
      const level2 = childrenOf(name)
      level2.forEach((child, j) => {
        const away = Math.atan2(p.y - top.y, p.x - top.x)
        const t2 = level2.length === 1 ? 0 : j / (level2.length - 1) - 0.5
        const a2 = away + t2 * 1.5
        homes.set(child, { x: p.x + Math.cos(a2) * 120, y: p.y + Math.sin(a2) * 92 })
      })
    })
  } else {
    // A flat team: side by side across the middle.
    fishAgents.forEach((a, i) => {
      const t = fishAgents.length === 1 ? 0.5 : i / (fishAgents.length - 1)
      homes.set(a.name, { x: cx - 170 + t * 340, y: cy - 30 + (i % 2) * 40 })
    })
  }
  // Anything not placed yet (deeper levels) near the middle.
  fishAgents.forEach((a, i) => {
    if (!homes.has(a.name)) homes.set(a.name, { x: cx - 120 + i * 60, y: cy + 60 })
  })
  // Keep every home well inside the water.
  for (const [name, p] of homes) {
    let q = { ...p }
    for (let k = 0; k < 20 && !inside({ x: q.x, y: q.y }, shrink(pond.outline, 0.78)); k += 1) {
      q = { x: q.x + (cx - q.x) * 0.12, y: q.y + (cy - q.y) * 0.12 }
    }
    homes.set(name, q)
  }

  const fish: FishPlan[] = fishAgents.map((agent, index) => {
    const variety = varietyOf(agent.program)
    const isRoot = agent.name === team.root
    const home = homes.get(agent.name) as Point
    return {
      name: agent.name,
      home,
      heading: isRoot ? Math.PI * 1.08 : Math.atan2(top.y - home.y, top.x - home.x) + (index % 2 ? 0.9 : -0.9),
      width: isRoot ? 24 : 15,
      variety,
      isRoot,
      seed: index * 977 + 13,
      patches: PATCHES[variety],
    }
  })

  // Lily pads for the channels, spread along the upper rim, clear of the bank.
  const pads: PadPlan[] = team.channels.map((channel, i) => {
    const k = team.channels.length
    const t = k === 1 ? 0.5 : i / (k - 1)
    const a = Math.PI + 0.32 + t * (Math.PI - 0.64)
    const rx = WIDTH / 2 - 128
    const ry = HEIGHT / 2 - 112
    let x = cx + Math.cos(a) * rx
    let y = cy + Math.sin(a) * ry
    if (k > 3 && i % 2 === 1) {
      x = cx + Math.cos(a) * rx * 0.9
      y = cy + Math.sin(a) * ry * 0.9 + 6
    }
    return { channel: channel.name, x, y, r: 30, angle: a + Math.PI * 0.75 }
  })

  return {
    pond,
    fish,
    pads,
    stone: conductor ? { x: top.x, y: top.y + 4, name: conductor.name } : null,
    bank: { x: cx + 64, y: HEIGHT - 108 },
    you: { x: cx - 150, y: HEIGHT - 30 },
    wires: team.wires.map((w) => ({ from: w.from, to: w.to === 'root' && team.root ? team.root : w.to })),
  }
}

function shrink(points: Point[], k: number): Point[] {
  const cx = WIDTH / 2
  const cy = HEIGHT / 2
  return points.map((p) => ({ x: cx + (p.x - cx) * k, y: cy + (p.y - cy) * k }))
}
