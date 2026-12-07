/**
 * pondlet's own output, as the site shows it. Every file under `captured/` was written by the
 * pondlet release binary built from the public repository at commit c6a3950 (`pondlet 0.0.1`)
 * on Windows 11 on 2026-12-05, with stand-in agents in place of the agent CLIs:
 * `scripts/capture/capture.ps1` and `stub.ps1` say exactly how, and `captured/_commands.txt`
 * lists each command with its exit code.
 *
 * Nothing is changed for the site: the teams lived in a folder whose path names nothing private
 * (`D:\Github\all-code-program\pondlet-website\.demo`, deleted afterwards), and
 * `test/captures.test.ts` holds every block on the page to its file.
 */
import version from './captured/version.txt?raw'
import initList from './captured/init-list.txt?raw'
import initReviewTeam from './captured/init-review-team.txt?raw'
import checkReviewTeam from './captured/check-review-team.txt?raw'
import initReviewTeamDemo from './captured/init-review-team-demo.txt?raw'
import checkStandIns from './captured/check-stand-ins.txt?raw'
import checkDevAndReviewer from './captured/check-dev-and-reviewer.txt?raw'
import checkConductor from './captured/check-conductor.txt?raw'
import checkHierarchy from './captured/check-hierarchy.txt?raw'
import up from './captured/up.txt?raw'
import lsIdle from './captured/ls-idle.txt?raw'
import lsAfterRun from './captured/ls-after-run.txt?raw'
import lsStates from './captured/ls-states.txt?raw'
import runStart from './captured/run-start.txt?raw'
import runStatus from './captured/run-status.txt?raw'
import runLog from './captured/run-log.txt?raw'
import statusReviewer from './captured/status-reviewer.txt?raw'
import tuiAnsi from './captured/tui-states-ansi.txt?raw'
import tuiPhone from './captured/tui-phone-ansi.txt?raw'
import down from './captured/down.txt?raw'
import gradReviewTeam from './captured/grad-review-team.txt?raw'
import gradDevAndReviewer from './captured/grad-dev-and-reviewer.txt?raw'
import gradConductor from './captured/grad-conductor.txt?raw'
import gradHierarchy from './captured/grad-hierarchy.txt?raw'
import ktTerrarium from './captured/kt/terrarium.yaml?raw'
import ktDeveloperSystem from './captured/kt/developer-system.md?raw'
import teamReviewTeam from './captured/teams/review-team.toml?raw'
import teamDevAndReviewer from './captured/teams/dev-and-reviewer.toml?raw'
import teamConductor from './captured/teams/conductor.toml?raw'
import teamHierarchy from './captured/teams/hierarchy.toml?raw'

export { shown } from './shown'
import { shown } from './shown'

export const raw = {
  version,
  initList,
  initReviewTeam,
  initReviewTeamDemo,
  checkReviewTeam,
  checkStandIns,
  checkDevAndReviewer,
  checkConductor,
  checkHierarchy,
  up,
  lsIdle,
  lsAfterRun,
  lsStates,
  runStart,
  runStatus,
  runLog,
  statusReviewer,
  tuiAnsi,
  tuiPhone,
  down,
  gradReviewTeam,
  gradDevAndReviewer,
  gradConductor,
  gradHierarchy,
  ktTerrarium,
  ktDeveloperSystem,
} as const

export type CaptureKey = keyof typeof raw

/** A capture as the page shows it. */
export function capture(key: CaptureKey): string {
  return shown(raw[key])
}

/** The four example teams, byte for byte as `examples/teams/<name>/pondlet.toml` at 9431b01. */
export const teamFiles = {
  'review-team': teamReviewTeam,
  'dev-and-reviewer': teamDevAndReviewer,
  conductor: teamConductor,
  hierarchy: teamHierarchy,
} as const

export type TeamName = keyof typeof teamFiles

export const checkOutput: Record<TeamName, CaptureKey> = {
  'review-team': 'checkReviewTeam',
  'dev-and-reviewer': 'checkDevAndReviewer',
  conductor: 'checkConductor',
  hierarchy: 'checkHierarchy',
}

export const graduateOutput: Record<TeamName, CaptureKey> = {
  'review-team': 'gradReviewTeam',
  'dev-and-reviewer': 'gradDevAndReviewer',
  conductor: 'gradConductor',
  hierarchy: 'gradHierarchy',
}
