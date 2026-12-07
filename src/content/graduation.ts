/**
 * How review-team's pondlet.toml became its terrarium.yaml, as pairs of real line ranges in the
 * two captured files (1-based, inclusive). Nothing here is written by hand: the site shows the
 * lines these ranges select, and test/graduation.test.ts checks that each range still holds the
 * keys it is about, so a new capture that moves lines fails the tests instead of showing the
 * wrong ones.
 */
import { capture, teamFiles } from './captures'

export type MapId = 'root' | 'creature' | 'channels' | 'wire' | 'limits' | 'described'

export const MAP: ReadonlyArray<{ id: MapId; toml: [number, number]; yaml: [number, number] }> = [
  { id: 'root', toml: [6, 7], yaml: [3, 4] },
  { id: 'creature', toml: [21, 23], yaml: [9, 10] },
  { id: 'channels', toml: [25, 26], yaml: [15, 20] },
  { id: 'wire', toml: [62, 65], yaml: [11, 14] },
  { id: 'limits', toml: [67, 72], yaml: [5, 7] },
  { id: 'described', toml: [45, 47], yaml: [32, 34] },
]

function slice(text: string, [from, to]: [number, number]): string[] {
  return text.replace(/\r\n/g, '\n').split('\n').slice(from - 1, to)
}

export function mapLines(id: MapId): { toml: string[]; yaml: string[] } {
  const entry = MAP.find((m) => m.id === id)
  if (!entry) throw new Error(`no map entry ${id}`)
  return { toml: slice(teamFiles['review-team'], entry.toml), yaml: slice(capture('ktTerrarium'), entry.yaml) }
}

export type LossKind = 'lost' | 'changed' | 'renamed'

/** The "lost or changed" lines exactly as pondlet printed them, grouped by kind, lost first. */
export function lossGroups(output: string): Array<{ kind: LossKind; lines: string[] }> {
  const all = output
    .split('\n')
    .map((line) => /^ {2}(lost|changed|renamed): (.*)$/.exec(line))
    .filter((m): m is RegExpExecArray => m !== null)
    .map((m) => ({ kind: m[1] as LossKind, text: m[2] ?? '' }))
  return (['lost', 'changed', 'renamed'] as const)
    .map((kind) => ({ kind, lines: all.filter((l) => l.kind === kind).map((l) => l.text) }))
    .filter((g) => g.lines.length > 0)
}
