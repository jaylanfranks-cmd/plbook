# PL Book file helper. Started by serve.ps1; runs hidden and exits when there is nothing left to do.
#  App -> files: fills only the columns the app owns (matched by heading), so formulas, colors and drop-downs keep working.
#  Files -> app: when you save one of the live Excel files, it reads those same columns back and queues them for the app.
#  Documents: TASKORD as Word + PDF; CONOP and training plan as PDF + a PowerPoint slide of the page.
param([string]$Job, [string]$Templates, [string]$Out, [string]$Status)
$ErrorActionPreference = 'Stop'
$work = Split-Path -Parent $Job
$sigFile = Join-Path $work 'sigs.json'; $mtFile = Join-Path $work 'mt.json'; $doneFile = Join-Path $work 'done.txt'
$inbox = Join-Path $work 'inbox'; New-Item -ItemType Directory -Force -Path $inbox | Out-Null
$utf8 = New-Object System.Text.UTF8Encoding $false
$results = [ordered]@{}
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1

function Read-Map($p) { $h = @{}; if (Test-Path $p) { try { (Get-Content $p -Raw -Encoding UTF8 | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $h[$_.Name] = $_.Value } } catch {} }; return $h }
function Save-Map($p, $h) { [IO.File]::WriteAllText($p, ($h | ConvertTo-Json -Depth 2), $utf8) }
function Save-Status([bool]$busy) {
  if (Test-Path $Status) { try { $old = Get-Content $Status -Raw -Encoding UTF8 | ConvertFrom-Json; foreach ($f in @($old.files)) { if ($f -and -not $results.Contains($f.file)) { $results[$f.file] = $f } } } catch {} }
  $o = [ordered]@{ time = (Get-Date).ToString('s'); busy = $busy; out = $Out; files = @($results.Values) }
  [IO.File]::WriteAllText($Status, ($o | ConvertTo-Json -Depth 5), $utf8)
}
function Set-Result($name, $state, $msg = '') { $results[$name] = [ordered]@{ file = $name; state = $state; msg = $msg; time = (Get-Date).ToString('s') } }
function Test-Locked([string]$p) {
  if (-not (Test-Path $p)) { return $false }
  try { $fs = [IO.File]::Open($p, 'Open', 'ReadWrite', 'None'); $fs.Close(); return $false } catch { return $true }
}
function Get-Stamp([string]$p) { return [string](Get-Item $p).LastWriteTimeUtc.Ticks }
function Get-Sum([string]$p) { $s = [IO.File]::Open($p, 'Open', 'Read', 'ReadWrite'); try { return [BitConverter]::ToString((New-Object Security.Cryptography.SHA1Managed).ComputeHash($s)) } finally { $s.Close() } }
function New-Mark([string]$p) { return (Get-Stamp $p) + '|' + (Get-Sum $p) }
# true when the file differs from what the helper last wrote or read (time first; contents confirm)
function Test-Changed($mt, [string]$name, [string]$p) {
  if (-not $mt.ContainsKey($name)) { return $false }
  $rec = [string]$mt[$name]; $parts = $rec.Split('|')
  if ($parts[0] -eq (Get-Stamp $p)) { return $false }
  if ($parts.Count -gt 1 -and $parts[1] -eq (Get-Sum $p)) { $m = Read-Map $mtFile; $m[$name] = New-Mark $p; Save-Map $mtFile $m; $mt[$name] = $m[$name]; return $false }
  return $true
}
function ConvertTo-Cell($v) {
  if ($null -eq $v) { return $null }
  $v = $v.PSObject.BaseObject   # values from the JSON reader come wrapped; Excel needs the plain value
  if ($v -is [decimal] -or $v -is [long]) { return [double]$v }
  if ($v -is [string] -and $v.Length -gt 0) { return "'" + $v }   # keep text as text: Excel would turn a bumper like 1-21 into a date, or =... into a formula
  return $v
}
# set a cell value through .NET: PowerShell's own COM setter can fail in loops when the value type changes (text, then a number)
function Set-V($rng, $val) { $rng = $rng.PSObject.BaseObject; if ($null -ne $val) { $val = $val.PSObject.BaseObject }; [void][System.__ComObject].InvokeMember('Value2', [Reflection.BindingFlags]::SetProperty, $null, $rng, @(,$val)) }
function Norm([string]$s) { return (($s -replace '\s+', ' ').Trim()).ToLower() }
$IDHEAD = 'PL Book ID (leave alone)'

$xl = $null; $wd = $null; $pp = $null
function Get-Excel { if (-not $script:xl) { $script:xl = New-Object -ComObject Excel.Application; $script:xl.Visible = $false; $script:xl.DisplayAlerts = $false; $script:xl.ScreenUpdating = $false; $script:xl.EnableEvents = $false }; return $script:xl }
function Get-Word { if (-not $script:wd) { $script:wd = New-Object -ComObject Word.Application; $script:wd.Visible = $false; $script:wd.DisplayAlerts = 0 }; return $script:wd }
$ppWasOpen = [bool](Get-Process POWERPNT -ErrorAction SilentlyContinue)   # PowerPoint runs one copy only: if yours is open, share it
function Get-PowerPoint { if (-not $script:pp) { $script:pp = New-Object -ComObject PowerPoint.Application }; return $script:pp }

# column number for each heading on a header row
function Get-Heads($ws, [int]$row) {
  $hdr = $ws.Range($ws.Cells($row, 1), $ws.Cells($row, 400)).Value2
  $map = @{}; $last = 0
  for ($i = 1; $i -le 400; $i++) { $h = $hdr[1, $i]; if ($null -ne $h -and "$h" -ne '') { $last = $i; $k = Norm ([string]$h); if (-not $map.ContainsKey($k)) { $map[$k] = $i } } }
  return @{ map = $map; last = $last }
}
function Find-Col($heads, $names) {
  foreach ($n in @($names)) { $k = Norm $n; if ($heads.map.ContainsKey($k)) { return $heads.map[$k] } }
  foreach ($n in @($names)) { $k = Norm $n; foreach ($e in $heads.map.GetEnumerator()) { if ($e.Key.StartsWith($k)) { return $e.Value } } }   # heading has extra words, like a "?"
  return $null
}
# Some template tabs are locked (no password) to protect their formulas: unlock while writing, lock again the same way after
$script:locks = @()
function Open-Sheet($wb, [string]$name) {
  $ws = $wb.Worksheets.Item($name)
  if ($ws.ProtectContents -and -not ($script:locks | Where-Object { $_.name -eq $name })) {
    $p = $ws.Protection
    $script:locks += [pscustomobject]@{ name = $name; d = $ws.ProtectDrawingObjects; s = $ws.ProtectScenarios; a = @($p.AllowFormattingCells, $p.AllowFormattingColumns, $p.AllowFormattingRows,
      $p.AllowInsertingColumns, $p.AllowInsertingRows, $p.AllowInsertingHyperlinks, $p.AllowDeletingColumns, $p.AllowDeletingRows, $p.AllowSorting, $p.AllowFiltering, $p.AllowUsingPivotTables) }
    try { $ws.Unprotect() } catch { throw "The '$name' tab is locked with a password. Unlock it in Excel (Review > Unprotect Sheet) so the app can fill it." }
  }
  return $ws
}
function Close-Sheets($wb) {
  foreach ($l in $script:locks) { $a = $l.a; $wb.Worksheets.Item($l.name).Protect([Type]::Missing, $l.d, $true, $l.s, $false, $a[0], $a[1], $a[2], $a[3], $a[4], $a[5], $a[6], $a[7], $a[8], $a[9], $a[10]) }
  $script:locks = @()
}
function Get-IdCol($ws, $t, $heads, [bool]$create) {
  $ci = Find-Col $heads @($IDHEAD)
  if ($ci -or -not $create) { return $ci }
  $ci = [Math]::Max($heads.last, $ws.UsedRange.Column + $ws.UsedRange.Columns.Count - 1) + 2
  Set-V $ws.Cells([int]$t.header, $ci) $IDHEAD
  $ws.Columns($ci).Hidden = $true
  $heads.map[(Norm $IDHEAD)] = $ci
  return $ci
}
function Write-Column($ws, [int]$first, [int]$last, [int]$ci, $vals, [bool]$isDate) {
  $top = $ws.Cells($first, $ci)
  $ws.Range($top, $ws.Cells($last, $ci)).ClearContents() | Out-Null
  $vals = @($vals); $n = [Math]::Min($vals.Count, $last - $first + 1)
  if ($n -le 0) { return }
  $arr = New-Object 'object[,]' $n, 1
  for ($r = 0; $r -lt $n; $r++) { $arr[$r, 0] = ConvertTo-Cell $vals[$r] }
  $dest = $ws.Range($top, $ws.Cells($first + $n - 1, $ci))
  Set-V $dest $arr
  if ($isDate -and $dest.NumberFormat -eq 'General') { $dest.NumberFormat = 'd mmm yyyy' }
}
function Read-Column($ws, [int]$first, [int]$last, [int]$ci) {
  $v = $ws.Range($ws.Cells($first, $ci), $ws.Cells($last, $ci)).Value2
  $list = New-Object System.Collections.Generic.List[object]
  for ($r = 1; $r -le ($last - $first + 1); $r++) { $x = $v[$r, 1]; if ($x -is [int]) { $x = $null }; $list.Add($x) }   # int = Excel error value like #N/A
  return ,$list.ToArray()
}

function Write-Xlsx($f, [string]$path) {
  $app = Get-Excel
  $wb = $app.Workbooks.Open($path, 0, $false)
  $notes = New-Object System.Collections.Generic.List[string]
  try {
    $app.Calculation = -4135   # manual while writing
    foreach ($c in @($f.cells)) {
      if (-not $c) { continue }
      $cell = (Open-Sheet $wb $c.sheet).Range($c.addr)
      if ($cell.HasFormula) { $notes.Add("skipped $($c.sheet)!$($c.addr) (formula)"); continue }
      Set-V $cell (ConvertTo-Cell $c.v)
    }
    foreach ($t in @($f.tables)) {
      if (-not $t) { continue }
      $ws = Open-Sheet $wb $t.sheet
      $heads = Get-Heads $ws ([int]$t.header)
      if ($t.ids) { Write-Column $ws ([int]$t.first) ([int]$t.last) (Get-IdCol $ws $t $heads $true) @($t.ids) $false }
      foreach ($col in @($t.cols)) {
        if ($col.ro) { continue }
        $ci = Find-Col $heads $col.h
        if (-not $ci) { $notes.Add("no column '$(@($col.h)[0])' on $($t.sheet)"); continue }
        $top = $ws.Cells([int]$t.first, $ci)
        if ($top.HasFormula -and ([string]$top.Formula).Contains('!')) { $notes.Add("kept formula column '$(@($col.h)[0])' on $($t.sheet)"); continue }
        Write-Column $ws ([int]$t.first) ([int]$t.last) $ci $col.v ([bool]$col.date)
      }
    }
    foreach ($g in @($f.grids)) {
      if (-not $g -or $g.ro) { continue }
      $ws = Open-Sheet $wb $g.sheet
      $r0 = [int]$g.row; $c0 = [int]$g.col
      $ws.Range($ws.Cells($r0, $c0), $ws.Cells($r0 + [int]$g.clearRows - 1, $c0 + [int]$g.clearCols - 1)).ClearContents() | Out-Null
      $rows = @($g.v); if ($rows.Count -eq 0) { continue }
      $w = 0; foreach ($row in $rows) { if (@($row).Count -gt $w) { $w = @($row).Count } }
      if ($w -eq 0) { continue }
      $arr = New-Object 'object[,]' $rows.Count, $w
      for ($r = 0; $r -lt $rows.Count; $r++) { $row = @($rows[$r]); for ($k = 0; $k -lt $row.Count; $k++) { $arr[$r, $k] = ConvertTo-Cell $row[$k] } }
      Set-V $ws.Range($ws.Cells($r0, $c0), $ws.Cells($r0 + $rows.Count - 1, $c0 + $w - 1)) $arr
    }
    Close-Sheets $wb
    $app.Calculation = -4105   # automatic again
    $wb.Save()
  } finally { $script:locks = @(); $wb.Close($false); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($wb) }
  return ($notes -join '; ')
}

# Read the app's columns back out of a file you saved in Excel
function Read-Xlsx($f, [string]$path) {
  $tmp = Join-Path $work ('read-' + [IO.Path]::GetFileName($path))
  Copy-Item $path $tmp -Force          # works even while the file is open in Excel
  $app = Get-Excel
  $wb = $app.Workbooks.Open($tmp, 0, $true)
  $res = [ordered]@{ file = $f.out; tables = New-Object System.Collections.Generic.List[object]; grids = New-Object System.Collections.Generic.List[object]; written = $null }
  $wf = Join-Path $work "written-$($f.out).json"
  if (Test-Path $wf) { try { $res.written = Get-Content $wf -Raw -Encoding UTF8 | ConvertFrom-Json } catch {} }
  try {
    $ti = -1
    foreach ($t in @($f.tables)) {
      $ti++
      if (-not $t -or -not $t.back) { continue }
      $ws = $wb.Worksheets.Item($t.sheet)
      $heads = Get-Heads $ws ([int]$t.header)
      $o = [ordered]@{ i = $ti; ids = $null; cols = New-Object System.Collections.Generic.List[object] }
      if ($t.ids) { $ic = Get-IdCol $ws $t $heads $false; if ($ic) { $o.ids = Read-Column $ws ([int]$t.first) ([int]$t.last) $ic } }
      foreach ($col in @($t.cols)) {
        $ci = if ($col.back) { Find-Col $heads $col.h } else { $null }
        if ($ci) { $o.cols.Add((Read-Column $ws ([int]$t.first) ([int]$t.last) $ci)) } else { $o.cols.Add($null) }
      }
      $res.tables.Add($o)
    }
    $gi = -1
    foreach ($g in @($f.grids)) {
      $gi++
      if (-not $g -or -not $g.back) { continue }
      $ws = $wb.Worksheets.Item($g.sheet)
      $r0 = [int]$g.row; $c0 = [int]$g.col; $nr = [int]$g.clearRows; $nc = [int]$g.clearCols
      $v = $ws.Range($ws.Cells($r0, $c0), $ws.Cells($r0 + $nr - 1, $c0 + $nc - 1)).Value2
      $rows = New-Object System.Collections.Generic.List[object]
      for ($r = 1; $r -le $nr; $r++) { $row = New-Object 'object[]' $nc; for ($k = 1; $k -le $nc; $k++) { $x = $v[$r, $k]; if ($x -is [int]) { $x = $null }; $row[$k - 1] = $x }; $rows.Add($row) }
      $res.grids.Add([ordered]@{ i = $gi; v = $rows })
    }
  } finally { $wb.Close($false); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($wb); Remove-Item $tmp -ErrorAction SilentlyContinue }
  return $res
}

function Invoke-Edge([string[]]$argList, [string]$expect) {
  if (-not $edge) { throw 'Microsoft Edge not found (needed to make the PDF).' }
  Remove-Item $expect -ErrorAction SilentlyContinue
  $prof = Join-Path $work 'edge'
  $p = Start-Process $edge -PassThru -WindowStyle Hidden -ArgumentList (@('--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', "--user-data-dir=`"$prof`"") + $argList)
  for ($i = 0; $i -lt 120 -and -not (Test-Path $expect); $i++) { Start-Sleep -Milliseconds 250 }
  Start-Sleep -Milliseconds 400
  try { if (-not $p.HasExited) { $p.WaitForExit(5000) | Out-Null } } catch {}
  if (-not (Test-Path $expect)) { throw "Edge did not produce $([IO.Path]::GetFileName($expect))" }
}

function Write-Doc($f, [string]$dest, [string]$pdf) {
  $base = [IO.Path]::GetFileNameWithoutExtension($dest)
  $html = Join-Path $work "doc-$base.html"
  [IO.File]::WriteAllText($html, $f.html, (New-Object System.Text.UTF8Encoding $true))
  $url = 'file:///' + ($html -replace '\\', '/')
  if ($pdf) { $tmpPdf = Join-Path $work "doc-$base.pdf"; Invoke-Edge @('--no-pdf-header-footer', "--print-to-pdf=`"$tmpPdf`"", $url) $tmpPdf; Copy-Item $tmpPdf $pdf -Force }
  if ($f.word) {
    $wh = Join-Path $work "word-$base.html"
    [IO.File]::WriteAllText($wh, $f.word, (New-Object System.Text.UTF8Encoding $true))
    $doc = (Get-Word).Documents.Open($wh, $false, $true)
    try {
      $doc.ActiveWindow.View.Type = 3
      $ps = $doc.PageSetup; $ps.TopMargin = 54; $ps.BottomMargin = 54; $ps.LeftMargin = 54; $ps.RightMargin = 54
      $doc.SaveAs2($dest, 16)
    } finally { $doc.Close(0); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($doc) }
    Remove-Item $wh -ErrorAction SilentlyContinue
  }
  if ($f.slide) {
    $sh = Join-Path $work "slide-$base.html"
    [IO.File]::WriteAllText($sh, $f.slide, (New-Object System.Text.UTF8Encoding $true))
    $png = Join-Path $work "doc-$base.png"
    Invoke-Edge @('--window-size=1600,1000', "--screenshot=`"$png`"", ('file:///' + ($sh -replace '\\', '/'))) $png
    $app = Get-PowerPoint
    $pres = $app.Presentations.Add(0)
    try {
      $pres.PageSetup.SlideWidth = 960; $pres.PageSetup.SlideHeight = 600
      $s = $pres.Slides.Add(1, 12)
      [void]$s.Shapes.AddPicture($png, 0, -1, 0, 0, 960, 600)
      $pres.SaveAs($dest, 24)
    } finally { $pres.Close(); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($pres) }
    Remove-Item $sh -ErrorAction SilentlyContinue
  }
  Remove-Item $html -ErrorAction SilentlyContinue
}

# files you saved in Excel since the helper last wrote or read them
function Find-Edited($jd, $mt) {
  $list = @()
  foreach ($f in @($jd.files)) {
    if ($f.kind -ne 'xlsx') { continue }
    $p = Join-Path $Out $f.out
    if ((Test-Path $p) -and (Test-Changed $mt $f.out $p)) { $list += $f }
  }
  return ,$list
}
function Import-Edited($jd) {
  $read = @{}
  foreach ($f in (Find-Edited $jd (Read-Map $mtFile))) {
    $p = Join-Path $Out $f.out
    $stamp = New-Mark $p
    try {
      $res = Read-Xlsx $f $p
      $name = '{0}-{1}.json' -f (Get-Date).ToUniversalTime().Ticks, ([IO.Path]::GetFileNameWithoutExtension($f.out))
      [IO.File]::WriteAllText((Join-Path $inbox $name), ($res | ConvertTo-Json -Depth 8 -Compress), $utf8)
      Set-Result $f.out 'imported' 'Your Excel edits went to the app.'
    } catch { Set-Result $f.out 'error' ("Could not read your edits: " + $_.Exception.Message) }
    $mt = Read-Map $mtFile; $sigs = Read-Map $sigFile
    $mt[$f.out] = $stamp; $sigs.Remove($f.out); $read[$f.out] = $true
    Save-Map $mtFile $mt; Save-Map $sigFile $sigs; Save-Status $true
  }
  return $read
}

function Invoke-Job($jd, $skip) {
  $sigs = Read-Map $sigFile; $mt = Read-Map $mtFile
  $locked = 0
  foreach ($f in @($jd.files)) {
    $name = $f.out
    $dest = Join-Path $Out $name
    if ($skip.ContainsKey($name)) { continue }   # just read your edits: the app rewrites it after it takes them in
    try {
      if ($sigs[$name] -eq $f.sig -and (Test-Path $dest)) { if (-not $results.Contains($name)) { Set-Result $name 'current' }; continue }
      if ($f.kind -eq 'xlsx') {
        if (-not (Test-Path $dest)) {
          $src = Join-Path $Templates $f.template
          if (-not (Test-Path $src)) { Set-Result $name 'error' "Original not found: $($f.template)"; continue }
          Copy-Item $src $dest
          (Get-Item $dest).IsReadOnly = $false
        } elseif (Test-Changed $mt $name $dest) { continue }   # edited in Excel: read it first
        if (Test-Locked $dest) { Set-Result $name 'locked' 'Open in Excel. Save to send your edits to the app; the app updates it after you close it.'; $locked++; continue }
        Set-Result $name 'writing'; Save-Status $true
        $msg = Write-Xlsx $f $dest
        Start-Sleep -Milliseconds 300; $mt = Read-Map $mtFile; $mt[$name] = New-Mark $dest; Save-Map $mtFile $mt
        $w = [ordered]@{}; $i = 0
        foreach ($t in @($f.tables)) { if ($t -and $t.ids) { $w["$i"] = @($t.ids) }; $i++ }
        [IO.File]::WriteAllText((Join-Path $work "written-$name.json"), ($w | ConvertTo-Json -Depth 3 -Compress), $utf8)
        Set-Result $name 'updated' $msg
      } elseif ($f.kind -eq 'doc') {
        $pdf = if ($f.pdf) { Join-Path $Out $f.pdf } else { $null }
        if ((Test-Locked $dest) -or ($pdf -and (Test-Locked $pdf))) { Set-Result $name 'locked' 'Open in another program. It updates when you close it.'; $locked++; continue }
        Set-Result $name 'writing'; Save-Status $true
        Write-Doc $f $dest $pdf
        Set-Result $name 'updated' $(if ($pdf) { "and $($f.pdf)" } else { '' })
      }
      $sigs[$name] = $f.sig; Save-Map $sigFile $sigs
    } catch { Set-Result $name 'error' ("$($_.Exception.Message) (line $($_.InvocationInfo.ScriptLineNumber))") }
    Save-Status $true
  }
  return $locked
}

if (-not (Test-Path $Job)) { return }   # nothing to do (also lets tests load just the functions)
# one helper at a time
$mutex = New-Object Threading.Mutex($false, 'Local\PLBookFileHelper')
if (-not $mutex.WaitOne(0)) { exit }
try {
  $tries = 0
  while ($true) {
    if (-not (Test-Path $Job)) { break }
    $stamp = Get-Stamp $Job
    $jd = Get-Content $Job -Raw -Encoding UTF8 | ConvertFrom-Json
    $read = Import-Edited $jd
    $done = if (Test-Path $doneFile) { (Get-Content $doneFile -Raw).Trim() } else { '' }
    $locked = 0
    if ($done -ne $stamp) {
      $locked = Invoke-Job $jd $read
      if ($locked -eq 0 -or $tries -ge 40) { Set-Content -Path $doneFile -Value $stamp }
    }
    Save-Status $false
    if ((Get-Stamp $Job) -ne $stamp) { $tries = 0; continue }                               # newer data arrived while working
    if ((Find-Edited $jd (Read-Map $mtFile)).Count -gt 0) { continue }                      # you saved again while it was working
    if ($locked -gt 0 -and $tries -lt 40) { Start-Sleep -Seconds 15; $tries++; continue }    # a file is open: check every 15 s for 10 min
    break
  }
} finally {
  if ($xl) { try { $xl.Quit() } catch {}; [void][Runtime.InteropServices.Marshal]::ReleaseComObject($xl) }
  if ($wd) { try { $wd.Quit() } catch {}; [void][Runtime.InteropServices.Marshal]::ReleaseComObject($wd) }
  if ($pp) { try { if (-not $ppWasOpen -and $pp.Presentations.Count -eq 0) { $pp.Quit() } } catch {}; [void][Runtime.InteropServices.Marshal]::ReleaseComObject($pp) }   # never close your own PowerPoint
  [GC]::Collect(); [GC]::WaitForPendingFinalizers()
  Save-Status $false
  $mutex.ReleaseMutex()
}
