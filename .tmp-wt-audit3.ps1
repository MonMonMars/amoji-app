$ErrorActionPreference = 'Continue'
$root = 'D:/AI app development/amoji-app'
$r = Get-Content "$root/.tmp-wt-audit2.json" -Raw | ConvertFrom-Json
$out = @()
foreach ($w in $r) {
  $plus = @(git -C $w.path cherry origin/main HEAD 2>$null | Where-Object { $_ -like '+*' })
  $minus = @(git -C $w.path cherry origin/main HEAD 2>$null | Where-Object { $_ -like '-*' })
  $treeDiff = @(git -C $w.path diff --name-only origin/main HEAD 2>$null)
  $out += [pscustomobject]@{
    path = $w.path
    branch = $w.branch
    head = $w.head
    dirtyCount = $w.dirtyCount
    aheadMain = $w.aheadMain
    unpushed = $w.unpushed
    cherryPlus = $plus.Count
    cherryMinus = $minus.Count
    treeDiffFiles = $treeDiff.Count
    plusSubjects = (($plus | ForEach-Object { $_.Substring(2, [Math]::Min(80, $_.Length-2)).Trim() }) -join ' ;; ')
    diffSample = (($treeDiff | Select-Object -First 8) -join ', ')
    dirty = $w.dirty
  }
}
$out | ConvertTo-Json -Depth 3 | Set-Content -Path "$root/.tmp-wt-audit3.json" -Encoding UTF8
Write-Output "done"
