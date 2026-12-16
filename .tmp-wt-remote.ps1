$ErrorActionPreference = 'Continue'
$root = 'D:/AI app development/amoji-app'
$r = Get-Content "$root/.tmp-wt-audit.json" -Raw | ConvertFrom-Json
$allRemote = @(git -C $root ls-remote --heads origin 2>$null | ForEach-Object { ($_ -split "`t")[0] })
$remoteSet = [System.Collections.Generic.HashSet[string]]::new()
foreach ($s in $allRemote) { if ($s) { [void]$remoteSet.Add($s.Trim()) } }
Write-Output "remote head count: $($remoteSet.Count)"
$out = @()
foreach ($w in $r) {
  if (-not (Test-Path $w.path)) { continue }
  $unpushed = @(git -C $w.path rev-list origin/main..HEAD --not --remotes 2>$null)
  if ($unpushed.Count -eq 0) { continue }
  $shas = @()
  foreach ($u in $unpushed) { $shas += $u.Substring(0,8) }
  $out += [pscustomobject]@{
    leaf = (Split-Path $w.path -Leaf); branch = $w.branch
    head = $w.head; unpushedCommits = $unpushed.Count
    shas = ($shas -join ',')
    onRemote = ($remoteSet.Contains((git -C $w.path rev-parse HEAD 2>$null)))
  }
}
$out | ForEach-Object { "{0,-24} {1,-40} unpushed={2} headOnAnyRemote={3} shas={4}" -f $_.leaf, $_.branch, $_.unpushedCommits, $_.onRemote, $_.shas }
