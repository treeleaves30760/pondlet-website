/**
 * The hero's replay of review-team: four chapters, each a sequence of commands typed and what
 * pondlet printed (verbatim captures, see captures.ts), and what the pond draws meanwhile.
 *
 * The text is the record. The states at the end of each chapter come from the `pondlet ls`
 * printed there; the states in between (an agent working after a message was typed into it)
 * are the drawing's reading of the run log, not output of their own.
 */
import { shown } from './shown'
import type { AgentState } from '@/pond/sim'
import lsIdle from './captured/ls-idle.txt?raw'
import lsAfterRun from './captured/ls-after-run.txt?raw'
import lsStates from './captured/ls-states.txt?raw'
import runStart from './captured/run-start.txt?raw'
import runLog from './captured/run-log.txt?raw'
import sendDevWork from './captured/send-dev-work.txt?raw'
import sendRevAsk from './captured/send-rev-ask.txt?raw'
import sendLead from './captured/send-lead.txt?raw'
import reports1 from './captured/reports-1.txt?raw'

export type Beat =
  | { send: [from: string, to: string, kind?: 'message' | 'task' | 'report'] }
  | { ripple: string }

export interface Step {
  /** Lines added to the transcript: a command (`$ …`) or what pondlet printed. */
  lines: Array<{ kind: 'command' | 'output'; text: string }>
  /** The agents' states from this step on (only those that change). */
  states?: Record<string, AgentState>
  beats?: Beat[]
  /** Seconds to hold before the next step. */
  hold: number
}

export interface Chapter {
  id: 'idle' | 'message' | 'run' | 'blocked'
  /** The states when the chapter starts. */
  from: Record<string, AgentState>
  steps: Step[]
}

/** The STATE column of a `pondlet ls` table, by agent. */
export function statesFromLs(text: string): Record<string, AgentState> {
  const out: Record<string, AgentState> = {}
  const lines = text.split('\n')
  const header = lines.findIndex((l) => l.startsWith('AGENT'))
  for (const line of lines.slice(header + 1)) {
    const [name, state] = line.trim().split(/\s+/)
    if (!name || !state) continue
    if (['blocked', 'working', 'done', 'idle', 'unknown'].includes(state)) out[name] = state as AgentState
  }
  return out
}

const cmd = (text: string) => ({ kind: 'command' as const, text })
const out = (text: string) => ({ kind: 'output' as const, text: shown(text) })
const captured = { lsIdle, lsAfterRun, lsStates, runStart }
const outKey = (key: keyof typeof captured) => ({ kind: 'output' as const, text: shown(captured[key]) })

const logLines = shown(runLog).split('\n')
const log = (index: number) => ({ kind: 'output' as const, text: logLines[index] ?? '' })

export const IDLE = statesFromLs(lsIdle)
export const AFTER_RUN = statesFromLs(lsAfterRun)
export const ASKING = statesFromLs(lsStates)

export const chapters: Chapter[] = [
  {
    id: 'idle',
    from: IDLE,
    steps: [{ lines: [cmd('pondlet ls'), outKey('lsIdle')], states: IDLE, hold: 5 }],
  },
  {
    id: 'message',
    from: IDLE,
    steps: [
      {
        lines: [cmd('pondlet send lead "write a plan for the parser fix to the board"'), out(sendLead)],
        beats: [{ send: ['you', 'lead', 'message'] }],
        hold: 1.4,
      },
      { lines: [], states: { lead: 'working' }, hold: 2.6 },
      { lines: [], beats: [{ send: ['lead', 'you', 'report'] }], states: { lead: 'done' }, hold: 1.4 },
      { lines: [cmd('pondlet reports'), out(reports1)], hold: 4 },
    ],
  },
  {
    id: 'run',
    from: { ...IDLE, lead: 'done' },
    steps: [
      { lines: [cmd('pondlet run review "fix the failing test in parser.rs"'), outKey('runStart')], beats: [{ send: ['you', '#tasks', 'task'] }], hold: 2.2 },
      { lines: [cmd('pondlet run log'), log(0), log(1)], hold: 1 },
      { lines: [log(2)], beats: [{ ripple: '#tasks' }], hold: 1.1 },
      { lines: [log(3)], hold: 0.6 },
      { lines: [log(4)], beats: [{ send: ['#tasks', 'developer', 'task'] }], hold: 1.2 },
      { lines: [], states: { developer: 'working' }, hold: 2.4 },
      { lines: [log(5)], states: { developer: 'idle' }, beats: [{ send: ['developer', '#review', 'message'] }], hold: 1.3 },
      { lines: [log(6)], beats: [{ ripple: '#review' }], hold: 0.6 },
      { lines: [log(7)], beats: [{ send: ['#review', 'reviewer', 'message'] }], hold: 1.2 },
      { lines: [log(8)], states: { reviewer: 'working' }, hold: 2.2 },
      { lines: [log(9)], states: { reviewer: 'idle' }, beats: [{ send: ['reviewer', '#approved', 'message'] }], hold: 1.4 },
      { lines: [log(10)], beats: [{ ripple: '#approved' }], hold: 1.6 },
      { lines: [cmd('pondlet ls'), outKey('lsAfterRun')], states: AFTER_RUN, hold: 4 },
    ],
  },
  {
    id: 'blocked',
    from: AFTER_RUN,
    steps: [
      { lines: [cmd('pondlet send developer "keep working on the cache layer"'), out(sendDevWork)], beats: [{ send: ['you', 'developer', 'message'] }], hold: 1.3 },
      { lines: [], states: { developer: 'working' }, hold: 0.8 },
      { lines: [cmd('pondlet send reviewer "the cache needs a database"'), out(sendRevAsk)], beats: [{ send: ['you', 'reviewer', 'message'] }], hold: 1.3 },
      { lines: [], states: { reviewer: 'blocked' }, beats: [{ send: ['reviewer', 'lead', 'report'] }], hold: 1.6 },
      { lines: [], states: { lead: 'idle' }, hold: 0.6 },
      { lines: [cmd('pondlet ls'), outKey('lsStates')], states: ASKING, hold: 7 },
    ],
  },
]

/** Every state a chapter ends in. */
export function endStates(chapter: Chapter): Record<string, AgentState> {
  let states = { ...chapter.from }
  for (const s of chapter.steps) if (s.states) states = { ...states, ...s.states }
  return states
}

/** The whole transcript of a chapter, as text. */
export function transcriptOf(chapter: Chapter): string {
  return chapter.steps
    .flatMap((s) => s.lines)
    .map((l) => (l.kind === 'command' ? `$ ${l.text}` : l.text))
    .join('\n')
}
