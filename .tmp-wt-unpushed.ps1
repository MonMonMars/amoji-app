$ErrorActionPreference = 'Continue'
$root = 'D:/AI app development/amoji-app'
$r = Get-Content "$root/.tmp-wt-audit.json" -Raw | ConvertFrom-Json
$out = @()
foreach ($w in $r) {
  if (-not (Test-Path $w.path)) { continue }
  $unpushed = @(git -C $w.path log origin/main..HEAD --not --remotes --format="%H|%s" 2>$null)
  if ($unpushed.Count -eq 0) { continue }
  foreach ($u in $unpushed) {
    $sha = $u.Split('|')[0]
    $subj = $u.Split('|',2)[1]
    $cherry = @(git -C $w.path cherry origin/main $sha 2>$null)
    $equiv = ($cherry.Count -gt 0 -and $cherry[0] -like '-*')
    $out += [pscustomobject]@{
      leaf = (Split-Path $w.path -Leaf); branch = $w.branch; sha = $sha.Substring(0,8)
      subject = $subj; patchOnMain = $equiv
      files = (@(git -C $w.path show --name-only --format="" $sha 2>$null | Where-Object {$_ -ne ''}) -join ', ')
    }
  }
}
$out | ConvertTo-Json -Depth 3 | Set-Content -Path "$root/.tmp-wt-unpushed.json" -Encoding UTF8
Write-Output "done $($out.Count)"
