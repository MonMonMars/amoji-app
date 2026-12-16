$ErrorActionPreference = 'Continue'
$root = 'D:/AI app development/amoji-app'
$r = Get-Content "$root/.tmp-wt-audit.json" -Raw | ConvertFrom-Json
$out = @()
foreach ($w in $r) {
  if (-not (Test-Path $w.path)) { continue }
  $raw = @(git -C $w.path diff --numstat HEAD 2>$null | Where-Object { $_ -match '\S' })
  if ($raw.Count -eq 0) { continue }
  $real = @(git -C $w.path diff --ignore-cr-at-eol --name-only HEAD 2>$null)
  $stagedReal = @(git -C $w.path diff --cached --ignore-cr-at-eol --name-only HEAD 2>$null)
  $ins = 0; $del = 0
  foreach ($l in $real) { }
  $num = @(git -C $w.path diff --ignore-cr-at-eol --numstat HEAD 2>$null | Where-Object { $_ -match '\S' })
  foreach ($n in $num) { $p = $n -split "`t"; if ($p.Count -ge 2 -and $p[0] -match '^\d+$') { $ins += [int]$p[0]; $del += [int]$p[1] } }
  $kind = if ($real.Count -eq 0) { 'CRLF-only' } else { 'REAL WORK' }
  $out += [pscustomobject]@{
    leaf = (Split-Path $w.path -Leaf); branch = $w.branch
    rawFiles = $raw.Count; realFiles = $real.Count; stagedReal = $stagedReal.Count
    plus = $ins; minus = $del; kind = $kind
  }
}
$out | ForEach-Object { "{0,-22} {1,-14} raw={2,3} real={3,3} (staged {4,3}) +{5}/-{6}  {7}" -f $_.leaf, $_.kind, $_.rawFiles, $_.realFiles, $_.stagedReal, $_.plus, $_.minus, $_.branch }
