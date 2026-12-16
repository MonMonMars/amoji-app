$ErrorActionPreference = 'Continue'
$root = 'D:/AI app development/amoji-app'
$blobFile = "$root/.tmp-main-blobs.txt"
if (-not (Test-Path $blobFile)) {
  git -C $root rev-list --objects origin/main | ForEach-Object { ($_ -split ' ')[0] } | Set-Content -Path $blobFile -Encoding ASCII
}
$mainBlobs = [System.Collections.Generic.HashSet[string]]::new()
foreach ($l in [System.IO.File]::ReadLines($blobFile)) { if ($l) { [void]$mainBlobs.Add($l.Trim()) } }
Write-Output "main blobs: $($mainBlobs.Count)"
$r = Get-Content "$root/.tmp-wt-audit.json" -Raw | ConvertFrom-Json
$out = @()
foreach ($w in $r) {
  if ($w.dirtyCount -eq 0) { continue }
  $crCheck = @(git -C $w.path diff --ignore-cr-at-eol --numstat 2>$null | Where-Object { $_ -match '\S' })
  if ($crCheck.Count -eq 0) {
    $out += [pscustomobject]@{ path=$w.path; branch=$w.branch; verdict='CRLF-only'; notInMain=0; notInMainList=''; inMainOld=0 }
    continue
  }
  $dirtyFiles = @()
  foreach ($line in ($w.dirty -split ' \| ')) {
    if ([string]::IsNullOrWhiteSpace($line)) { continue }
    $line = $line.Trim(); $st = $line.Substring(0,2)
    if ($st -match 'D') { continue }
    $dirtyFiles += $line.Substring(2).Trim().Trim('"')
  }
  $inMainOld = 0; $notInMain = @()
  foreach ($f in $dirtyFiles) {
    $full = Join-Path $w.path $f
    if (-not (Test-Path $full -PathType Leaf)) { continue }
    $local = (git -C $w.path hash-object -- $f 2>$null)
    if (-not $local) { continue }
    if ($mainBlobs.Contains($local)) { $inMainOld++ } else { $notInMain += $f }
  }
  $verdict = if ($notInMain.Count -eq 0) { 'content exists somewhere in main history (stale/superseded)' } else { 'CONTENT NOT IN MAIN HISTORY' }
  $out += [pscustomobject]@{ path=$w.path; branch=$w.branch; verdict=$verdict; notInMain=$notInMain.Count; notInMainList=($notInMain -join ', '); inMainOld=$inMainOld }
}
$out | ConvertTo-Json -Depth 3 | Set-Content -Path "$root/.tmp-wt-assess6.json" -Encoding UTF8
Write-Output "done $($out.Count)"
