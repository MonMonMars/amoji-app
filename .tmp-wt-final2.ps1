$ErrorActionPreference = 'Continue'
$root = 'D:/AI app development/amoji-app'
$mainBlobs = [System.Collections.Generic.HashSet[string]]::new()
foreach ($l in [System.IO.File]::ReadLines("$root/.tmp-main-blobs.txt")) { if ($l) { [void]$mainBlobs.Add($l.Trim()) } }
$targets = @(
 'D:/amoji-wt-search','D:/amoji-wt-j133','D:/amoji-wt-j111b','D:/amoji-wt-j132-idle5',
 'D:/AI app development/amoji-app-mic','D:/amoji-wt-poke-cadence','D:/amoji-wt-poke-round2',
 'D:/amoji-wt-j128','D:/amoji-wt-j123','D:/amoji-wt-j121','D:/amoji-wt-ship','D:/amoji-wt-j125b',
 'D:/amoji-wt-j130','D:/amoji-wt-j129','D:/amoji-wt-j127','D:/amoji-wt-j111','D:/amoji-wt-j137-rec',
 'D:/amoji-wt-waitphase','D:/amoji-yue-probe'
)
$out = @()
foreach ($w in $targets) {
  if (-not (Test-Path $w)) { continue }
  # every path dirty vs HEAD (index + worktree), CR-insensitive
  $paths = @(git -C $w diff --name-only --ignore-cr-at-eol HEAD 2>$null)
  $staged = @(git -C $w diff --cached --name-only --ignore-cr-at-eol HEAD 2>$null)
  $novel = @(); $old = 0
  foreach ($f in $paths) {
    $full = Join-Path $w $f
    if (-not (Test-Path $full -PathType Leaf)) { continue }
    $disk = (git -C $w hash-object -- $f 2>$null)
    if (-not $disk) { continue }
    if ($mainBlobs.Contains($disk)) { $old++ } else { $novel += $f }
  }
  $out += [pscustomobject]@{
    leaf = (Split-Path $w -Leaf); realChanged = $paths.Count; stagedReal = $staged.Count
    contentOnMain = $old; novel = $novel.Count
    novelList = (($novel | Select-Object -First 6) -join ', ')
  }
}
$out | ForEach-Object { "{0,-22} realChanged={1,3} staged={2,3} onMain={3,3} NOVEL={4,3}  {5}" -f $_.leaf, $_.realChanged, $_.stagedReal, $_.contentOnMain, $_.novel, $_.novelList }
