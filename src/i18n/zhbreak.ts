/**
 * Where a line of Traditional Chinese may break. The Chinese page sets its text with
 * `word-break: keep-all` (base.css), so a line breaks only at a space, after punctuation, or at a
 * U+200B placed here: between words, never inside one (程式, 團隊), and never between a numeral or
 * measure word and its noun (一個團隊, 一個 agent, 800 毫秒).
 *
 * It runs at build time over the Chinese copy (vite.config.ts), in Node, so the prerendered page
 * and the hydrating script carry the same text. Words come from ICU's dictionary
 * (Intl.Segmenter), with the few words of this copy that the dictionary splits added below.
 */

/**
 * Terms of two or three Latin words that name one thing: in the Chinese copy their spaces are
 * no-break spaces, so `agent CLI` never ends one line and starts the next with `CLI`.
 */
export const LATIN_TERMS = ['coding agent', 'agent CLI', 'top agent', 'Claude Code', 'Codex CLI', 'Gemini CLI', 'Qwen Code', 'bracketed paste', 'output wiring', 'base config']

/** Words the dictionary splits but this copy uses as one word. */
export const EXTRA_WORDS = [
  '輕量',
  '建置',
  '分頁',
  '標頭',
  '團隊檔',
  '終端機',
  '原始碼',
  '替身程式',
  '池塘',
  '錦鯉',
  '水紋',
  '漣漪',
  '收件匣',
  '工作流程',
  '看板',
  '頻道',
  '閒置',
  '卡住',
  '送達',
  '打字',
  '畢業',
  '貼上',
  '頁首',
  '上一刻',
  '下一刻',
  '層級',
  '套件',
  '載入',
  '像素',
  '供應商',
  '就緒',
  '市集',
  '閱讀器',
  '資料夾',
  '工作中',
  '寫明',
  '游動',
  '逐行',
  '帶不過去',
  '睡蓮葉',
  '銀杏葉',
  '任務葉',
  '玻璃箱',
  '池邊',
  '輸入列',
  '控制項',
  '選中',
  '訂閱者',
  '帶頭者',
]

const HAN = /[㐀-䶿一-鿿豈-﫿]/
const RUN = /[㐀-䶿一-鿿豈-﫿]+/g
const NUMERAL = '一二兩三四五六七八九十百千幾每這那哪各某整半'
const MEASURE = '個條則次件位尾段種步組份張頁欄行項句塊層輪格支套'
/** A numeral and its measure word (一個, 每段, 這段): it holds on to the word after it. */
const COUNTED = new RegExp(`^[${NUMERAL}]+[${MEASURE}]$`)
/** A numeral or measure word followed by a space and a Latin word or a number: the space is kept. */
const COUNTED_LATIN = new RegExp(`([${NUMERAL}][${MEASURE}]) (?=[A-Za-z0-9#\`'"])`, 'g')
/** A number and its Chinese unit (800 毫秒, 10 秒): the space between them is kept. */
const NUMBER_UNIT = /(\d) (?=[一-鿿])/g

const ZWSP = '\u200b'
const NBSP = '\u00a0'

let segmenter: Intl.Segmenter | undefined

/** One run of Han characters, its words joined by U+200B. */
function breakRun(run: string, extra: readonly string[]): string {
  segmenter ??= new Intl.Segmenter('zh-Hant-TW', { granularity: 'word' })
  const words = [...segmenter.segment(run)]
  // The places between characters where a word ends.
  const cuts = new Set(words.map((w) => w.index).filter((i) => i > 0))
  // No cut inside one of the extra words.
  for (const word of extra) {
    for (let at = run.indexOf(word); at >= 0; at = run.indexOf(word, at + 1)) for (let i = at + 1; i < at + word.length; i++) cuts.delete(i)
  }
  // A counted noun stays whole: no cut after 一個 in 一個團隊.
  for (const w of words) if (COUNTED.test(w.segment)) cuts.delete(w.index + w.segment.length)
  // Nor between a numeral and its measure word, or after them, where the dictionary splits them
  // (有三|尾|錦鯉, 這|則|訊息).
  for (let i = 1; i < run.length; i++) {
    if (NUMERAL.includes(run[i - 1] ?? ' ') && MEASURE.includes(run[i] ?? ' ')) {
      cuts.delete(i)
      cuts.delete(i + 1)
    }
  }
  let out = ''
  for (let i = 0; i < run.length; i++) out += (cuts.has(i) ? ZWSP : '') + run[i]
  return out
}

/** The string with its break opportunities placed (see above); other text is left as it is. */
export function zhBreak(text: string, extra: readonly string[] = EXTRA_WORDS): string {
  for (const term of LATIN_TERMS) text = text.replace(new RegExp(`\\b${term.replace(/ /g, ' +')}\\b`, 'g'), (m) => m.replace(/ +/g, NBSP))
  return text
    .replace(COUNTED_LATIN, `$1${NBSP}`)
    .replace(NUMBER_UNIT, `$1${NBSP}`)
    .replace(RUN, (run) => (run.length > 1 ? breakRun(run, extra) : run))
}

/** True for a Han character. */
export const isHan = (ch: string): boolean => HAN.test(ch)

/**
 * The Chinese messages module with its break opportunities placed: run by the build on
 * `src/i18n/messages/zh-TW.ts`. Left as written: comments, the page's head (`meta`: the title
 * and description go to search engines and link previews as they are), and every line that
 * already places its own breaks (a heading with `\u200b` where it may break).
 */
export function breakSource(source: string): string {
  let inMeta = false
  return source
    .split('\n')
    .map((line) => {
      if (/^ {2}meta: \{/.test(line)) inMeta = true
      const skip = inMeta || /^\s*(\/\/|\/\*|\*)/.test(line) || line.includes('\\u200b')
      if (inMeta && /^ {2}\},?$/.test(line)) inMeta = false
      return skip ? line : zhBreak(line)
    })
    .join('\n')
}