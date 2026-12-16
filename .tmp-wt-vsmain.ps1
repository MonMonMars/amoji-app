$ErrorActionPreference = 'Continue'
$root = 'D:/AI app development/amoji-app'
$r = Get-Content "$root/.tmp-wt-audit.json" -Raw | ConvertFrom-Json
$out = @()
foreach ($w in $r) {
  if (-not (Test-Path $w.path)) { continue }
  if ($w.dirtyCount -eq 0 -and $w.ahead -eq 0) { continue }
  # working tree (index+disk) vs origin/main, ignoring CR
  $vsMain = @(git -C $w.path diff --ignore-cr-at-eol --name-only origin/main 2>$null)
  # committed HEAD vs origin/main, ignoring CR
  $headVsMain = @(git -C $w.path diff --ignore-cr-at-eol --name-only origin/main HEAD 2>$null)
  $out += [pscustomobject]@{
    leaf = (Split-Path $w.path -Leaf); branch = $w.branch
    ahead = $w.ahead
    worktreeDiffersFromMain = $vsMain.Count
    committedDiffersFromMain = $headVsMain.Count
    sample = (($vsMain | Select-Object -First 5) -join ', ')
  }
}
$out | ConvertTo-Json -Depth 3 | Set-Content -Path "$root/.tmp-wt-vsmain.json" -Encoding UTF8
$out | Sort-Object -Property worktreeDiffersFromMain -Descending | ForEach-Object { "{0,-22} ahead={1,2} worktree-vs-main={2,4} HEAD-vs-main={3,4}  {4}" -f $_.leaf, $_.ahead, $_.worktreeDiffersFromMain, $_.committedDiffersFromMain, ($_.sample.Substring(0,[Math]::Min(80,$_.sample.Length))) }
