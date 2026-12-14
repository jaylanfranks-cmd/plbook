# PL Book on this computer. Serves the app at http://localhost:8642 and keeps your Office files up to date.
# Usage: powershell -File tools\serve.ps1 [-Port 8642] [-Templates <folder with the 13 originals>] [-Out <folder for the live copies>]
param([int]$Port = 8642, [string]$Templates = '', [string]$Out = '')
$root = Split-Path -Parent $PSScriptRoot
if (-not $Templates) { $Templates = Join-Path ([Environment]::GetFolderPath('Desktop')) 'PL' }
if (-not $Out) { $Out = Join-Path $Templates 'Live' }
$work = Join-Path $Out '.plbook'
New-Item -ItemType Directory -Force -Path $work | Out-Null
(Get-Item $work -Force).Attributes = 'Hidden, Directory'
$jobFile = Join-Path $work 'job.json'; $statusFile = Join-Path $work 'status.json'; $pidFile = Join-Path $work 'writer.pid'
$writer = Join-Path $PSScriptRoot 'write-files.ps1'
$mtFile = Join-Path $work 'mt.json'
$inbox = Join-Path $work 'inbox'; $taken = Join-Path $work 'taken'
New-Item -ItemType Directory -Force -Path $inbox, $taken | Out-Null
Get-ChildItem $taken -File -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-7) } | Remove-Item -ErrorAction SilentlyContinue
# true when a live Excel file changed since the helper last wrote or read it
function Test-Edited {
  if (-not (Test-Path $mtFile)) { return $false }
  try { $mt = Get-Content $mtFile -Raw -Encoding UTF8 | ConvertFrom-Json } catch { return $false }
  foreach ($p in $mt.PSObject.Properties) {
    $fp = Join-Path $Out $p.Name
    if ((Test-Path $fp) -and [string](Get-Item $fp).LastWriteTimeUtc.Ticks -ne ([string]$p.Value).Split('|')[0]) { return $true }
  }
  return $false
}

$mime = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8';
  '.json'='application/json'; '.webmanifest'='application/manifest+json'; '.svg'='image/svg+xml'; '.png'='image/png'; '.ico'='image/x-icon' }
$utf8 = New-Object System.Text.UTF8Encoding $false

function Send-Bytes($ctx, [byte[]]$bytes, [string]$type, [int]$code = 200) {
  $res = $ctx.Response
  $res.StatusCode = $code
  $res.ContentType = $type
  $res.AddHeader('Cache-Control', 'no-cache')
  $res.SendChunked = $false
  $res.ContentLength64 = [long]$bytes.Length
  if ($ctx.Request.HttpMethod -ne 'HEAD') { $res.OutputStream.Write($bytes, 0, $bytes.Length) }
}
function Send-Json($ctx, $obj, [int]$code = 200) { Send-Bytes $ctx $utf8.GetBytes(($obj | ConvertTo-Json -Depth 6 -Compress)) 'application/json' $code }
function Test-Writer {
  if (-not (Test-Path $pidFile)) { return $false }
  $id = 0; [void][int]::TryParse((Get-Content $pidFile -Raw).Trim(), [ref]$id)
  return [bool](Get-Process -Id $id -ErrorAction SilentlyContinue)
}
function Start-Writer {
  if (Test-Writer) { return }
  $p = Start-Process powershell -WindowStyle Hidden -PassThru -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$writer`"",
    '-Job', "`"$jobFile`"", '-Templates', "`"$Templates`"", '-Out', "`"$Out`"", '-Status', "`"$statusFile`"")
  Set-Content -Path $pidFile -Value $p.Id
}

$l = New-Object System.Net.HttpListener
$l.Prefixes.Add("http://localhost:$Port/")
$l.Start()
Write-Host "PL Book running at http://localhost:$Port/  (Ctrl+C to stop)"
Write-Host "Office files: $Templates  ->  $Out"
try {
  while ($l.IsListening) {
    $ctx = $l.GetContext()
    $req = $ctx.Request
    try {
      $path = [Uri]::UnescapeDataString($req.Url.AbsolutePath.TrimStart('/'))
      if ($path.StartsWith('api/')) {
        # only this app may call the API: blocks other websites from writing files through your browser
        $origin = $req.Headers['Origin']
        if ($origin -and $origin -ne "http://localhost:$Port") { Send-Json $ctx @{ error = 'forbidden' } 403; continue }
        switch ($path) {
          'api/ping' { Send-Json $ctx @{ ok = $true; templates = $Templates; out = $Out; templatesFound = (Test-Path $Templates) } }
          'api/status' {
            if ((Test-Edited) -and -not (Test-Writer)) { Start-Writer }   # you saved a live file in Excel: read it back
            $st = if (Test-Path $statusFile) { Get-Content $statusFile -Raw -Encoding UTF8 | ConvertFrom-Json } else { @{} }
            Send-Json $ctx @{ status = $st; busy = (Test-Writer); inbox = @(Get-ChildItem $inbox -Filter *.json -ErrorAction SilentlyContinue).Count }
          }
          'api/inbox' {
            # hands your Excel edits to the app once (moved out so a second open tab can't apply them twice)
            if ($req.HttpMethod -ne 'POST' -or $req.Headers['X-PLBook'] -ne '1') { Send-Json $ctx @{ error = 'bad request' } 400; break }
            $items = @()
            foreach ($fi in @(Get-ChildItem $inbox -Filter *.json -ErrorAction SilentlyContinue | Sort-Object Name)) {
              try { $items += ,([IO.File]::ReadAllText($fi.FullName, $utf8)); Move-Item -Force $fi.FullName (Join-Path $taken $fi.Name) } catch {}
            }
            Send-Bytes $ctx $utf8.GetBytes('[' + ($items -join ',') + ']') 'application/json'
          }
          'api/export' {
            if ($req.HttpMethod -ne 'POST' -or $req.Headers['X-PLBook'] -ne '1') { Send-Json $ctx @{ error = 'bad request' } 400; break }
            New-Item -ItemType Directory -Force -Path $work, $inbox, $taken | Out-Null   # in case the Live folder was deleted
            $reader = New-Object IO.StreamReader($req.InputStream, $utf8)
            $body = $reader.ReadToEnd(); $reader.Close()
            $tmp = "$jobFile.tmp"
            [IO.File]::WriteAllText($tmp, $body, $utf8)
            Move-Item -Force $tmp $jobFile
            Start-Writer
            Send-Json $ctx @{ queued = $true } 202
          }
          'api/open' {
            if ($req.HttpMethod -ne 'POST' -or $req.Headers['X-PLBook'] -ne '1') { Send-Json $ctx @{ error = 'bad request' } 400; break }
            Start-Process explorer.exe "`"$Out`""
            Send-Json $ctx @{ ok = $true }
          }
          default { Send-Json $ctx @{ error = 'not found' } 404 }
        }
        continue
      }
      if ($path -eq '') { $path = 'index.html' }
      $file = [IO.Path]::GetFullPath((Join-Path $root $path))
      if ($file.StartsWith($root) -and (Test-Path $file -PathType Leaf)) {
        $ext = [IO.Path]::GetExtension($file).ToLower()
        Send-Bytes $ctx ([IO.File]::ReadAllBytes($file)) $(if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' })
      } else { $ctx.Response.StatusCode = 404 }
    } catch { Write-Host "error serving $($req.Url): $($_.Exception.Message)" }
    finally { try { $ctx.Response.OutputStream.Close() } catch {} }
  }
} finally { $l.Stop() }
