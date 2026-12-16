$ErrorActionPreference = 'Continue'
$root = 'D:/AI app development/amoji-app'
$r = Get-Content "$root/.tmp-wt-audit.json" -Raw | ConvertFrom-Json
$out = @()
foreach ($w in $r) {
  if (-not (Test-Path $w.path)) { continue }
  $ahead = @(git -C $w.path log origin/main..HEAD --format="%H|%s" 2>$null)
  if ($ahead.Count -eq 0) { continue }
  $notMerged = @()
  foreach ($a in $ahead) {
    $sha = $a.Split('|')[0]
    $subj = $a.Split('|',2)[1]
    $c = @(git -C $w.path cherry origin/main $sha 2>$null)
    $onMain = ($c.Count -gt 0 -and $c[0] -like '-*')
    if (-not $onMain) { $notMerged += "$($sha.Substring(0,8)) $subj" }
  }
  if ($notMerged.Count -eq 0) { continue }
  $remoteHas = @(git -C $w.path branch -r --contains HEAD 2>$null | Where-Object { $_ -match 'origin/' })
  $out += [pscustomobject]@{
    leaf = (Split-Path $w.path -Leaf); branch = $w.branch
    ahead = $ahead.Count; notMerged = $notMerged.Count
    pushedTo = ($remoteHas -join ',')
    subjects = ($notMerged | Select-Object -First 3) -join ' ;; '
  }
}
$out | ConvertTo-Json -Depth 3 | Set-Content -Path "$root/.tmp-wt-unmerged.json" -Encoding UTF8
Write-Output "done $($out.Count)"
