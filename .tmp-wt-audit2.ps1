$ErrorActionPreference = 'Continue'
$root = 'D:/AI app development/amoji-app'
$r = Get-Content "$root/.tmp-wt-audit.json" -Raw | ConvertFrom-Json
$out = @()
foreach ($w in $r) {
  $unpushed = @(git -C $w.path rev-list origin/main..HEAD --not --remotes 2>$null --oneline)
  $aheadMain = @(git -C $w.path log origin/main..HEAD --oneline 2>$null)
  $remoteContains = ''
  $out += [pscustomobject]@{
    path = $w.path
    branch = $w.branch
    head = $w.head
    dirtyCount = $w.dirtyCount
    aheadMain = $aheadMain.Count
    unpushed = $unpushed.Count
    aheadSubjects = ($aheadMain | Select-Object -First 4) -join ' ;; '
    unpushedSubjects = ($unpushed | Select-Object -First 4) -join ' ;; '
    dirty = $w.dirty
  }
}
$out | ConvertTo-Json -Depth 3 | Set-Content -Path "$root/.tmp-wt-audit2.json" -Encoding UTF8
Write-Output "done"
