# Captures real pondlet output for the website, with stand-in agents (stub.ps1), in a
# throwaway config directory. The teams live under -Root: a folder whose path names nothing
# private (pondlet prints the canonical path, so a `subst` drive letter does not help: it is
# resolved back to its target). Writes every output verbatim (UTF-8 bytes, through cmd's
# redirection) to .\out\<name>.txt and the pids it started to .\pids.json. Leaves the team
# running for the page screenshots; then finish.ps1 captures `pondlet down` and `pondlet serve
# stop` and checks that every process is gone; then delete -Root.
#
# -Root is a short neutral folder that says nothing about the machine or the site, because the
# path shows in pondlet's output on the page: round 13 used C:\work (made for the capture and
# removed after it). Never a folder in the website's own tree.
param([string]$Bin, [string]$Source, [string]$Root)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$out = Join-Path $here 'out'
$config = Join-Path $here 'config'
# -Root must not exist yet: the capture makes it, and only what it made is removed afterwards.
if (Test-Path $Root) { throw "$Root exists already: choose a folder that does not" }
foreach ($d in $out, $config) { if (Test-Path $d) { Remove-Item -Recurse -Force $d } }
New-Item -ItemType Directory -Force $out, $config, $Root | Out-Null
$work = (Resolve-Path $Root).Path
$env:PONDLET_CONFIG_DIR = $config
$env:COLUMNS = '78'

function Cap([string]$name, [string]$cmdArgs) {
    $file = Join-Path $out "$name.txt"
    cmd /d /c "`"$Bin`" $cmdArgs > `"$file`" 2>&1"
    Add-Content -Encoding utf8 (Join-Path $out '_commands.txt') "$name`t$LASTEXITCODE`tpondlet $cmdArgs"
}
function Json([string]$cmdArgs) {
    $file = Join-Path $here 'tmp.json'
    cmd /d /c "`"$Bin`" $cmdArgs > `"$file`" 2>nul"
    Get-Content -Raw -Encoding utf8 $file | ConvertFrom-Json
}
function Git([string]$dir, [string]$gitArgs) {
    cmd /d /c "git -C `"$dir`" -c user.name=demo -c user.email=demo@example.invalid -c core.autocrlf=false $gitArgs > nul 2>&1"
}

Cap 'version' '--version'

# The example teams: init --list, then init, check and graduate each from a clean copy.
$teams = 'review-team', 'dev-and-reviewer', 'conductor', 'hierarchy'
New-Item -ItemType Directory -Force (Join-Path $work 'scratch') | Out-Null
Push-Location (Join-Path $work 'scratch'); Cap 'init-list' 'init --list'; Pop-Location
foreach ($t in $teams) {
    $dir = Join-Path $work "examples\$t"
    New-Item -ItemType Directory -Force $dir | Out-Null
    Push-Location $dir
    Cap "init-$t" "init --template $t"
    Cap "check-$t" 'check'
    Cap "grad-$t" 'graduate --to kt'
    Pop-Location
}

# review-team with stand-ins, in <Root>\review-team, a git repository with one uncommitted change:
# the same file, each run line pointed at stub.ps1, and each role_text on one line (the
# template wraps its roles; the page shows a wrapped briefing with return marks).
$team = Join-Path $work 'review-team'
New-Item -ItemType Directory -Force $team | Out-Null
Push-Location $team; Cap 'init-review-team-demo' 'init --template review-team'; Pop-Location
$toml = Get-Content -Raw -Encoding utf8 (Join-Path $team 'pondlet.toml')
$stub = Join-Path $work 'stand-in.ps1'
Copy-Item (Join-Path $here 'stub.ps1') $stub
foreach ($pair in @(@('lead', 'claude'), @('developer', 'codex'), @('reviewer', 'gemini'))) {
    $argv = "['powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', '$stub', '$($pair[0])']"
    $toml = $toml -replace "(name = `"$($pair[0])`"\r?\nrun = )\[`"$($pair[1])`"\]", "`$1$argv"
}
$toml = [regex]::Replace($toml, '(?s)role_text = """\r?\n(.*?)\r?\n"""', {
        param($m) 'role_text = """' + "`n" + ($m.Groups[1].Value -replace '\r?\n', ' ') + "`n" + '"""'
    })
[IO.File]::WriteAllText((Join-Path $team 'pondlet.toml'), $toml)
New-Item -ItemType Directory -Force (Join-Path $team 'src') | Out-Null
[IO.File]::WriteAllText((Join-Path $team 'src\parser.rs'), "pub fn parse(input: &str) -> Vec<&str> {`n    input.split(',').collect()`n}`n")
[IO.File]::WriteAllText((Join-Path $team 'README.md'), "# parser`n`nA small parser, worked on by a pondlet team.`n")
Git $team 'init -q -b main'
Git $team 'add -A'
Git $team 'commit -q -m "parser: first version"'
[IO.File]::WriteAllText((Join-Path $team 'src\parser.rs'), "pub fn parse(input: &str) -> Vec<&str> {`n    input.split(',').map(str::trim).collect()`n}`n")
[IO.File]::WriteAllText((Join-Path $team 'src\cache.rs'), "// the cache layer: which database?`n")

# Example mods, copied next to the team so their install path is short too.
foreach ($m in 'digest', 'changes') { Copy-Item -Recurse (Join-Path $Source "examples\mods\$m") (Join-Path $work "mods\$m") }

Push-Location $team
try {
    Cap 'check-stand-ins' 'check'
    # Start-Process without redirection passes no handles to the daemon (see start-demo.ps1).
    $starter = Start-Process -FilePath $Bin -ArgumentList 'serve', 'start' -WindowStyle Hidden -PassThru
    $null = $starter.Handle
    $starter.WaitForExit()
    if ($starter.ExitCode -ne 0) { throw "serve start failed ($($starter.ExitCode))" }
    $daemon = (Json 'serve status --json').info.pid
    @{ daemon = $daemon; config = $config } | ConvertTo-Json | Set-Content -Encoding utf8 (Join-Path $here 'pids.json')
    Cap 'up' 'up'
    $pids = @((Json 'ls --json').workspaces | ForEach-Object { $_.agents } | Where-Object { $_.pid } | ForEach-Object { $_.pid })
    @{ daemon = $daemon; agents = $pids; config = $config } | ConvertTo-Json | Set-Content -Encoding utf8 (Join-Path $here 'pids.json')
    $deadline = (Get-Date).AddSeconds(90)
    do {
        Start-Sleep -Seconds 2
        $agents = (Json 'ls --json').workspaces[0].agents
        $idle = @($agents | Where-Object { $_.state -eq 'idle' }).Count
    } while ($idle -lt 3 -and (Get-Date) -lt $deadline)
    Start-Sleep -Seconds 2
    Cap 'ls-idle' 'ls'
    Cap 'send-lead' 'send lead "write a plan for the parser fix to the board"'
    Start-Sleep -Seconds 12
    Cap 'reports-1' 'reports'
    Cap 'run-start' 'run review "fix the failing test in parser.rs"'
    $deadline = (Get-Date).AddSeconds(120)
    do {
        Start-Sleep -Seconds 2
        $rs = Json 'run status --json'
        $state = ($rs | ConvertTo-Json -Depth 6) -match '"(finished|stopped|failed|timed-out|out-of-rounds)"'
    } while (-not $state -and (Get-Date) -lt $deadline)
    Start-Sleep -Seconds 4
    Cap 'run-status' 'run status'
    Cap 'run-log' 'run log'
    Cap 'ls-after-run' 'ls'
    Cap 'status-developer' 'status developer'
    Cap 'board-show' 'board show'
    Cap 'send-dev-work' 'send developer "keep working on the cache layer"'
    Cap 'send-rev-ask' 'send reviewer "the cache needs a database"'
    Start-Sleep -Seconds 15
    Cap 'ls-states' 'ls'
    Cap 'tui-states' 'tui --snapshot --size 100x30 --select developer'
    Cap 'tui-states-ansi' 'tui --snapshot --size 100x30 --select developer --ansi'
    Cap 'tui-phone' 'tui --snapshot --size 46x40 --select developer'
    Cap 'tui-phone-ansi' 'tui --snapshot --size 46x40 --select developer --ansi'
    Cap 'status-reviewer' 'status reviewer'
    foreach ($m in 'digest', 'changes') { $mp = Join-Path $work "mods\$m"; Cap "mod-install-$m" "mod install `"$mp`" --yes" }
    Cap 'layout-list' 'layout list'
} finally { Pop-Location }
Write-Output "daemon $daemon, agents $($pids -join ',')"
