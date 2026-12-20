# Creates one ZIP per Editgoo extension in extensions\dist\ (ready for the Chrome Web Store upload form).
#   Double-click zip-all.cmd, or run:  powershell -ExecutionPolicy Bypass -File scripts\zip-all.ps1 [07 12 ...]
# Each ZIP has manifest.json at its root and uses forward slashes in entry names (Windows PowerShell's
# Compress-Archive writes backslashes, which the Chrome Web Store rejects, so it is not used here).
# Skipped inside the ZIPs: _metadata\ (written by Chrome when loading unpacked), tests\, node_modules\, .git*, *.map,
# Thumbs.db, desktop.ini, .DS_Store. The dist\ folder itself is never zipped.
param([Parameter(ValueFromRemainingArguments = $true)][string[]]$Only)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$root = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $root 'dist'
New-Item -ItemType Directory -Force -Path $dist | Out-Null

$folders = Get-ChildItem -LiteralPath $root -Directory | Where-Object { $_.Name -match '^\d\d-' -or $_.Name -eq 'all-in-one' } | Sort-Object Name
if ($Only -and $Only.Count -gt 0) {
  $folders = $folders | Where-Object { $name = $_.Name; ($Only | Where-Object { $name -eq $_ -or $name.StartsWith(($_.PadLeft(2, '0')) + '-') }).Count -gt 0 }
}

$skip = '(^|/)(_metadata|tests|node_modules|\.git[^/]*|\.env[^/]*)(/|$)|\.(map|pem|key|pfx|p12)$|(^|/)(Thumbs\.db|desktop\.ini|\.DS_Store)$'
$made = 0; $failed = 0
foreach ($folder in $folders) {
  $manifestPath = Join-Path $folder.FullName 'manifest.json'
  if (-not (Test-Path -LiteralPath $manifestPath)) { Write-Host ("SKIP   {0} (no manifest.json)" -f $folder.Name) -ForegroundColor Yellow; $failed++; continue }
  try { $manifest = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json } catch { Write-Host ("FAIL   {0} (manifest.json is not valid JSON)" -f $folder.Name) -ForegroundColor Red; $failed++; continue }
  $version = if ($manifest.version) { $manifest.version } else { '0.0.0' }
  $zipPath = Join-Path $dist ("{0}-v{1}.zip" -f $folder.Name, $version)
  if (Test-Path -LiteralPath $zipPath) { Remove-Item -LiteralPath $zipPath -Force }

  $base = $folder.FullName.TrimEnd('\') + '\'
  $files = Get-ChildItem -LiteralPath $folder.FullName -Recurse -File | ForEach-Object {
    $rel = $_.FullName.Substring($base.Length).Replace('\', '/')
    if ($rel -notmatch $skip) { [pscustomobject]@{ Full = $_.FullName; Rel = $rel } }
  }
  $zip = [System.IO.Compression.ZipFile]::Open($zipPath, [System.IO.Compression.ZipArchiveMode]::Create)
  try {
    foreach ($f in $files) {
      [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $f.Full, $f.Rel, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
    }
  } finally { $zip.Dispose() }

  # Check the result: manifest at the root, no backslashes.
  $check = [System.IO.Compression.ZipFile]::OpenRead($zipPath)
  try {
    $names = $check.Entries | ForEach-Object { $_.FullName }
    if (-not ($names -contains 'manifest.json')) { throw 'manifest.json is not at the root of the ZIP' }
    if ($names | Where-Object { $_ -match '\\' }) { throw 'ZIP entry names contain backslashes' }
  } finally { $check.Dispose() }
  $size = (Get-Item -LiteralPath $zipPath).Length
  Write-Host ("OK     {0,-32} {1,4} files  {2,9:N0} KB  -> dist\{3}" -f $folder.Name, @($files).Count, [math]::Ceiling($size / 1KB), (Split-Path -Leaf $zipPath))
  $made++
}
Write-Host ""
Write-Host ("{0} ZIP file(s) written to {1}" -f $made, $dist)
if ($failed -gt 0) { Write-Host ("{0} folder(s) skipped or failed" -f $failed) -ForegroundColor Yellow; exit 1 }
