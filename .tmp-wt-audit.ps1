$ErrorActionPreference = 'Continue'
$root = 'D:/AI app development/amoji-app'
$rows = @()
$paths = git -C $root worktree list --porcelain | Where-Object { $_ -like 'worktree *' } | ForEach-Object { $_.Substring(9) }
foreach ($p in $paths) {
  $exists = Test-Path $p
  $dirty = @()
  $ahead = 0
  $aheadList = @()
  $branch = ''
  $head = ''
  if ($exists) {
    $dirty = @(git -C $p status --porcelain --untracked-files=no 2>$null)
    $head = (git -C $p rev-parse --short HEAD 2>$null)
    $branch = (git -C $p rev-parse --abbrev-ref HEAD 2>$null)
    $aheadList = @(git -C $p log origin/main..HEAD --oneline 2>$null)
    $ahead = $aheadList.Count
  }
  $rows += [pscustomobject]@{
    path = $p
    exists = $exists
    branch = $branch
    head = $head
    dirtyCount = $dirty.Count
    dirty = ($dirty -join ' | ')
    ahead = $ahead
    aheadList = ($aheadList -join ' ;; ')
  }
}
$rows | ConvertTo-Json -Depth 3 | Set-Content -Path "$root/.tmp-wt-audit.json" -Encoding UTF8
Write-Output "done $($rows.Count)"
