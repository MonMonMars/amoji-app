$ErrorActionPreference = 'Continue'
$root = 'D:/AI app development/amoji-app'
function NormHash([string]$path) {
  if (-not (Test-Path $path -PathType Leaf)) { return $null }
  $txt = [System.IO.File]::ReadAllText($path)
  $txt = $txt -replace "`r`n", "`n"
  $sha = [System.Security.Cryptography.SHA256]::Create()
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($txt)
  return ([BitConverter]::ToString($sha.ComputeHash($bytes)) -replace '-','')
}
# build main normalized hashes for a file on demand via git show
function MainNorm([string]$f) {
  $tmp = [System.IO.Path]::GetTempFileName()
  $p = Start-Process -FilePath "git" -ArgumentList @('-C', $root, 'show', "origin/main:$f") -RedirectStandardOutput $tmp -NoNewWindow -Wait -PassThru
  if ($p.ExitCode -ne 0) { Remove-Item $tmp -Force; return $null }
  $h = NormHash $tmp
  Remove-Item $tmp -Force
  return $h
}
$targets = @(
 'D:/amoji-wt-search','D:/amoji-wt-j132-idle5','D:/AI app development/amoji-app-mic',
 'D:/amoji-wt-poke-cadence','D:/amoji-wt-poke-round2','D:/amoji-wt-j128','D:/amoji-wt-j123',
 'D:/amoji-wt-j121','D:/amoji-wt-ship','D:/amoji-wt-j125b','D:/amoji-wt-j130','D:/amoji-wt-j129',
 'D:/amoji-wt-j127','D:/amoji-wt-j137-rec','D:/amoji-wt-waitphase','D:/amoji-wt-j111'
)
$out = @()
foreach ($w in $targets) {
  if (-not (Test-Path $w)) { continue }
  $files = @(git -C $w diff --name-only --ignore-cr-at-eol HEAD 2>$null)
  $novel = @(); $shipped = @()
  foreach ($f in $files) {
    $full = Join-Path $w $f
    if (-not (Test-Path $full -PathType Leaf)) { continue }
    $mine = NormHash $full
    $theirs = MainNorm $f
    if ($null -eq $theirs) { $novel += "$f (new file)" ; continue }
    if ($mine -eq $theirs) { $shipped += $f } else { $novel += $f }
  }
  $out += [pscustomobject]@{
    leaf = (Split-Path $w -Leaf); realChanged = $files.Count
    matchesMain = $shipped.Count; novel = $novel.Count
    novelList = ($novel -join ', ')
  }
}
$out | ConvertTo-Json -Depth 3 | Set-Content -Path "$root/.tmp-wt-norm.json" -Encoding UTF8
$out | ForEach-Object { "{0,-22} realChanged={1,3} identicalToMain={2,3} NOVEL={3,3}  {4}" -f $_.leaf, $_.realChanged, $_.matchesMain, $_.novel, ($_.novelList.Substring(0,[Math]::Min(110,$_.novelList.Length))) }
