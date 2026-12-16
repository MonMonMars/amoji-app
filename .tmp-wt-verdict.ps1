$ErrorActionPreference = 'Continue'
$root = 'D:/AI app development/amoji-app'
$blobFile = "$root/.tmp-main-blobs.txt"
$mainBlobs = [System.Collections.Generic.HashSet[string]]::new()
foreach ($l in [System.IO.File]::ReadLines($blobFile)) { if ($l) { [void]$mainBlobs.Add($l.Trim()) } }
$targets = @(
 'D:/amoji-wt-poke-round2','D:/amoji-wt-j132-idle5','D:/AI app development/amoji-app-mic',
 'D:/amoji-wt-poke-cadence','D:/amoji-wt-j128','D:/amoji-wt-j123','D:/amoji-wt-j121',
 'D:/amoji-wt-j130','D:/amoji-wt-j127','D:/amoji-wt-j129','D:/amoji-wt-ship','D:/amoji-wt-j125b',
 'D:/amoji-wt-j111','D:/amoji-wt-j133','D:/amoji-wt-j111b','D:/amoji-wt-j137-rec',
 'D:/amoji-wt-waitphase','D:/amoji-wt-search','D:/amoji-yue-probe'
)
$out = @()
foreach ($w in $targets) {
  if (-not (Test-Path $w)) { continue }
  $names = @(git -C $w diff --name-only HEAD 2>$null)
  if ($names.Count -eq 0) { $names = @() }
  # also untracked-modified case: use status list if diff empty
  $genuine = @(); $shipped = @()
  foreach ($f in $names) {
    if (-not (Test-Path (Join-Path $w $f) -PathType Leaf)) { continue }
    $disk = (git -C $w hash-object -- $f 2>$null)
    if (-not $disk) { continue }
    if ($mainBlobs.Contains($disk)) { $shipped += $f } else { $genuine += $f }
  }
  $out += [pscustomobject]@{
    leaf = (Split-Path $w -Leaf)
    headVsMainDiff = @(git -C $w diff --numstat --ignore-cr-at-eol HEAD 2>$null | Where-Object {$_ -match '\S'}).Count
    uncommittedFiles = $names.Count
    shippedLater = $shipped.Count
    novel = $genuine.Count
    novelList = ($genuine -join ', ')
  }
}
$out | ConvertTo-Json -Depth 3 | Set-Content -Path "$root/.tmp-wt-verdict.json" -Encoding UTF8
Write-Output "done $($out.Count)"
