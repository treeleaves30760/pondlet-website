/**
 * Reads the shape of a team out of a `pondlet.toml`: who is on it, who leads, who reports to
 * whom, the channels, wires and workflows. It is only for drawing the example teams; it checks
 * nothing (pondlet's own `check` is the authority, and its real output is shown beside each
 * file). It understands the TOML the four example teams are written in: tables of arrays
 * (`[[agent]]`), strings, arrays of strings, inline tables and multi-line strings.
 */
export interface Agent {
  name: string
  parent: string | null
  /** The program it runs (`run`'s first word), or `conductor` for the built-in top agent. */
  program: string
  conductor: boolean
  privileged: boolean
  listen: string[]
  canSend: string[]
}

export interface Channel {
  name: string
  description: string
}

export interface Wire {
  from: string
  to: string
}

export interface Workflow {
  name: string
  enter: string
  finish: string
}

export interface Team {
  root: string | null
  agents: Agent[]
  channels: Channel[]
  wires: Wire[]
  workflows: Workflow[]
}

type Value = string | string[] | boolean | number | Record<string, unknown>

function parseValue(text: string): Value {
  const value = text.trim()
  if (value.startsWith('"') || value.startsWith("'")) return value.slice(1, value.lastIndexOf(value[0] as string))
  if (value.startsWith('[')) {
    return [...value.matchAll(/"([^"]*)"|'([^']*)'/g)].map((m) => m[1] ?? m[2] ?? '')
  }
  if (value.startsWith('{')) return { inline: value }
  if (value === 'true' || value === 'false') return value === 'true'
  return Number(value)
}

/** Each `[[table]]` (or `[table]`) as its keys, in file order. */
function tables(source: string): Array<{ name: string; keys: Record<string, Value> }> {
  const out: Array<{ name: string; keys: Record<string, Value> }> = []
  let current: { name: string; keys: Record<string, Value> } = { name: '', keys: {} }
  out.push(current)
  const lines = source.split(/\r?\n/)
  for (let i = 0; i < lines.length; i += 1) {
    const line = (lines[i] ?? '').trim()
    if (line === '' || line.startsWith('#')) continue
    const header = /^\[\[?([^\]]+)\]\]?$/.exec(line)
    if (header) {
      current = { name: header[1] ?? '', keys: {} }
      out.push(current)
      continue
    }
    const pair = /^([A-Za-z_][\w-]*)\s*=\s*(.*)$/.exec(line)
    if (!pair) continue
    const key = pair[1] ?? ''
    let rest = pair[2] ?? ''
    if (rest.startsWith('"""')) {
      // A multi-line string: skip to its closing quotes.
      let body = rest.slice(3)
      while (!body.includes('"""') && i + 1 < lines.length) {
        i += 1
        body += `\n${lines[i] ?? ''}`
      }
      current.keys[key] = body.slice(0, body.indexOf('"""')).replace(/^\n/, '')
      continue
    }
    if (rest.startsWith('[') && !rest.includes(']')) {
      while (!rest.includes(']') && i + 1 < lines.length) {
        i += 1
        rest += ` ${(lines[i] ?? '').trim()}`
      }
    }
    current.keys[key] = parseValue(rest.replace(/\s+#.*$/, ''))
  }
  return out
}

const str = (value: Value | undefined): string => (typeof value === 'string' ? value : '')
const list = (value: Value | undefined): string[] => (Array.isArray(value) ? value : [])

export function readTeam(source: string): Team {
  const team: Team = { root: null, agents: [], channels: [], wires: [], workflows: [] }
  for (const { name, keys } of tables(source)) {
    if (name === 'workspace') team.root = str(keys.root) || null
    if (name === 'agent') {
      const conductor = typeof keys.conductor === 'object' && !Array.isArray(keys.conductor)
      team.agents.push({
        name: str(keys.name),
        parent: str(keys.parent) || null,
        program: conductor ? 'conductor' : (list(keys.run)[0] ?? str(keys.launcher)),
        conductor,
        privileged: keys.privileged === true,
        listen: list(keys.listen),
        canSend: list(keys.can_send),
      })
    }
    if (name === 'channel') team.channels.push({ name: str(keys.name), description: str(keys.description) })
    if (name === 'wire') team.wires.push({ from: str(keys.from), to: str(keys.to) })
    if (name === 'workflow') team.workflows.push({ name: str(keys.name), enter: str(keys.enter), finish: str(keys.finish) })
  }
  return team
}

/** The agent's parent as pondlet resolves it: its `parent`, else the top agent (not for the top agent itself). */
export function parentOf(team: Team, agent: Agent): string | null {
  if (agent.name === team.root) return null
  return agent.parent ?? team.root
}
