$ErrorActionPreference = 'Continue'
$root = 'D:/AI app development/amoji-app'
$r = Get-Content "$root/.tmp-wt-audit.json" -Raw | ConvertFrom-Json
$out = @()
foreach ($w in $r) {
  if ($w.dirtyCount -eq 0) { continue }
  $wsOnly = @(git -C $w.path diff --stat --ignore-all-space 2>$null)
  $realDiff = @(git -C $w.path diff --numstat 2>$null)
  $ins = 0; $del = 0
  foreach ($l in $realDiff) {
    $p = $l -split "`t"
    if ($p.Count -ge 2 -and $p[0] -match '^\d+$') { $ins += [int]$p[0]; $del += [int]$p[1] }
  }
  $wsOnlyCount = ($wsOnly | Where-Object { $_ -match '\|' }).Count
  # which dirty files have HEAD content equal to main content (=> genuine uncommitted delta)
  $genuine = @()
  foreach ($line in ($w.dirty -split ' \| ')) {
    if ([string]::IsNullOrWhiteSpace($line)) { continue }
    $line = $line.Trim()
    $st = $line.Substring(0,2)
    if ($st -match 'D') { continue }
    $f = $line.Substring(2).Trim().Trim('"')
    $headB = (git -C $w.path rev-parse "HEAD:$f" 2>$null)
    $mainB = (git -C $root rev-parse "origin/main:$f" 2>$null)
    if ($headB -and $mainB -and $headB -eq $mainB) { $genuine += $f }
  }
  $out += [pscustomobject]@{
    path = $w.path
    branch = $w.branch
    dirtyCount = $w.dirtyCount
    ahead = $w.ahead
    ins = $ins
    del = $del
    wsOnlyFiles = $wsOnlyCount
    genuineFiles = $genuine.Count
    genuineList = ($genuine -join ', ')
  }
}
$out | ConvertTo-Json -Depth 3 | Set-Content -Path "$root/.tmp-wt-assess2.json" -Encoding UTF8
Write-Output "done $($out.Count)"
