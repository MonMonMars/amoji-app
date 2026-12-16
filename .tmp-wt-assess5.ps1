$ErrorActionPreference = 'Continue'
$root = 'D:/AI app development/amoji-app'
$r = Get-Content "$root/.tmp-wt-audit.json" -Raw | ConvertFrom-Json
$out = @()
foreach ($w in $r) {
  if ($w.dirtyCount -eq 0) { continue }
  $dirtyFiles = @()
  foreach ($line in ($w.dirty -split ' \| ')) {
    if ([string]::IsNullOrWhiteSpace($line)) { continue }
    $line = $line.Trim()
    $st = $line.Substring(0,2)
    if ($st -match 'D') { continue }
    $dirtyFiles += $line.Substring(2).Trim().Trim('"')
  }
  $crCheck = @(git -C $w.path diff --ignore-cr-at-eol --numstat 2>$null | Where-Object { $_ -match '\S' })
  if ($crCheck.Count -eq 0) {
    $out += [pscustomobject]@{ path=$w.path; branch=$w.branch; case='CRLF-only (no real change)'; unshipped=0; unshippedList=''; shipped=0; unknown=0 }
    continue
  }
  $shipped = 0; $unknown = @()
  foreach ($f in $dirtyFiles) {
    $full = Join-Path $w.path $f
    if (-not (Test-Path $full)) { continue }
    $local = (git -C $w.path hash-object -- $f 2>$null)
    if (-not $local) { continue }
    $hit = git -C $root log --oneline -1 origin/main --find-object=$local 2>$null
    if ($hit) { $shipped++ } else { $unknown += $f }
  }
  $case = if ($unknown.Count -eq 0) { 'all dirty content already in main history' } else { 'HAS CONTENT NOT IN MAIN' }
  $out += [pscustomobject]@{
    path=$w.path; branch=$w.branch; case=$case; unshipped=$unknown.Count;
    unshippedList=($unknown -join ', '); shipped=$shipped; unknown=0
  }
}
$out | ConvertTo-Json -Depth 3 | Set-Content -Path "$root/.tmp-wt-assess5.json" -Encoding UTF8
Write-Output "done $($out.Count)"
