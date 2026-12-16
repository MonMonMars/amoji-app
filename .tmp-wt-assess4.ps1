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
  $diffVsMain = @(git -C $w.path diff --ignore-cr-at-eol --name-only origin/main 2>$null)
  $unique = @($dirtyFiles | Where-Object { $diffVsMain -contains $_ })
  $already = @($dirtyFiles | Where-Object { $diffVsMain -notcontains $_ })
  $out += [pscustomobject]@{
    path = $w.path
    branch = $w.branch
    dirtyFiles = $dirtyFiles.Count
    unique = $unique.Count
    alreadyShipped = $already.Count
    uniqueList = ($unique | Select-Object -First 12) -join ', '
    alreadyList = ($already | Select-Object -First 6) -join ', '
  }
}
$out | ConvertTo-Json -Depth 3 | Set-Content -Path "$root/.tmp-wt-assess4.json" -Encoding UTF8
Write-Output "done $($out.Count)"
