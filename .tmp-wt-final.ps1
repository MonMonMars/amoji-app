$ErrorActionPreference = 'Continue'
$root = 'D:/AI app development/amoji-app'
$r = Get-Content "$root/.tmp-wt-audit.json" -Raw | ConvertFrom-Json
$out = @()
foreach ($w in $r) {
  if (-not (Test-Path $w.path)) { continue }
  $staged = @(git -C $w.path diff --cached --numstat 2>$null | Where-Object { $_ -match '\S' })
  $stagedCR = @(git -C $w.path diff --cached --ignore-cr-at-eol --numstat 2>$null | Where-Object { $_ -match '\S' })
  $unstaged = @(git -C $w.path diff --numstat 2>$null | Where-Object { $_ -match '\S' })
  $unstagedCR = @(git -C $w.path diff --ignore-cr-at-eol --numstat 2>$null | Where-Object { $_ -match '\S' })
  # unpushed commits whose patch is not already on main
  $cherry = @(git -C $w.path cherry origin/main HEAD 2>$null)
  $unpushedShas = @(git -C $w.path log origin/main..HEAD --not --remotes --format=%h 2>$null)
  $unpushedNotMerged = @()
  $cherryPlus = @($cherry | Where-Object { $_ -like '+*' } | ForEach-Object { $_.Substring(2) })
  foreach ($p in $cherryPlus) { if ($unpushedShas -contains $p.Substring(0, [Math]::Min(7, $p.Length))) { $unpushedNotMerged += $p } }
  $out += [pscustomobject]@{
    path = $w.path; leaf = (Split-Path $w.path -Leaf); branch = $w.branch
    staged = $staged.Count; stagedCR = $stagedCR.Count
    unstaged = $unstaged.Count; unstagedCR = $unstagedCR.Count
    unpushedCount = $unpushedShas.Count
    unpushedNotMerged = $unpushedNotMerged.Count
    unpushedList = ($unpushedShas -join ',')
  }
}
$out | ConvertTo-Json -Depth 3 | Set-Content -Path "$root/.tmp-wt-final.json" -Encoding UTF8
Write-Output "done $($out.Count)"
