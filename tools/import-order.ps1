<#
.SYNOPSIS
  Takes the upgrade (efficiency) order from a HEXA tracker sheet that lists one level-up per row, under the
  headers "Skill Name" and "Level" ("Lv. 01"), and puts it in an existing data/classes/<Id>.js as that
  class's first priority order; its other orders (MapleScouter's) stay in the list after it. The class
  keeps its nodes, icons and ids, so everyone's saved levels stay.
  Back-to-back levels of one skill become one step; skills the sheet keeps on a separate list (Sol Janus in
  the Wind Archer sheet) stay out of the order and show as "not in this order" in the HEXA Planner.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File tools\import-order.ps1 -Id wind_archer -Source "https://docs.google.com/spreadsheets/d/1OTzSShmoZ26MREzUkKt6BRF5nEWuIOxHd6wwTZrIWWY/edit"

.EXAMPLE
  # A sheet name that doesn't look like any node name: point it at the node id yourself
  powershell -ExecutionPolicy Bypass -File tools\import-order.ps1 -Id wind_archer -Source <link> -Map @{ 'Elemental Tempest' = 'skillCore2' }
#>
param(
  [Parameter(Mandatory = $true)] [string]$Source,
  [Parameter(Mandatory = $true)] [string]$Id,
  # The sheet tab with the order.
  [string]$Sheet = 'VI Tracker',
  # The order's name in the HEXA Planner's priority list.
  [string]$OrderName = 'Efficiency order (tracker sheet)',
  # Sheet skill name -> node id, for names the matching can't place.
  [hashtable]$Map = @{},
  # Shown under the class in the HEXA Planner.
  [string]$Note = 'Upgrade order from a community HEXA tracker sheet (GMS).'
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'lib/xlsx.ps1')
. (Join-Path $PSScriptRoot 'lib/classfile.ps1')

$Root = Split-Path $PSScriptRoot
$Work = Join-Path ([IO.Path]::GetTempPath()) "maple-order-$PID"
New-Item -ItemType Directory -Force $Work | Out-Null
$Dot = [string][char]0x00B7   # keep this file ASCII

$path = Join-Path $Root "data/classes/$Id.js"
if (-not (Test-Path $path)) { throw "No data/classes/$Id.js. Import the class first (tools\import-class.ps1 or tools\import-metumtam.ps1)." }
$text = [IO.File]::ReadAllText($path, [Text.Encoding]::UTF8)

# The class's nodes: id, name and short name, read from the class file's nodes list.
$nodeList = [regex]::Match($text, '(?s)\n  nodes: \[(.*?)\n  \],').Groups[1].Value
$nodes = @([regex]::Matches($nodeList, '\{ id: "([^"]+)", name: "([^"]+)"(?:, short: "([^"]+)")?') | ForEach-Object {
  @{ id = $_.Groups[1].Value; name = $_.Groups[2].Value; short = $_.Groups[3].Value } })

function Norm([string]$s) { ($s.ToLower() -replace '^hexa\s+', '' -replace '[^a-z]', '') }
# Letters to change, add or remove to turn one name into the other (Levenshtein), one row at a time.
function Distance([string]$a, [string]$b) {
  $prev = @(0..$b.Length)
  for ($i = 1; $i -le $a.Length; $i++) {
    $row = @($i) + @(1..$b.Length | ForEach-Object { 0 })
    for ($j = 1; $j -le $b.Length; $j++) {
      $same = if ($a[$i - 1] -eq $b[$j - 1]) { 0 } else { 1 }
      $row[$j] = [Math]::Min([Math]::Min($prev[$j] + 1, $row[$j - 1] + 1), $prev[$j - 1] + $same)
    }
    $prev = $row
  }
  return $prev[$b.Length]
}

# A sheet name ("Storm Bringer/Fairy Spiral/Monsoon", "merciless Winds", "Elemental Tempest") -> node id:
# the same name or one of its "/" parts, ignoring case and a leading "HEXA", else the closest within 3 letters.
$cache = @{}
function NodeFor([string]$sheetName) {
  if ($Map.ContainsKey($sheetName)) { return $Map[$sheetName] }
  if ($cache.ContainsKey($sheetName)) { return $cache[$sheetName] }
  $parts = @($sheetName -split '/' | ForEach-Object { Norm $_ } | Where-Object { $_ })
  $best = $null; $bestD = 99
  foreach ($n in $nodes) {
    foreach ($cand in @((Norm $n.name), (Norm $n.short)) + @($n.name -split '/' | ForEach-Object { Norm $_ })) {
      if (-not $cand) { continue }
      foreach ($p in $parts) {
        $dist = if ($p -eq $cand) { 0 } else { Distance $p $cand }
        if ($dist -lt $bestD) { $bestD = $dist; $best = $n.id }
      }
    }
  }
  $hit = if ($bestD -le 3) { $best } else { $null }
  $cache[$sheetName] = $hit
  return $hit
}

# ---------------------------------------------------------------- the sheet's order

$file = Resolve-SheetSource $Source $Work
$book = Open-Xlsx $file $Work
$cells = Get-Cells $book $Sheet

# Every "Skill Name" header with "Level" right of it starts a list; the longest one is the order.
$lists = foreach ($k in $cells.Keys) {
  if ("$($cells[$k].v)".Trim() -ne 'Skill Name') { continue }
  $p = Split-CellRef $k
  $nameCol = Get-ColName $p.col; $levelCol = Get-ColName ($p.col + 1)
  if ("$($cells["$levelCol$($p.row)"].v)".Trim() -ne 'Level') { continue }
  $rows = @()
  for ($r = $p.row + 1; $r -le $p.row + 2000; $r++) {
    $name = "$($cells["$nameCol$r"].v)".Trim()
    if (-not $name) { break }
    $rows += , @($name, [int](ConvertTo-Int ("$($cells["$levelCol$r"].v)" -replace '[^0-9]', '')))   # "Lv. 01" -> 1
  }
  , @{ at = $k; rows = $rows }
}
$main = @($lists | Sort-Object { $_.rows.Count } -Descending)[0]
if (-not $main -or -not $main.rows.Count) { throw "No ""Skill Name"" / ""Level"" list in the sheet tab '$Sheet'." }
$others = @($lists | Where-Object { $_.at -ne $main.at } | ForEach-Object { $_.rows[0][0] } | Select-Object -Unique)
Write-Host "Order: $($main.rows.Count) level-ups from $Sheet!$($main.at)$(if ($others) { "; left out (its own list in the sheet): $($others -join ', ')" })"

$missing = @($main.rows | ForEach-Object { $_[0] } | Select-Object -Unique | Where-Object { -not (NodeFor $_) })
if ($missing.Count) {
  throw "No node in $Id for: $($missing -join ', '). Nodes: $(($nodes | ForEach-Object { "$($_.id) ($($_.name))" }) -join ', '). Add -Map @{ '<sheet name>' = '<node id>' }."
}
foreach ($name in ($main.rows | ForEach-Object { $_[0] } | Select-Object -Unique)) {
  $n = $nodes | Where-Object { $_.id -eq (NodeFor $name) }
  Write-Host ("  {0,-38} -> {1} ({2})" -f $name, $n.id, $n.name)
}

# Steps: back-to-back level-ups of one node become one step to its last level.
$steps = New-Object System.Collections.Generic.List[object]
$seen = @{}
foreach ($row in $main.rows) {
  $nid = NodeFor $row[0]; $lvl = $row[1]
  if ($lvl -le [int]$seen[$nid]) { Write-Warning "$($row[0]) Lv $lvl comes after Lv $($seen[$nid]); kept in place." }
  elseif ($lvl -ne [int]$seen[$nid] + 1) { Write-Warning "$($row[0]) jumps from Lv $([int]$seen[$nid]) to Lv $lvl." }
  $seen[$nid] = [Math]::Max([int]$seen[$nid], $lvl)
  if ($steps.Count -and $steps[$steps.Count - 1][0] -eq $nid) { $steps[$steps.Count - 1][1] = $lvl }
  else { $steps.Add(@($nid, $lvl)) }
}

# ---------------------------------------------------------------- write it into the class file

$L = New-Object System.Collections.Generic.List[string]
$L.Add('  orders: [')
$L.Add("    { id: ""sheet-efficiency"", name: $(Js $OrderName), steps: [")
for ($i = 0; $i -lt $steps.Count; $i += 8) {
  $L.Add('      ' + (($steps[$i..([Math]::Min($i + 7, $steps.Count - 1))] | ForEach-Object { "[$(Js $_[0]),$($_[1])]" }) -join ', ') + ',')
}
$L.Add('    ] },')
$m = [regex]::Match($text, '(?s)\n  orders: \[.*?\n  \],\n')
if (-not $m.Success) { throw "Couldn't find the orders list in $path." }
# The class's other orders (MapleScouter's) stay in the list, after the sheet's: they can cover nodes the
# sheet doesn't have yet (Wind Archer's 3rd skill).
foreach ($o in [regex]::Matches($m.Value, '(?s)\n(    \{ id: "(?<id>[^"]+)",.*?\n    \] \},)')) {
  if ($o.Groups['id'].Value -ne 'sheet-efficiency') { $L.Add($o.Groups[1].Value) }
}
$L.Add('  ],')
$text = $text.Substring(0, $m.Index) + "`n" + ($L -join "`n") + "`n" + $text.Substring($m.Index + $m.Length)

$day = Get-Date -Format yyyy-MM-dd
$sheetUrl = if ($Source -match '/spreadsheets/d/([\w-]+)') { "https://docs.google.com/spreadsheets/d/$($Matches[1])/edit" } else { [IO.Path]::GetFileName($Source) }
$set = @{ dataVersion = "Tracker sheet $Dot $day"; dataNote = $Note; importedFrom = $sheetUrl; importedOn = $day }
foreach ($k in $set.Keys) {
  if ($text -match "(?m)^  $k\: ") { $text = [regex]::Replace($text, "(?m)^  $k\: .*,$", "  $k`: $(Js $set[$k]),") }
  else { $text = $text -replace '(?m)^(  nodes: \[)', "  $k`: $(Js $set[$k]),`n`$1" }
}
$stamp = "// Priority order from a tracker sheet: tools/import-order.ps1 on $day (nodes as first imported)."
if ($text -match '(?m)^// Priority order from a tracker sheet: .*$') { $text = $text -replace '(?m)^// Priority order from a tracker sheet: .*$', $stamp }
else { $text = [regex]::Replace($text, '^(// .+ - generated by [^\n]*\n)', "`$1$stamp`n") }
[IO.File]::WriteAllText($path, $text, $Utf8NoBom)
Remove-Item -Recurse -Force $Work -ErrorAction SilentlyContinue

$notIn = @($nodes | Where-Object { -not $seen[$_.id] } | ForEach-Object { $_.name })
Write-Host "data/classes/$Id.js: $($steps.Count) steps$(if ($notIn) { "; not in the order: $($notIn -join ', ')" })"
