# The last two captures, after the page screenshots: `pondlet down` (in the stand-in team's
# folder) and `pondlet serve stop`, written verbatim next to capture.ps1's other outputs. Then
# checks by process id that the daemon and every agent capture.ps1 started are gone.
param([string]$Bin, [string]$Root)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$out = Join-Path $here 'out'
$pids = Get-Content -Raw -Encoding utf8 (Join-Path $here 'pids.json') | ConvertFrom-Json
$env:PONDLET_CONFIG_DIR = $pids.config
$env:COLUMNS = '78'

function Cap([string]$name, [string]$cmdArgs) {
    $file = Join-Path $out "$name.txt"
    cmd /d /c "`"$Bin`" $cmdArgs > `"$file`" 2>&1"
    Add-Content -Encoding utf8 (Join-Path $out '_commands.txt') "$name`t$LASTEXITCODE`tpondlet $cmdArgs"
}

Push-Location (Join-Path (Resolve-Path $Root).Path 'review-team')
try {
    Cap 'down' 'down'
    Cap 'serve-stop' 'serve stop'
} finally { Pop-Location }

$deadline = (Get-Date).AddSeconds(30)
do {
    Start-Sleep -Milliseconds 500
    $alive = @(@($pids.daemon) + @($pids.agents) | Where-Object { $_ -and (Get-Process -Id $_ -ErrorAction SilentlyContinue) })
} while ($alive.Count -and (Get-Date) -lt $deadline)
if ($alive.Count) { throw "still running: $($alive -join ', ')" }
Write-Output "gone: daemon $($pids.daemon), agents $(@($pids.agents) -join ',')"
