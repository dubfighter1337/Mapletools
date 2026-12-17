<#
.SYNOPSIS
  Gives HEXA classes their GMS skill names from the "HEXA Matrix Progress Tracker" sheet. Its "Full Class" tab
  has one row per class and one column per node (the class box on its first page looks names up there).
  Only names change: node ids, icons, costs and priority orders stay, so saved levels and orders are untouched.

  Which source wins for a class's names: its own tracker sheet (Hoyoung, Ren, Erel, Sia: -Skip) > this sheet >
  MapleScouter/Metumtam (KMS translations, "Skill III" placeholders). The sheet has no upgrade order, so
  priority orders still come from MapleScouter, or a tracker sheet's order (tools/import-order.ps1).
  tools\import-metumtam.ps1 runs this script after every import, so a Metumtam refresh keeps the GMS names.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File tools\import-names.ps1
.EXAMPLE
  # See what would change without writing anything; just two classes
  powershell -ExecutionPolicy Bypass -File tools\import-names.ps1 -DryRun -Only kain,lara
#>
param(
  # The sheet: a Google Sheets link (shared as "Anyone with the link") or a downloaded .xlsx.
  [string]$Source = 'https://docs.google.com/spreadsheets/d/1tAqL-CsoV73_lJHcJ6SJyDT9BRJaoW6k_Nb2e_P9jhk/edit',
  [string]$Sheet = 'Full Class',
  # Class ids to do (default: every class in the sheet minus -Skip).
  [string[]]$Only,
  # Classes whose names come from their own tracker sheet. (A class with only an order from a tracker
  # sheet, tools/import-order.ps1, gets its names from here like the rest.)
  [string[]]$Skip = @('hoyoung', 'ren', 'erel', 'sia'),
  # Sheet class name -> class id, for names that don't match the class's name in MapleTools.
  [hashtable]$ClassMap = @{ 'Arch Mage IL' = 'arch_mage_ice_lightning'; 'Arch Mage FP' = 'arch_mage_fire_poison' },
  # Spelling fixes for the sheet's names (whole words or phrases, case-sensitive). The sheet is a GMS sheet, so
  # its names are the GMS names: only fix spelling here, not wording.
  [hashtable]$Fix = @{
    'Imortal' = 'Immortal'; 'Barraage' = 'Barrage'; 'Sprit' = 'Spirit'; 'Cystalline' = 'Crystalline'
    'Expance' = 'Expanse'; 'Spining' = 'Spinning'; 'Power Stump' = 'Power Stomp'; 'Might Mjolnir' = 'Mighty Mjolnir'
    'Death Blessing' = "Death's Blessing"
  },
  # '<class id>.<node id>' -> name, where the sheet puts a skill on the wrong node. Kaiser: the sheet swaps
  # Inferno Breath and Stone Dragon between Mastery 3 and 4; the game data (the Korean names) has Inferno Breath
  # alone and Wing Beat with Stone Dragon (Petrified). Official GMS names in lib/gms-names.ps1 (every 3rd skill
  # and 3rd common node, from Nexon's patch notes) win over both the sheet and this list.
  [hashtable]$Override = @{ 'kaiser.masteryCore3' = 'Inferno Breath'; 'kaiser.masteryCore4' = 'Wing Beat / Stone Dragon' },
  # Print the changes, write nothing.
  [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'lib/xlsx.ps1')
. (Join-Path $PSScriptRoot 'lib/classfile.ps1')

$Root = Split-Path $PSScriptRoot
$Work = Join-Path ([IO.Path]::GetTempPath()) "maple-names-$PID"
New-Item -ItemType Directory -Force $Work | Out-Null

if (-not ('MapleNames.Lev' -as [type])) {
  Add-Type -TypeDefinition @'
namespace MapleNames {
  public static class Lev {
    // Letters to change, add or remove to turn one string into the other.
    public static int Distance(string a, string b) {
      var prev = new int[b.Length + 1]; var row = new int[b.Length + 1];
      for (int j = 0; j <= b.Length; j++) prev[j] = j;
      for (int i = 1; i <= a.Length; i++) {
        row[0] = i;
        for (int j = 1; j <= b.Length; j++) {
          int same = a[i - 1] == b[j - 1] ? 0 : 1;
          row[j] = System.Math.Min(System.Math.Min(prev[j] + 1, row[j - 1] + 1), prev[j - 1] + same);
        }
        var t = prev; prev = row; row = t;
      }
      return prev[b.Length];
    }
  }
}
'@
}

# ---------------------------------------------------------------- names

# "HEXA Beam Blade / [Furious Edge]" -> "Beam Blade / Furious Edge". A "/" inside brackets ("[M/E] Sneaky
# Sniping") isn't a split; brackets that are part of a name ("[Divine Will] Final Rest") stay.
function Clean([string]$s) {
  $quotes = [string][char]0x201C + [char]0x201D + '"'
  $s = ($s -replace '\s+', ' ').Trim().Trim($quotes.ToCharArray()).Trim()
  $parts = foreach ($p in ($s -split '/(?![^\[]*\])')) {
    $p = $p.Trim() -replace '^HEXA\s+', ''
    if ($p -match '^\[([^\[\]]*)\]$') { $p = $Matches[1] }
    while (($p.ToCharArray() | Where-Object { $_ -eq ']' }).Count -gt ($p.ToCharArray() | Where-Object { $_ -eq '[' }).Count) {
      $p = $p.Remove($p.LastIndexOf(']'), 1)   # "[P] Shaft Break]"
    }
    $p = $p.Trim()
    foreach ($k in $Fix.Keys) { $p = $p -creplace "(?<![A-Za-z])$([regex]::Escape($k))(?![A-Za-z])", $Fix[$k] }
    if ($p) { $p }
  }
  return (@($parts) -join ' / ')
}
# Not a name yet: "Skill 4", "Common 3", "TBD", empty.
function IsPlaceholder([string]$s) { return (-not $s.Trim()) -or ($s.Trim() -match '^(Skill|Common)\s*\d+$|^TBD$') }

function Norm([string]$s) { ($s.ToLower() -replace '^hexa\s+', '' -replace '[^a-z]', '') }
# How alike two names are, 0..1: the best pair of "/" parts.
function Likeness([string]$a, [string]$b) {
  $best = 0.0
  foreach ($x in ($a -split '/' | ForEach-Object { Norm $_ } | Where-Object { $_ })) {
    foreach ($y in ($b -split '/' | ForEach-Object { Norm $_ } | Where-Object { $_ })) {
      $sim = if ([Math]::Min($x.Length, $y.Length) -ge 5 -and ($x.Contains($y) -or $y.Contains($x))) { 1.0 } else { 1.0 - [MapleNames.Lev]::Distance($x, $y) / [Math]::Max($x.Length, $y.Length) }
      if ($sim -gt $best) { $best = $sim }
    }
  }
  return $best
}
# Every order of 0..n-1 (n is 4 here: 24 orders).
# One of a's "/" parts is exactly one of b's ("Inferno Breath" and "Wing Beat / Inferno Breath").
function SamePart([string]$a, [string]$b) {
  $bs = @($b -split '/' | ForEach-Object { Norm $_ } | Where-Object { $_ })
  return [bool](@($a -split '/' | ForEach-Object { Norm $_ } | Where-Object { $_ -and $bs -contains $_ }).Count)
}
function Permutations([int]$n) {
  $out = New-Object System.Collections.Generic.List[object]
  $add = {
    param([int[]]$prefix, [int[]]$left)
    if ($left.Count -eq 0) { $out.Add($prefix); return }
    foreach ($x in $left) { & $add ([int[]]($prefix + $x)) ([int[]]@($left | Where-Object { $_ -ne $x })) }
  }
  & $add ([int[]]@()) ([int[]]@(0..($n - 1)))
  return , $out
}

# ---------------------------------------------------------------- the sheet

$file = Resolve-SheetSource $Source $Work
$book = Open-Xlsx $file $Work
$cells = Get-Cells $book $Sheet
$val = { param($col, $row) $c = $cells["$(Get-ColName $col)$row"]; if ($c -and $null -ne $c.v) { "$($c.v)" } else { '' } }

# Header row: the row with "Class" in it; columns found by their header text.
$head = $null
foreach ($k in $cells.Keys) { if ("$($cells[$k].v)".Trim() -eq 'Class') { $head = Split-CellRef $k; break } }
if (-not $head) { throw "No ""Class"" header in the '$Sheet' tab." }
$col = @{}
for ($c = $head.col; $c -le $head.col + 80; $c++) { $h = (& $val $c $head.row).Trim(); if ($h -and -not $col.ContainsKey($h)) { $col[$h] = $c } }
$need = 'Mastery', 'Mastery 2', 'Mastery 3', 'Mastery 4', 'Origin Skill', 'Ascent Skill', 'Skill 3', 'Enhance 1', 'Enhance 2', 'Enhance 3', 'Enhance 4', 'Common 1', 'Common 2', 'Common 3'
$gone = @($need | Where-Object { -not $col.ContainsKey($_) })
if ($gone.Count) { throw "Columns not found in '$Sheet': $($gone -join ', '). Headers: $($col.Keys -join ', ')" }

# MapleTools classes by name.
$ours = @{}
foreach ($f in Get-ChildItem (Join-Path $Root 'data/classes') -Filter *.js | Where-Object { $_.Name -ne 'index.js' }) {
  $t = [IO.File]::ReadAllText($f.FullName, [Text.Encoding]::UTF8)
  $ours[[regex]::Match($t, '(?m)^  id: "([^"]+)"').Groups[1].Value] = @{ name = [regex]::Match($t, '(?m)^  name: "([^"]+)"').Groups[1].Value; path = $f.FullName }
}
function ClassId([string]$sheetName) {
  if ($ClassMap.ContainsKey($sheetName)) { return $ClassMap[$sheetName] }
  foreach ($id in $ours.Keys) { if ((Norm $ours[$id].name) -eq (Norm $sheetName) -or (Norm $id) -eq (Norm $sheetName)) { return $id } }
  return $null
}

# ---------------------------------------------------------------- each class

$day = Get-Date -Format yyyy-MM-dd
$sheetUrl = if ($Source -match '/spreadsheets/d/([\w-]+)') { "https://docs.google.com/spreadsheets/d/$($Matches[1])/edit" } else { [IO.Path]::GetFileName($Source) }
$done = 0; $renamed = 0; $seen = @{}
$nodeRx = '(?m)^    \{ id: "(?<id>[^"]+)", name: "(?<name>(?:[^"\\]|\\.)*)"(?:, short: "(?<short>(?:[^"\\]|\\.)*)")?(?<rest>.*)$'

for ($r = $head.row + 1; $r -le $head.row + 200; $r++) {
  $sheetName = (& $val $head.col $r).Trim()
  if (-not $sheetName) { break }
  $id = ClassId $sheetName
  if (-not $id) { Write-Warning "No class in MapleTools for the sheet's '$sheetName' (add -ClassMap @{ '$sheetName' = '<id>' })."; continue }
  $seen[$id] = $true
  if ($Skip -contains $id -or ($Only -and $Only -notcontains $id)) { continue }

  $path = $ours[$id].path
  $text = [IO.File]::ReadAllText($path, [Text.Encoding]::UTF8)
  $nodes = @([regex]::Matches($text, $nodeRx) | ForEach-Object {
    $rest = $_.Groups['rest'].Value
    @{ id = $_.Groups['id'].Value; name = $_.Groups['name'].Value; short = $_.Groups['short'].Value
       role = [regex]::Match($rest, 'role: "([^"]+)"').Groups[1].Value; group = [regex]::Match($rest, 'group: "([^"]+)"').Groups[1].Value }
  })
  $new = @{}   # node id -> sheet name (cleaned)

  # One node per role: Origin, Ascent, Skill III, Common III.
  foreach ($pair in @(@('Origin', 'Origin Skill'), @('Ascent', 'Ascent Skill'), @('Skill III', 'Skill 3'), @('Common III', 'Common 3'))) {
    $n = @($nodes | Where-Object { $_.role -eq $pair[0] })
    $s = & $val $col[$pair[1]] $r
    if ($n.Count -eq 1 -and -not (IsPlaceholder $s)) { $new[$n[0].id] = Clean $s }
  }
  # A 3rd skill the sheet names but our source doesn't have (MapleScouter's KMS data has no Skill III node for
  # Mercedes): add the node after the Ascent node, so it can be levelled. It isn't in any priority order.
  $added = @()
  $s3 = & $val $col['Skill 3'] $r
  if (-not @($nodes | Where-Object { $_.role -eq 'Skill III' }).Count -and -not (IsPlaceholder $s3) -and $text -notmatch '(?m)^    \{ id: "skillCore3",') {
    $asc = [regex]::Match($text, '(?m)^    \{ id: "[^"]+",[^\n]*role: "Ascent"[^\n]*\n')
    if ($asc.Success) {
      $icon = if (Test-Path (Join-Path $Root "data/icons/$id/skillCore3.png")) { ", icon: ""data/icons/$id/skillCore3.png""" } else { '' }
      $text = $text.Insert($asc.Index + $asc.Length, "    { id: ""skillCore3"", name: $(Js (Clean $s3)), group: ""skill"", role: ""Skill III"", max: 30$icon, cost: ""skill3"" },`n")
      $added += ("    {0,-13} {1,-40} -> {2}" -f 'skillCore3', '(new Skill III node)', (Clean $s3))
    }
  }
  # Masteries, boosts and the two common nodes (Sol Janus, Sol Hecate), paired by position: the sheet's
  # columns follow the game's node order, and our English names (KMS translations) can be stale, so they're
  # no reason to reorder on their own. Exceptions: a reordering where every moved name matches exactly (Mo
  # Xuan's boosts); a column that clearly names one of our other nodes, where the sheet groups skills
  # differently (Kaiser's masteries): those nodes keep their names unless -Override names them; and fewer
  # nodes than columns (Lynn has 3 masteries, the sheet 4): only clear matches are renamed.
  $Strong = 0.9
  foreach ($g in @(@('mastery', @('Mastery', 'Mastery 2', 'Mastery 3', 'Mastery 4')), @('boost', @('Enhance 1', 'Enhance 2', 'Enhance 3', 'Enhance 4')), @('common', @('Common 1', 'Common 2')))) {
    $ns = @($nodes | Where-Object { $_.group -eq $g[0] -and ($g[0] -ne 'common' -or $_.role -eq 'Common') } | Sort-Object { $_.id })
    $ss = @($g[1] | ForEach-Object { & $val $col[$_] $r })
    $score = @{}
    for ($i = 0; $i -lt $ns.Count; $i++) { for ($j = 0; $j -lt $ss.Count; $j++) { $score["$i,$j"] = Likeness $ns[$i].name $ss[$j] } }
    if ($ns.Count -ne $ss.Count) {
      for ($i = 0; $i -lt [Math]::Min($ns.Count, $ss.Count); $i++) {
        if ($score["$i,$i"] -ge $Strong -and -not (IsPlaceholder $ss[$i])) { $new[$ns[$i].id] = Clean $ss[$i] }
        else { Write-Warning "$id has $($ns.Count) $($g[0]) nodes, the sheet $($ss.Count); kept the name of $($ns[$i].id) ""$($ns[$i].name)""." }
      }
      continue
    }
    $bestP = @(0..($ns.Count - 1)); $bestS = -1.0
    foreach ($p in (Permutations $ns.Count)) {
      $sum = 0.0; for ($i = 0; $i -lt $ns.Count; $i++) { $sum += $score["$i,$($p[$i])"] }
      if ($sum -gt $bestS + 1e-9) { $bestS = $sum; $bestP = $p }
    }
    $moved = @(0..($ns.Count - 1) | Where-Object { $bestP[$_] -ne $_ })
    $keep = @{}
    if ($moved.Count -and @($moved | Where-Object { $score["$_,$($bestP[$_])"] -lt $Strong }).Count -eq 0) {
      foreach ($i in $moved) { Write-Host "  $id`: $($ns[$i].id) ""$($ns[$i].name)"" is the sheet's $($g[1][$bestP[$i]])" }
    } else {
      $bestP = @(0..($ns.Count - 1))
      for ($j = 0; $j -lt $ss.Count; $j++) {
        $others = @(0..($ns.Count - 1) | Where-Object { $_ -ne $j -and (SamePart $ns[$_].name $ss[$j]) })
        # (Not a conflict when every node involved also clearly matches its own column: a shared "Final Attack".)
        $weak = @(@($j) + $others | Where-Object { $score["$_,$_"] -lt $Strong })
        if ($others.Count -and $weak.Count) {
          foreach ($i in @($j) + $others) { $keep[$i] = $true }
          Write-Warning "$id`: the sheet's $($g[1][$j]) (""$(Clean $ss[$j])"") also names $(($others | ForEach-Object { $ns[$_].id }) -join ', '); kept the names of $((@($j) + $others | ForEach-Object { $ns[$_].id }) -join ', ')."
        }
      }
    }
    for ($i = 0; $i -lt $ns.Count; $i++) {
      $s = $ss[$bestP[$i]]
      if ($keep[$i] -or (IsPlaceholder $s)) { continue }
      $new[$ns[$i].id] = Clean $s
    }
  }
  foreach ($k in $Override.Keys) { if ($k -like "$id.*") { $new[$k.Substring($id.Length + 1)] = $Override[$k] } }
  # Official GMS names (lib/gms-names.ps1) win, with their own short label when they give one.
  $gmsShort = @{}
  foreach ($k in $GmsNames.Keys) {
    if ($k -notlike "$id.*") { continue }
    $nid = $k.Substring($id.Length + 1); $g = Get-GmsName $id $nid
    $new[$nid] = $g[0]; if ($GmsNames[$k] -match '\|') { $gmsShort[$nid] = $g[1] }
  }

  # Write: name = the sheet's name; short (the label under the node) = its first part when it lists several,
  # or the old label when that part is one word it starts with ("Basic" of "Basic / Scarlet / Gust / Abyssal
  # Charge Dive" -> "Basic Charge Drive") or that part is the old label plus ":" ("Sol Janus: Dawn" -> "Sol Janus").
  $changes = @()
  $text = [regex]::Replace($text, $nodeRx, {
    param($m)
    $nid = $m.Groups['id'].Value
    if (-not $new.ContainsKey($nid)) { return $m.Value }
    $name = $new[$nid]
    $old = $m.Groups['name'].Value
    $short = ''
    if ($name -match ' / ') {
      $short = ($name -split ' / ')[0]
      $was = if ($m.Groups['short'].Value) { $m.Groups['short'].Value } else { ($old -replace '^HEXA\s+', '' -split ' / ')[0] }
      if (($short -notmatch ' ' -and $was.StartsWith("$short ")) -or $short.StartsWith("$($was):")) { $short = $was }
    }
    if ($gmsShort.ContainsKey($nid)) { $short = $gmsShort[$nid] }
    if ($old -ne $name -or $m.Groups['short'].Value -ne $short) { $script:changes += ("    {0,-13} {1,-40} -> {2}" -f $nid, $old, $name) }
    $line = "    { id: $(Js $nid), name: $(Js $name)"
    if ($short) { $line += ", short: $(Js $short)" }
    return $line + $m.Groups['rest'].Value
  })
  $changes = @($added) + @($changes)
  if (-not $changes.Count) { continue }
  Write-Host "$id ($($changes.Count)):"
  $changes | ForEach-Object { Write-Host $_ }
  $renamed += $changes.Count; $done++

  $stamp = "// Skill names: GMS names from the HEXA Matrix Progress Tracker sheet (tools/import-names.ps1 on $day)."
  if ($text -match '(?m)^// Skill names: .*$') { $text = $text -replace '(?m)^// Skill names: .*$', $stamp }
  else { $text = [regex]::Replace($text, '^(// .+ - generated by [^\n]*\n)', "`$1$stamp`n") }
  if ($text -match '(?m)^  namesFrom: ') { $text = [regex]::Replace($text, '(?m)^  namesFrom: .*,$', "  namesFrom: $(Js $sheetUrl),") }
  else { $text = $text -replace '(?m)^(  importedOn: .*,)$', "`$1`n  namesFrom: $(Js $sheetUrl)," }
  $tail = ' Skill names are GMS names from a HEXA tracker sheet.'
  if ($text -notmatch [regex]::Escape($tail.Trim())) { $text = [regex]::Replace($text, '(?m)^(  dataNote: "(?:[^"\\]|\\.)*)",$', "`$1$tail"",") }
  if (-not $DryRun) { [IO.File]::WriteAllText($path, $text, $Utf8NoBom) }
}

$missing = @($ours.Keys | Where-Object { -not $seen[$_] -and $Skip -notcontains $_ } | Sort-Object)
if ($missing.Count) { Write-Host "Not in the sheet (names unchanged): $($missing -join ', ')" }
Remove-Item -Recurse -Force $Work -ErrorAction SilentlyContinue
Write-Host "$(if ($DryRun) { 'Would rename' } else { 'Renamed' }) $renamed nodes in $done classes."
