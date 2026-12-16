$ErrorActionPreference = 'Continue'
$root = 'D:/AI app development/amoji-app'
$r = Get-Content "$root/.tmp-wt-audit.json" -Raw | ConvertFrom-Json
$out = @()
foreach ($w in $r) {
  if (-not (Test-Path $w.path)) { continue }
  if ($w.dirtyCount -eq 0 -and $w.ahead -eq 0) { continue }
  $behind = 0
  try { $behind = [int](git -C $w.path rev-list --count HEAD..origin/main 2>$null) } catch {}
  # working tree vs origin/main (CR-insensitive)
  $n = @(git -C $w.path diff --ignore-cr-at-eol --numstat origin/main 2>$null | Where-Object { $_ -match '\S' })
  $ins = 0; $del = 0; $files = 0
  foreach ($l in $n) {
    $p = $l -split "`t"
    if ($p.Count -ge 2 -and $p[0] -match '^\d+$') { $ins += [int]$p[0]; $del += [int]$p[1]; $files++ }
  }
  # how many of those files exist on main at all (modified vs brand-new)
  $newFiles = 0; $modFiles = 0
  foreach ($l in $n) {
    $p = $l -split "`t"
    if ($p.Count -lt 3) { continue }
    $exists = git -C $root cat-file -e "origin/main:$($p[2])" 2>$null
    if ($LASTEXITCODE -eq 0) { $modFiles++ } else { $newFiles++ }
  }
  $out += [pscustomobject]@{
    leaf = (Split-Path $w.path -Leaf); branch = $w.branch
    dirty = $w.dirtyCount; ahead = $w.ahead; behind = $behind
    ins = $ins; del = $del; filesVsMain = $files; newFiles = $newFiles; modFiles = $modFiles
  }
}
$out | ConvertTo-Json -Depth 3 | Set-Content -Path "$root/.tmp-wt-classify.json" -Encoding UTF8
Write-Output "done $($out.Count)"
