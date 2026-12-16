$ErrorActionPreference = 'Continue'
$root = 'D:/AI app development/amoji-app'
$mainBlobs = [System.Collections.Generic.HashSet[string]]::new()
foreach ($l in [System.IO.File]::ReadLines("$root/.tmp-main-blobs.txt")) { if ($l) { [void]$mainBlobs.Add($l.Trim()) } }
$targets = @(
 @('amoji-wt-gate-fix','D:/amoji-wt-gate-fix','dc6d170a'),
 @('amoji-wt-idle10','D:/amoji-wt-idle10','5bb27322'),
 @('amoji-wt-j111','D:/amoji-wt-j111','7bdd2621'),
 @('amoji-wt-j116','D:/amoji-wt-j116','dd44eacb'),
 @('amoji-wt-j118-record','D:/amoji-wt-j118-record','d8c3b1d2'),
 @('amoji-app-cast-credit-wt','D:/AI app development/amoji-app-cast-credit-wt','03064e1f'),
 @('amoji-wt-cdnwant','D:/amoji-wt-cdnwant','dce13c5a'),
 @('amoji-wt-chatmic','D:/amoji-wt-chatmic','5f60afca'),
 @('amoji-wt-handofffinish','D:/amoji-wt-handofffinish','fef81fbd'),
 @('amoji-wt-merge-675','D:/amoji-wt-merge-675','b8c3aad8'),
 @('amoji-wt-merge-677','D:/amoji-wt-merge-677','07b84d10'),
 @('amoji-wt-merge-678','D:/amoji-wt-merge-678','2df21980'),
 @('amoji-wt-j125b','D:/amoji-wt-j125b','111331e2')
)
$out = @()
foreach ($t in $targets) {
  $name = $t[0]; $p = $t[1]; $sha = $t[2]
  if (-not (Test-Path $p)) { $out += [pscustomobject]@{ wt=$name; sha=$sha; files=-1; contentOnMain=0; novelFiles=0; novel='MISSING DIR' }; continue }
  $files = @(git -C $p show --name-only --format="" $sha 2>$null | Where-Object { $_ -ne '' })
  $shipped = 0; $novel = @()
  foreach ($f in $files) {
    $b = (git -C $p rev-parse "$sha`:$f" 2>$null)
    if (-not $b) { continue }
    if ($mainBlobs.Contains($b)) { $shipped++ } else { $novel += $f }
  }
  $out += [pscustomobject]@{ wt=$name; sha=$sha; files=$files.Count; contentOnMain=$shipped; novelFiles=$novel.Count; novel=($novel -join ', ') }
}
$out | ForEach-Object { "{0,-24} {1} files={2,3} onMain={3,2} novel={4,2} {5}" -f $_.wt, $_.sha, $_.files, $_.contentOnMain, $_.novelFiles, ($_.novel.Substring(0,[Math]::Min(100,$_.novel.Length))) }
