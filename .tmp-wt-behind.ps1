$ErrorActionPreference = 'Continue'
$root = 'D:/AI app development/amoji-app'
$r = Get-Content "$root/.tmp-wt-audit.json" -Raw | ConvertFrom-Json
$out = @()
foreach ($w in $r) {
  $behind = 0
  try { $behind = [int](git -C $w.path rev-list --count HEAD..origin/main 2>$null) } catch {}
  $remoteRef = ''
  if ($w.branch -and $w.branch -ne 'HEAD') {
    $remoteRef = (git -C $root ls-remote --heads origin $w.branch 2>$null)
  }
  $out += [pscustomobject]@{
    path = $w.path; branch = $w.branch; head = $w.head
    dirtyCount = $w.dirtyCount; ahead = $w.ahead; behind = $behind
    pushed = [bool]$remoteRef
  }
}
$out | ConvertTo-Json -Depth 3 | Set-Content -Path "$root/.tmp-wt-behind.json" -Encoding UTF8
Write-Output "done $($out.Count)"
