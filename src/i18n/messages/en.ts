/**
 * English copy. Strings shown through RichText may mark `inline code` with backticks; everything
 * else is plain text. Each claim here is held to pondlet's README, docs and ROADMAP at c6a3950
 * (STATE.md lists which file backs which claim).
 */
export const en = {
  meta: {
    // Search titles and descriptions: what people search for, held to "Where it stands".
    title: 'pondlet: run your coding-agent CLIs as one team, in the terminal',
    description:
      'Open-source terminal tool that runs coding-agent CLIs such as Claude Code, Codex CLI and Gemini CLI as one multi-agent team. Pre-alpha: build it from source; tried with one real agent CLI so far, Codex.',
    ogAlt: 'The pondlet headline, “Run the coding agents you already have as one team”, on dark water beside three koi labelled lead (idle), developer (working) and reviewer (blocked), and lily pads named #tasks, #review, #feedback and #approved.',
  },
  skip: 'Skip to the content',
  header: {
    nav: 'Sections',
    home: 'pondlet, top of the page',
    links: {
      team: 'Team file',
      delivery: 'Delivery',
      screens: 'Screens',
      start: 'Try it',
      graduate: 'Graduate',
      status: 'Status',
    },
    language: 'Language',
    menu: 'Menu',
    close: 'Close the menu',
    now: 'You are in',
    theme: 'Theme',
    /** A switch: its name stays, its state (on or off) is the dark theme's. */
    darkTheme: 'Dark theme',
    switchTo: '中文',
    switchLabel: '切換為繁體中文',
    source: 'Source',
    sourceLabel: 'pondlet’s source on GitHub',
  },
  hero: {
    /** One string per line on wide screens; narrow screens wrap freely. */
    title: ['Run the coding agents', 'you already have', 'as one team.'],
    lede:
      'pondlet makes the agent CLIs you already use into one team, kept by a small daemon. You watch it work from a terminal or a browser tab.',
    primary: 'Build it from source',
    secondary: 'Read the source',
    badge: 'pre-alpha',
    status: 'Build it from source. Tried with one real agent CLI: Codex.',
    statusLink: 'Where it stands',
  },
  pond: {
    label: 'A replay of review-team',
    chapters: [
      { id: 'idle', title: 'Three agents, idle' },
      { id: 'message', title: 'You ask the lead' },
      { id: 'run', title: 'A review run' },
      { id: 'blocked', title: 'A question comes up' },
    ],
    play: 'Play',
    pause: 'Pause',
    replay: 'Play again',
    transcript: 'What pondlet printed',
    stepOf: (step: number, total: number) => `${step} of ${total}`,
    caption: 'A drawing. The fish take their states from the panel: pondlet’s own output from a team of stand-ins, replayed slower than the four seconds it took.',
    prev: 'Previous moment',
    next: 'Next moment',
    you: 'you',
    /** The hero's mark on the bank: where the visitor stands, typing the commands. */
    youHere: 'you are here',
    topAgent: 'top agent',
    states: {
      blocked: 'blocked',
      working: 'working',
      done: 'done',
      idle: 'idle',
      unknown: 'unknown',
      conductor: 'conductor',
    },
    /** The text alternative of the drawing, per chapter. */
    describe: {
      idle: 'Three koi in a pond. lead, the top agent and the largest fish, drifts near the middle; developer and reviewer keep near it. All three are idle.',
      message: 'A message drops from the bank to lead. lead swims fast while it works, then a small ginkgo leaf floats beside it: its report is done and nobody has looked yet.',
      run: 'A task leaf lands on the #tasks lily pad and drifts to developer, which works, then posts on #review; the post reaches reviewer, which posts on #approved, and the run ends.',
      blocked: 'developer circles fast, working, with a wake behind it. reviewer has come to the bank nearest you and holds still, sending out red rings: it is blocked on a question. lead is idle.',
    },
  },
  team: {
    title: 'One file says who is on the team',
    lede:
      '`pondlet.toml` lives in your project, committed with it. These are the four teams that come with pondlet, exactly as they are in its source.',
    pick: 'Example teams',
    check: 'What `pondlet check` said about it',
    file: 'pondlet.toml',
    formation: 'The team, drawn',
    formationNote: 'Fish are agents; the largest leads. Lily pads are channels, dashed currents are wires.',
    legend: {
      claude: 'runs claude',
      codex: 'runs codex',
      gemini: 'runs gemini',
      conductor: 'the built-in conductor: no terminal, so a stone',
    },
    summaries: {
      'review-team': 'A lead, a developer and a reviewer on four channels, and a review workflow that ends when the reviewer posts on #approved.',
      'dev-and-reviewer': 'The smallest team: no lead. A wire hands each of the developer’s turns to the reviewer, whose report comes to you.',
      conductor: 'No agent CLI at the top: pondlet’s built-in conductor runs a coder and a tester, and asks a one-shot CLI only when it must decide.',
      hierarchy: 'A lead, a privileged architect over a coder and a tester, a writer for the docs, and two wires that fix the inner loop.',
    },
    termsTitle: 'Five words, as KohakuTerrarium uses them',
    lit: (term: string) => `${term}: its lines are lit`,
    excerpt: 'The lines the five words light',
    wholeFile: 'Show the whole file',
    gap: (n: number) => `… ${n} more ${n === 1 ? 'line' : 'lines'} (role text, comments)`,
    tour: 'Each word lights its lines and its place in the pond in turn. Point at one to hold it.',
    terms: [
      {
        id: 'root',
        term: 'Top agent',
        kt: 'root',
        text: 'Manages the team for you: an agent CLI taught by a skill file pondlet installs, or the built-in conductor, which the daemon runs itself.',
      },
      {
        id: 'parent',
        term: 'Hierarchy',
        kt: 'parent and child',
        text: 'Every agent has a parent. Control flows down, reports flow up; no agent can command its parent or its siblings.',
      },
      {
        id: 'channel',
        term: 'Channel',
        kt: 'channel',
        text: 'A named mailbox. Agents listen and post on the ones they may; every listener gets every message.',
      },
      {
        id: 'wire',
        term: 'Wire',
        kt: 'output_wiring',
        text: 'A fixed edge: when one agent ends a turn, what it said last goes to another.',
      },
      {
        id: 'workflow',
        term: 'Workflow',
        kt: 'termination limits',
        text: 'Where a task enters, which channel finishes it, its limits. `pondlet run` starts one; every run keeps a log.',
      },
    ],
  },
  delivery: {
    title: 'It types for you, at the right moment',
    lede: 'An agent CLI has one way in, its prompt, so pondlet delivers by typing. Never while the agent is working or waiting on you.',
    /** The section's figure: the quiet pondlet waits for before it types (the Wait beat, below). */
    quiet: { value: '800 ms', text: 'of quiet before pondlet types: the agent has said it is idle, and its terminal has printed nothing for that long.' },
    steps: [
      { title: 'Wait', text: 'The agent said it is idle, its terminal has been quiet for 800 ms, and nothing has been typed since. An agent with neither hooks nor an OSC state signal gets nothing typed unless its team file says `deliver = "unconfirmed"`.' },
      { title: 'Gather', text: 'Everything waiting becomes one message, each part under a header saying where it came from.' },
      { title: 'Type', text: 'Pasted in one go (bracketed paste). A program that has not turned bracketed paste on gets nothing typed. Long text goes in a file the agent is told to read.' },
      { title: 'Confirm', text: 'Enter is pressed only once the agent’s screen shows the text. If it does not within 10 s, Enter is not pressed and you are told: typed, not sent. Delivered once the agent says it is working, or reports; otherwise kept and shown, and never typed twice.' },
    ],
    headersTitle: 'What a typed message starts with',
    headers: [
      { header: '[from user]', where: 'you, with `pondlet send`' },
      { header: '[from #review · developer]', where: 'a post on the channel #review' },
      { header: '[wire from developer]', where: 'a wire, at the end of developer’s turn' },
      { header: '[report from developer]', where: 'a report from a child, going up' },
      { header: '[briefing from pondlet]', where: 'the agent’s role and place in the team, when its terminal starts' },
    ],
    drawn: 'A message waits at the bank while its fish works. Once the fish is idle, the message is typed in, and it counts as delivered when the fish starts working on it.',
    scene: {
      label:
        'A drawing of delivery: two messages wait at the bank while the developer koi works; it comes idle near the bank and its terminal stays quiet for 800 ms; the messages become one, each part under its header; the text is pasted into the agent’s prompt in one go; Enter is pressed once the text shows, the fish starts working, and the message is marked delivered.',
      stills: 'Delivery in four pictures',
      waiting: 'waiting',
      gathered: '2 messages, gathered',
      typed: 'typed in',
      pasted: 'pasted in one go',
      quiet: 'quiet 800 ms',
      delivered: 'delivered',
      working: 'working',
      idle: 'idle',
      scroll: 'Scroll to play it; scroll back to rewind.',
    },
    statesTitle: 'Five states, at a glance',
    cols: { glyph: 'mark', state: 'state', means: 'what it means', pond: 'in the pond' },
    statesLede: 'Said by an agent’s hooks, its reports or an escape sequence it prints, else guessed from its terminal. The TUI and the page mark them with these glyphs; the pond draws them as behaviour.',
    states: [
      { id: 'blocked', glyph: '◆', name: 'blocked', means: 'it needs a person: a permission prompt, or a question it asked', pond: 'comes to the bank nearest you, holds still and sends out rings' },
      { id: 'working', glyph: '●', name: 'working', means: 'in the middle of a turn', pond: 'swims fast around its place, leaving a wake' },
      { id: 'done', glyph: '✓', name: 'done', means: 'finished, and nobody has looked yet', pond: 'a small ginkgo leaf floats beside it until you look' },
      { id: 'idle', glyph: '○', name: 'idle', means: 'waiting for input, and seen', pond: 'drifts near its lead' },
      { id: 'unknown', glyph: '?', name: 'unknown', means: 'nothing has said anything yet', pond: 'stays deep, out of focus' },
    ],
  },
  screens: {
    title: 'Watch it in a terminal, or in a browser tab',
    lede: 'The daemon keeps every agent’s terminal, so you can close the window and come back. Both views draw the same layouts and are pushed every change.',
    viewsLabel: 'Which screen',
    views: { dark: 'The page, dark', light: 'The page, light', phone: 'A phone-sized window', dashboard: 'The dashboard template', tui: 'pondlet tui' },
    tuiTitle: 'pondlet tui',
    tuiText:
      'The team on one screen: the agents as a tree with their states and mail, the selected agent’s screen, its inbox, the runs, the board. Quitting leaves the agents running.',
    tuiCaption: 'A real frame: `pondlet tui --snapshot --ansi`, printed from the running team, drawn here as text in its own colours.',
    tuiLabel: 'A frame of pondlet tui, 100 columns, as text',
    tuiPhoneLabel: 'A frame of pondlet tui at a phone’s width, as text',
    standIn: 'The agents here are stand-in scripts: the work in their terminals is their script, not a model.',
    tuiNote: 'Driven through a pseudo console by its tests; not yet used by a person in a real terminal.',
    pageTitle: 'pondlet page',
    pageText:
      'The same panels in a browser on this machine only, behind a one-time sign-in address. Click a terminal to type into it; every control works from the keyboard. Light and dark follow your system.',
    pageCaption: 'Captured at more than twice the pixel density from one running team of stand-ins: dark, light, and a phone-sized window.',
    pageNote: 'Operated end to end in Chrome on Windows. Not yet tried: Firefox, Safari, a real phone, a screen reader.',
    address: '127.0.0.1, this machine only',
    layoutsTitle: 'Layouts and mods',
    layoutsText:
      'Three layouts are built in; four templates come with the source: `focus`, `pair`, `review`, `dashboard`. A mod adds actions, event hooks and panels: commands that run with only the permissions their manifest declares.',
    mods: [
      { id: 'changes', text: 'a panel: `git status` of the team’s folder' },
      { id: 'digest', text: 'a panel: every agent and every report in one scroll' },
      { id: 'nudge', text: 'an action: ask a quiet agent for a standup' },
      { id: 'on-blocked', text: 'an event hook: a blocked agent’s question goes on the board' },
    ],
    shotAlt: {
      dark: 'pondlet’s page in the dark theme: the tree of review-team on the left (reviewer blocked, developer working, lead idle); on the right the developer’s terminal, full of the work it is doing, and its inbox.',
      light: 'The same page in the light theme.',
      phone: 'The page in a phone-sized window: the agents tree above the terminal.',
      dashboard: 'The dashboard template: the agents tree beside two mod panels, the digest mod’s team at a glance with every report, and the changes mod’s git status of the team’s folder, with one file modified and one new.',
    },
  },
  start: {
    title: 'Try it today, from source',
    lede: 'No package to download yet. You need git and Rust 1.88 or newer. Every output below was printed by pondlet.',
    note: 'Every output here was printed by pondlet 767b87f on Windows 11, with stand-ins in the team file.',
    copy: 'Copy',
    copied: 'Copied',
    output: (n: number) => `What it printed (${n} lines)`,
    outputOf: (cmd: string) => `What ${cmd} printed; scrolls sideways`,
    stepsLabel: 'The eight steps',
    next: (title: string) => `Next: ${title}`,
    steps: [
      { id: 'build', title: 'Build it', text: 'Clone and build: the program is `target/release/pondlet`. `cargo install --path crates/pondlet` puts it on your PATH.' },
      { id: 'project', title: 'Go to your project', text: 'A team lives in the folder of the project it works on.' },
      { id: 'init', title: 'Write a team', text: 'Start from an example team, then set each agent’s `run` to the CLIs you have.' },
      { id: 'check', title: 'Check it', text: 'Every problem is printed with the file, the entry and the field.' },
      { id: 'up', title: 'Start it', text: 'Starts the daemon if needed, then every agent in a terminal of its own. An agent with a role is told it once it says it is idle.' },
      { id: 'run', title: 'Run a workflow', text: 'The task is posted on #tasks; channels and wires carry it from there.' },
      { id: 'watch', title: 'Watch it', text: 'Each in a terminal of its own: `pondlet tui` takes that terminal over, `pondlet page` serves the page until you stop it. `pondlet attach <agent>` puts one agent’s terminal in yours.' },
      { id: 'down', title: 'Stop it', text: 'Mail, reports, the board and run logs are kept for the next `up`.' },
    ],
    skill: 'To let an agent CLI lead, `pondlet skill install` writes the skill file each tool reads into your project.',
    docs: 'The full walk-through',
  },
  graduate: {
    title: 'When the team outgrows the pond',
    lede:
      '`pondlet graduate --to kt` writes your team as a KohakuTerrarium package. The words are already KohakuTerrarium’s, so most of the team carries across; what does not is listed, line by line.',
    replay: 'Again',
    steps: ['The team, in its glass case', 'The agent CLIs lift off and leave', 'The lid closes', 'What stays, named on the things'],
    fromLabel: 'pondlet.toml',
    toLabel: 'terrariums/review-team/terrarium.yaml',
    mapTitle: 'How the file becomes a terrarium',
    morePairs: (n: number) => `The other ${n} pairs`,
    map: [
      { id: 'root', title: 'The top agent becomes the root' },
      { id: 'creature', title: 'Each agent becomes a creature' },
      { id: 'channels', title: 'Who listens, who posts: unchanged' },
      { id: 'wire', title: 'A wire becomes output wiring' },
      { id: 'limits', title: 'The workflow’s limits end the root’s run' },
      { id: 'described', title: 'Channels keep their descriptions' },
    ],
    keepsTitle: 'Carries over',
    keeps: [
      'Each agent’s role, as its system prompt',
      'The channels, and who listens and posts on each',
      'The wires, as output wiring',
      'A model, where the team file names one',
      'A workflow’s limits, as the root’s termination',
      'The team file, board and run logs, kept for reference',
    ],
    lossesTitle: 'What pondlet printed for review-team',
    groups: { lost: 'Lost', changed: 'Changed', renamed: 'Renamed' },
    /** The lost lines, drawn: per agent (and the workflow), what carries over and what stays behind. */
    lostTitle: 'What each one keeps, and leaves behind',
    keptWord: 'Carries over',
    leftWord: 'Stays behind',
    agentHead: (name: string, program: string) => `${name}, which runs ${program}`,
    agentKeeps: 'its role, as its system prompt',
    agentLeaves: (program: string) => `${program} itself, with its tools, skills and login`,
    workflowHead: (name: string) => `the ${name} workflow`,
    workflowKeeps: (a: string, b: string) => `#${a} and #${b}, as channels`,
    workflowLeaves: (b: string) => `its end (a message on #${b} no longer ends the run) and pondlet run`,
    printed: (n: number) => `The ${n} lines pondlet printed, word for word`,
    /** A short gloss above each line, per group and in order; empty where the output is already in the page's language. */
    glosses: { lost: [] as ReadonlyArray<string>, changed: [] as ReadonlyArray<string>, renamed: [] as ReadonlyArray<string> },
    still: 'The finished picture: the case shut; the agent CLIs gone, their outlines left; the roles named on the outlines, the channels on the pads, the wire between developer and reviewer, the limits on the case.',
    limits: 'termination: max_turns 6 · max_duration 2700 s',
    stays: { roles: 'roles', channels: 'channels', wire: 'wire', limits: 'limits' },
    whyTitle: 'Why the agents do not come with it',
    why:
      'KohakuTerrarium builds its members on its own agent loop. The CLI each agent ran, with its tools, skills and login, stays behind; the creature starts with KohakuTerrarium’s channel tools until you give it a base config.',
    output: 'The whole output',
    file: 'terrarium.yaml, as written',
    honest: 'The packages pass KohakuTerrarium 2.2.0’s loader. `kt install` and `kt run` on a graduated team have not been tried.',
  },
  status: {
    title: 'Where it stands',
    lede: 'Pre-alpha. What is built, what is not, so you can decide whether to try it now.',
    builtTitle: 'Built, and tested by its own test suite',
    built: [
      'The team file and `pondlet check`',
      'The daemon: agents in terminals of its own, inboxes, the delivery rule, channels, wires, the hierarchy enforced',
      'Workflow runs with rounds, timeouts and a log; a loop is held and handed to the top agent',
      'The top agent two ways: the skill for any agent CLI, and the built-in conductor',
      'The terminal UI and the browser page, with layouts and mods',
      'Hooks for Claude Code, Codex, Gemini CLI, Qwen Code and Droid to say their state',
      '`pondlet graduate --to kt`',
    ],
    triedTitle: 'Tried with a real agent CLI',
    // Three short parts: what ran; what has not been seen with a real agent; the rule about Enter.
    tried: [
      {
        label: 'What ran',
        text: 'On 5 December 2026 pondlet ran with the real Codex CLI, versions 0.171.0 and 0.174.0, on Windows: a two-agent team whose team file says `run = ["codex"]` started, and each message was typed, submitted and answered as asked, with and without Codex hooks. pondlet starts Codex with its update prompt turned off for that run.',
      },
      {
        label: 'Not yet seen',
        text: 'Not yet seen with a real agent: a briefing, `pondlet report` called by Codex itself, a wire, a workflow run. No other real agent CLI has been tried, and nothing has run on Linux or macOS.',
      },
      {
        label: 'Why Enter waits',
        text: 'An earlier build pressed Enter without checking the screen, and that Enter once answered a real prompt; now Enter waits until the screen shows the text, and an agent whose hooks have said nothing for 30 s is shown as not ready.',
      },
    ],
    notYetTitle: 'Not yet',
    notYet: [
      'Claude Code, Gemini CLI and the other CLIs with pondlet: checked only against stand-ins that follow each one’s documentation',
      'A workflow run with real agents, and `pondlet report` called by a real agent',
      'macOS or Linux: it compiles for Unix and has run only on Windows',
      'The TUI used by a person in a real terminal',
      'The pairmux terminal backend (deferred)',
      'A release, or any package to install',
    ],
    notTitle: 'What it will not be',
    not: [
      'An agent of its own: no model, no tools, no provider. That is KohakuTerrarium’s ground.',
      'Remote access: the page listens on this machine only.',
      'A marketplace: mods and layouts are files and repositories people share.',
    ],
    roadmap: 'The roadmap',
  },
  footer: {
    licence: 'MIT licence',
    source: 'Source',
    docs: 'Documentation',
    kt: 'KohakuTerrarium',
    built: 'This site loads nothing from anywhere but itself: no fonts, scripts or counters from other servers.',
    standIns: 'Stand-ins: every pondlet output on this page comes from a team whose agents are a short PowerShell script in place of each agent CLI. The script calls no model; it says its state the way pondlet asks agents to, and plays its part in review-team.',
    standInsMark: 'About the stand-ins',
    closing: 'pondlet is pre-alpha and built in the open.',
    top: 'Back to the top',
  },
} as const

type Widen<T> = T extends string
  ? string
  : T extends (...args: infer A) => infer R
    ? (...args: A) => Widen<R>
    : T extends ReadonlyArray<infer U>
      ? ReadonlyArray<Widen<U>>
      : T extends object
        ? { readonly [K in keyof T]: Widen<T[K]> }
        : T

export type Messages = Widen<typeof en>
