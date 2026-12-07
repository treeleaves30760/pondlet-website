/**
 * Splits a team file into highlighted tokens per line, and says which lines belong to which of
 * the words the team section explains (the top agent, the hierarchy, channels, wires,
 * workflows), so pointing at a word lights its lines.
 */
export type Mark = 'root' | 'parent' | 'channel' | 'wire' | 'workflow'

export interface Token {
  kind: 'comment' | 'table' | 'key' | 'string' | 'punct' | 'text' | 'bool'
  text: string
}

export interface Line {
  tokens: Token[]
  marks: Mark[]
}

function tokenize(line: string, inString: boolean): { tokens: Token[]; inString: boolean } {
  if (inString) {
    const end = line.indexOf('"""')
    if (end < 0) return { tokens: [{ kind: 'string', text: line }], inString: true }
    const rest = tokenize(line.slice(end + 3), false)
    return { tokens: [{ kind: 'string', text: line.slice(0, end + 3) }, ...rest.tokens], inString: rest.inString }
  }
  const tokens: Token[] = []
  const trimmed = line.trimStart()
  const indent = line.slice(0, line.length - trimmed.length)
  if (indent) tokens.push({ kind: 'text', text: indent })
  if (trimmed.startsWith('#')) return { tokens: [...tokens, { kind: 'comment', text: trimmed }], inString: false }
  if (trimmed.startsWith('[')) return { tokens: [...tokens, { kind: 'table', text: trimmed }], inString: false }
  const pair = /^([A-Za-z_][\w-]*)(\s*=\s*)(.*)$/.exec(trimmed)
  if (!pair) return { tokens: [...tokens, { kind: 'text', text: trimmed }], inString: false }
  tokens.push({ kind: 'key', text: pair[1] ?? '' }, { kind: 'punct', text: pair[2] ?? '' })
  let value = pair[3] ?? ''
  let open = false
  if (value.startsWith('"""')) {
    const close = value.indexOf('"""', 3)
    open = close < 0
    tokens.push({ kind: 'string', text: value })
    return { tokens, inString: open }
  }
  // Values: strings, punctuation and words.
  const re = /("(?:[^"\\]|\\.)*"|'[^']*')|([[\]{},=])|(\s+)|(#.*$)|([^\s"'[\]{},=#]+)/g
  for (let m = re.exec(value); m; m = re.exec(value)) {
    if (m[1]) tokens.push({ kind: 'string', text: m[1] })
    else if (m[2]) tokens.push({ kind: 'punct', text: m[2] })
    else if (m[3]) tokens.push({ kind: 'text', text: m[3] })
    else if (m[4]) tokens.push({ kind: 'comment', text: m[4] })
    else if (m[5]) tokens.push({ kind: m[5] === 'true' || m[5] === 'false' ? 'bool' : /^[A-Za-z_]\w*$/.test(m[5]) ? 'key' : 'text', text: m[5] })
  }
  value = ''
  return { tokens, inString: open }
}

export function markLines(source: string, root: string | null): Line[] {
  const raw = source.replace(/\n$/, '').split('\n')
  const out: Line[] = []
  let inString = false
  let table = ''
  let blockStart = -1
  let blockIsRoot = false
  const closeBlock = (end: number) => {
    if (blockStart < 0) return
    const mark: Mark | null = table === 'channel' ? 'channel' : table === 'wire' ? 'wire' : table === 'workflow' ? 'workflow' : blockIsRoot ? 'root' : null
    // Blank and comment lines at a block's end belong to what follows, not to the block.
    let stop = end
    while (stop > blockStart + 1 && /^\s*(#.*)?$/.test(raw[stop - 1] ?? '')) stop -= 1
    if (mark) for (let i = blockStart; i < stop; i += 1) out[i]?.marks.push(mark)
  }
  raw.forEach((text, i) => {
    const result = tokenize(text, inString)
    const wasString = inString
    inString = result.inString
    const line: Line = { tokens: result.tokens, marks: [] }
    out.push(line)
    if (wasString) return
    const trimmed = text.trim()
    const header = /^\[\[?([^\]]+)\]\]?$/.exec(trimmed)
    if (header) {
      closeBlock(i)
      table = header[1] ?? ''
      blockStart = i
      blockIsRoot = false
      return
    }
    if (/^root\s*=/.test(trimmed)) line.marks.push('root')
    if (/^parent\s*=/.test(trimmed) || /^privileged\s*=/.test(trimmed)) line.marks.push('parent')
    if (/^(listen|can_send)\s*=/.test(trimmed)) line.marks.push('channel')
    if (/^(enter|finish)\s*=/.test(trimmed) && table !== 'workflow') line.marks.push('workflow')
    if (table === 'agent' && root && new RegExp(`^name\\s*=\\s*"${root}"`).test(trimmed)) blockIsRoot = true
  })
  closeBlock(raw.length)
  return out
}
