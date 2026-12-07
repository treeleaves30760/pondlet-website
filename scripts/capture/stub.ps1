# A stand-in agent for the website's captures. It calls no model: it says its state with
# OSC 7501, prints what it was given, and plays its part in the review-team example.
param([string]$Role)
$e = [char]27
$bel = [char]7
$p = $env:PONDLET_BIN
function State([string]$s) { [Console]::Out.Write("$e]7501;state=$s" + ":app=stand-in$bel"); [Console]::Out.Flush() }
function Say([string]$t) { [Console]::Out.Write("$t`r`n"); [Console]::Out.Flush() }
function Prompt() { [Console]::Out.Write("$e[36m$($env:PONDLET_AGENT)>$e[0m "); [Console]::Out.Flush() }

# Every agent CLI turns bracketed paste on; pondlet types nothing into a program that has not.
[Console]::Out.Write("$e[?2004h"); [Console]::Out.Flush()
Say "$e[1mstand-in for the $Role$e[0m $e[2m(a script for the site's captures; no model is called)$e[0m"
Say ""
Prompt
State idle
while ($true) {
    $line = [Console]::In.ReadLine()
    if ($null -eq $line) { break }
    # A bracketed paste may span lines: take everything up to its end marker as one message.
    if ($line.Contains("$e[200~")) {
        while (-not $line.Contains("$e[201~")) {
            $more = [Console]::In.ReadLine()
            if ($null -eq $more) { break }
            $line = "$line $more"
        }
        $line = $line.Replace("$e[200~", '').Replace("$e[201~", '').Trim()
    }
    State working
    Say ""
    Say "got: $line"
    if ($line -like '*`[briefing from pondlet`]*') {
        Say "$e[2mread the briefing$e[0m"
    } elseif ($line -like '*keep working*') {
        $files = 'cache.rs', 'store.rs', 'lib.rs', 'cache_tests.rs'
        $n = 0
        while ($true) {
            Start-Sleep -Milliseconds 1800
            $n++
            $f = $files[$n % $files.Count]
            if ($n % 3 -eq 0) { Say "  $e[32mtest$e[0m cache::$($f -replace '\.rs','')_$n ... ok" }
            else { Say "  editing src/$f" }
        }
    } elseif ($Role -eq 'developer' -and $line -like '*from #tasks*') {
        Say "  reading crates/parser/src/lib.rs"
        Start-Sleep -Milliseconds 900
        Say "  running cargo test -p parser"
        Start-Sleep -Milliseconds 900
        Say "  $e[32mtest result: ok. 14 passed$e[0m"
        & $p send "#review" "change ready: parser.rs fixed, 14 tests pass" | Out-Null
        Say "posted on #review"
    } elseif ($Role -eq 'reviewer' -and $line -like '*database*') {
        Say "  $e[33mwhich database should the cache use?$e[0m"
        & $p report --blocked "which database should the cache use: Postgres or SQLite?" | Out-Null
        State blocked
        Prompt
        continue
    } elseif ($Role -eq 'reviewer' -and $line -like '*from #review*') {
        Say "  reading the diff of parser.rs"
        Start-Sleep -Milliseconds 900
        Say "  $e[32m14 passed, 0 failed$e[0m"
        & $p send "#approved" "approved: the change is safe to merge" | Out-Null
        Say "posted on #approved"
    } elseif ($Role -eq 'lead' -and $line -like '*from user*') {
        & $p board append "- [ ] parser: fix the failing test (developer, then reviewer)" | Out-Null
        & $p report "plan written to the board: one task for the developer, then a review" | Out-Null
        Say "reported to user"
        State done
        Prompt
        continue
    } elseif ($Role -eq 'lead' -and $line -like '*report from*') {
        Say "  noted"
    }
    Prompt
    State idle
}
