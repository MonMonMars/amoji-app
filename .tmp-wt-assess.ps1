$ErrorActionPreference = 'Continue'
$root = 'D:/AI app development/amoji-app'
$r = Get-Content "$root/.tmp-wt-audit.json" -Raw | ConvertFrom-Json
$out = @()
foreach ($w in $r) {
  if ($w.dirtyCount -eq 0 -and $w.ahead -eq 0) { continue }
  $same = 0; $diff = 0; $gone = 0
  $diffFiles = @()
  foreach ($line in ($w.dirty -split ' \| ')) {
    if ([string]::IsNullOrWhiteSpace($line)) { continue }
    $line = $line.Trim()
    $st = $line.Substring(0,2)
    $f = $line.Substring(2).Trim().Trim('"')
    if ($st -match 'D|R') { $gone++; continue }
    $full = Join-Path $w.path $f
    if (-not (Test-Path $full)) { $gone++; continue }
    $local = (git -C $w.path hash-object -- $f 2>$null)
    $mainB = (git -C $root rev-parse "origin/main:$f" 2>$null)
    if (-not $mainB) { $diff++; $diffFiles += "$f (new file)"; continue }
    if ($local -eq $mainB) { $same++ } else { $diff++; $diffFiles += $f }
  }
  $out += [pscustomobject]@{
    path = $w.path
    branch = $w.branch
    dirtyCount = $w.dirtyCount
    ahead = $w.ahead
    sameAsMain = $same
    differs = $diff
    gone = $gone
    differsFiles = ($diffFiles -join ', ')
  }
}
$out | ConvertTo-Json -Depth 3 | Set-Content -Path "$root/.tmp-wt-assess.json" -Encoding UTF8
Write-Output "done $($out.Count)"
