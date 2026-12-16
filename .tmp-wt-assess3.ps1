$ErrorActionPreference = 'Continue'
$root = 'D:/AI app development/amoji-app'
$r = Get-Content "$root/.tmp-wt-audit.json" -Raw | ConvertFrom-Json
$out = @()
foreach ($w in $r) {
  if ($w.dirtyCount -eq 0) { continue }
  # working tree vs origin/main, CR-insensitive
  $vsMain = @(git -C $w.path diff --ignore-cr-at-eol --numstat origin/main 2>$null | Where-Object { $_ -match '\S' })
  $vsHead = @(git -C $w.path diff --ignore-cr-at-eol --numstat HEAD 2>$null | Where-Object { $_ -match '\S' })
  # files dirty vs HEAD but identical to main
  $shippedAlready = 0; $unique = @()
  foreach ($l in $vsHead) {
    $p = $l -split "`t"
    if ($p.Count -lt 3) { continue }
    $inline = @(git -C $w.path diff --ignore-cr-at-eol --numstat origin/main -- $p[2] 2>$null | Where-Object { $_ -match '\S' })
    if ($inline.Count -eq 0) { $shippedAlready++ } else { $unique += $p[2] }
  }
  $out += [pscustomobject]@{
    path = $w.path
    branch = $w.branch
    dirtyVsHead = $vsHead.Count
    vsMain = $vsMain.Count
    alreadyShipped = $shippedAlready
    unique = $unique.Count
    uniqueList = ($unique -join ', ')
  }
}
$out | ConvertTo-Json -Depth 3 | Set-Content -Path "$root/.tmp-wt-assess3.json" -Encoding UTF8
Write-Output "done $($out.Count)"
