$ErrorActionPreference = 'Continue'
$root = 'D:/AI app development/amoji-app'
$mainBlobs = [System.Collections.Generic.HashSet[string]]::new()
foreach ($l in [System.IO.File]::ReadLines("$root/.tmp-main-blobs.txt")) { if ($l) { [void]$mainBlobs.Add($l.Trim()) } }
$targets = @(
 @('amoji-app-buildfix-wt','D:/AI app development/amoji-app-buildfix-wt','800dcfbf'),
 @('amoji-app-castdoc-wt','D:/AI app development/amoji-app-castdoc-wt','833ff4b4'),
 @('amoji-ship-mic','D:/AI app development/amoji-ship-mic','14e5a3c4'),
 @('amoji-wt-gate-fix','D:/AI app development/amoji-wt-gate-fix','dc6d170a'),
 @('amoji-wt-idle10','D:/AI app development/amoji-wt-idle10','5bb27322'),
 @('amoji-wt-j111','D:/AI app development/amoji-wt-j111','7bdd2621'),
 @('amoji-wt-j116','D:/AI app development/amoji-wt-j116','dd44eacb'),
 @('amoji-wt-j118-record','D:/AI app development/amoji-wt-j118-record','d8c3b1d2'),
 @('amoji-wt-j119','D:/amoji-wt-j119','f07bda7b'),
 @('amoji-wt-j119b','D:/amoji-wt-j119b','9006c1d0'),
 @('amoji-wt-j121-ship','D:/amoji-wt-j121-ship','6890a4fe'),
 @('amoji-wt-j125','D:/amoji-wt-j125','9a191a90'),
 @('amoji-wt-j127','D:/amoji-wt-j127','8820f2fe'),
 @('amoji-wt-j128','D:/amoji-wt-j128','d18081c7'),
 @('amoji-wt-j138-rb460','D:/amoji-wt-j138-rb460','c1cb7e30'),
 @('amoji-wt-j138ship','D:/amoji-wt-j138ship','deab7f18'),
 @('amoji-wt-miccheck2','D:/amoji-wt-miccheck2','14917084'),
 @('amoji-wt-poke-ship','D:/amoji-wt-poke-ship','b47f424d')
)
$out = @()
foreach ($t in $targets) {
  $name = $t[0]; $p = $t[1]; $sha = $t[2]
  $files = @(git -C $p show --name-only --format="" $sha 2>$null | Where-Object { $_ -ne '' })
  $shipped = 0; $novel = @()
  foreach ($f in $files) {
    $b = (git -C $p rev-parse "$sha`:$f" 2>$null)
    if (-not $b) { continue }
    if ($mainBlobs.Contains($b)) { $shipped++ } else { $novel += $f }
  }
  $out += [pscustomobject]@{ wt=$name; sha=$sha; files=$files.Count; contentOnMain=$shipped; novelFiles=$novel.Count; novel=($novel -join ', ') }
}
$out | ConvertTo-Json -Depth 3 | Set-Content -Path "$root/.tmp-wt-commit-verdict.json" -Encoding UTF8
$out | ForEach-Object { "{0,-24} {1} files={2,2} content-on-main={3,2} novel={4,2} {5}" -f $_.wt, $_.sha, $_.files, $_.contentOnMain, $_.novelFiles, ($_.novel.Substring(0,[Math]::Min(90,$_.novel.Length))) }
