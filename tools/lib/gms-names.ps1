# Official GMS names that win over every other source (Metumtam's KMS translations, the HEXA tracker sheet,
# Soushi's and the Erda Link trackers). Dot-sourced by lib/classfile.ps1 (all importers that write a class
# file) and import-names.ps1. Key: '<class id>.<node id>'. Value: 'Name' or 'Name|Short label'; a name that
# lists several skills ("A / B") shows its first part under the node unless a short label is given.
#
# Sources (checked 2026-12-17):
# - 3rd skill (Skill III): Nexon's v.273 "Maplayer One Part 2" patch notes, 3rd HEXA Skill Node list
#   (https://www.nexon.com/maplestory/news/update/49130). Kain's row also lists the HEXA Strike Arrow and
#   HEXA Phantom Blade it links to; only its two new skills are named here.
# - 3rd common node (Common III): Nexon's v.271 patch notes, 3rd HEXA Common Node list
#   (https://www.nexon.com/maplestory/news/update/44597), without the "HEXA " prefix.
# - Lethe (not in the tracker sheet): the MapleStory wiki's Lethe/Skills page (HEXA Matrix section).

$GmsNames = @{
  # 3rd skill
  'hero.skillCore3'                    = 'Exquisite Wrath'
  'dark_knight.skillCore3'             = "Darkness's Grace / Darkness's Grace: Evil Eye of Devastation"
  'paladin.skillCore3'                 = 'Divine Convergence'
  'arch_mage_ice_lightning.skillCore3' = 'Subzero Flash'
  'arch_mage_fire_poison.skillCore3'   = 'Infernal Wave'
  'bishop.skillCore3'                  = 'Vow of Angels'
  'bowmaster.skillCore3'               = 'Eye of Aquila'
  'marksman.skillCore3'                = 'Lethal Barrage / Lethal Burst'
  'pathfinder.skillCore3'              = 'Quintessence Burst / Ancient Burst'
  'night_lord.skillCore3'              = 'Shadow Ritual'
  'shadower.skillCore3'                = 'Silent Void / Assassinate: Annihilation / Pulverize: Annihilation'
  'dual_blade.skillCore3'              = 'Whirlwind of Steel'
  'corsair.skillCore3'                 = 'Tern the Tide'
  'buccaneer.skillCore3'               = 'Advent of Scylla'
  'cannoneer.skillCore3'               = 'Bombastic Bombard'
  'mihile.skillCore3'                  = 'Radiant Valor'
  'dawn_warrior.skillCore3'            = 'Celestial Cleave'
  'blaze_wizard.skillCore3'            = 'Ignis Requiem'
  'wind_archer.skillCore3'             = 'Sylvan Breath'
  'night_walker.skillCore3'            = 'Umbral Throw'
  'thunder_breaker.skillCore3'         = 'Sea Emperor Smash'
  'aran.skillCore3'                    = 'Maha Unleashed / Beyond Blade Absolute / Final Beyond Blade Absolute'
  'luminous.skillCore3'                = 'Absolute Gravity'
  'evan.skillCore3'                    = 'Dragon Soar / Vertical Plummet / Return Soar'
  'mercedes.skillCore3'                = 'Stampede of Belit / Glory of Belit'
  'phantom.skillCore3'                 = 'Fleche Retour'
  'shade.skillCore3'                   = 'Loving Downpour'
  'blaster.skillCore3'                 = 'Overheat Punch'
  'battle_mage.skillCore3'             = 'Mortis Edge'
  'wild_hunter.skillCore3'             = 'Resonance: Wild Pierce'
  'mechanic.skillCore3'                = 'Barrage Base'
  'xenon.skillCore3'                   = 'Railgun Cannonade'
  'demon_slayer.skillCore3'            = 'Underworld Wrath'
  'demon_avenger.skillCore3'           = 'Total Carnage'
  'lethe.skillCore3'                   = 'Devouring Shadow'
  'kaiser.skillCore3'                  = 'Draconic Devastation'
  'angelic_buster.skillCore3'          = 'Hearts in Harmony'
  'kain.skillCore3'                    = '[Possess] Strike Impact / [Execute] Phantom Requiem'
  'cadena.skillCore3'                  = 'Chain Arts: Cyclone'
  'zero.skillCore3'                    = "Time's Dominion"
  'adele.skillCore3'                   = 'Aether Torrent'
  'illium.skillCore3'                  = 'Brilliant Wingbeat'
  'khali.skillCore3'                   = 'Hex: Dune Burst'
  'ark.skillCore3'                     = 'Primal Tide'
  'ren.7a'                             = 'Rising Azure Dragon: Creation Asunder|Creation Asunder'
  'lara.skillCore3'                    = 'Harmonious Rhythm'
  'hoyoung.7a'                         = 'Sage: Taotie the Peril Unleashed|Taotie'
  'kinesis.skillCore3'                 = 'Gravitation'
  'hayato.skillCore3'                  = 'Misty Echo'
  'kanna.skillCore3'                   = 'Order: Fly Heavenly Arrow'
  'lynn.skillCore3'                    = 'Tooth and Claw'
  'mo_xuan.skillCore3'                 = 'Supreme Divine Assault / Divine Art: Sky-Shattering Strike'
  'sia.stellar-remnants'               = 'Stellar Remnants'
  'erel.geis-of-lugh'                  = 'Geis of Lugh'

  # 3rd common node
  'hero.generalCore3'                    = 'Blitz Shield / Blitz Burst'
  'paladin.generalCore3'                 = 'Blitz Shield / Blitz Burst'
  'dark_knight.generalCore3'             = 'Blitz Shield / Blitz Burst'
  'arch_mage_fire_poison.generalCore3'   = 'Arcane Overdrive'
  'arch_mage_ice_lightning.generalCore3' = 'Arcane Overdrive'
  'bishop.generalCore3'                  = 'Arcane Overdrive'
  'bowmaster.generalCore3'               = 'Fury of the Wild'
  'marksman.generalCore3'                = 'Fury of the Wild'
  'pathfinder.generalCore3'              = 'Fury of the Wild'
  'night_lord.generalCore3'              = 'Shadow Walker'
  'shadower.generalCore3'                = 'Shadow Walker'
  'dual_blade.generalCore3'              = 'Shadow Walker'
  'buccaneer.generalCore3'               = "Pirate's Banner"
  'corsair.generalCore3'                 = "Pirate's Banner"
  'cannoneer.generalCore3'               = "Pirate's Banner"
  'wind_archer.generalCore3'             = 'Phalanx Charge'
  'dawn_warrior.generalCore3'            = 'Phalanx Charge'
  'night_walker.generalCore3'            = 'Phalanx Charge'
  'blaze_wizard.generalCore3'            = 'Phalanx Charge'
  'thunder_breaker.generalCore3'         = 'Phalanx Charge'
  'mihile.generalCore3'                  = 'Phalanx Charge'
  'mercedes.generalCore3'                = "Freud's Wisdom"
  'aran.generalCore3'                    = "Freud's Wisdom"
  'phantom.generalCore3'                 = "Freud's Wisdom"
  'luminous.generalCore3'                = "Freud's Wisdom"
  'evan.generalCore3'                    = "Freud's Wisdom"
  'shade.generalCore3'                   = "Freud's Wisdom"
  'wild_hunter.generalCore3'             = 'Resistance Infantry'
  'battle_mage.generalCore3'             = 'Resistance Infantry'
  'mechanic.generalCore3'                = 'Resistance Infantry'
  'blaster.generalCore3'                 = 'Resistance Infantry'
  'xenon.generalCore3'                   = 'Resistance Infantry'
  'demon_avenger.generalCore3'           = 'Defender of the Demon'
  'demon_slayer.generalCore3'            = 'Defender of the Demon'
  'kaiser.generalCore3'                  = 'Might of the Nova'
  'angelic_buster.generalCore3'          = 'Might of the Nova'
  'cadena.generalCore3'                  = 'Might of the Nova'
  'kain.generalCore3'                    = 'Might of the Nova'
  'zero.generalCore3'                    = 'Transcendent'
  'kinesis.generalCore3'                 = 'Afterimage of the Otherworld'
  'illium.generalCore3'                  = 'Conversion Overdrive'
  'ark.generalCore3'                     = 'Conversion Overdrive'
  'adele.generalCore3'                   = 'Conversion Overdrive'
  'khali.generalCore3'                   = 'Conversion Overdrive'
  'lynn.generalCore3'                    = 'Ring of Samsara'
  'mo_xuan.generalCore3'                 = 'Ring of Samsara'
  'kanna.generalCore3'                   = 'Twilight Bloom'
  'hayato.generalCore3'                  = 'Twilight Bloom'
  'hoyoung.6a'                           = 'Lotus Flower|Lotus'
  'lara.generalCore3'                    = 'Lotus Flower'
  'ren.6a'                               = 'Lotus Flower|Lotus'
  'lethe.generalCore3'                   = 'Demonic Wroth'

  # Lethe's other nodes (Metumtam only has placeholders for it)
  'lethe.skillCore1'    = 'Dominus: Eye of Eternity'
  'lethe.skillCore2'    = 'Sovereign Everlasting'
  'lethe.masteryCore1'  = 'Assize / Edict: Fel Storm'
  'lethe.masteryCore2'  = 'Beckon: Vargr / Edict: Rampage'
  'lethe.masteryCore3'  = 'Beckon: Dread Knight / Edict: Dread Advance'
  'lethe.masteryCore4'  = 'Majeure / Oath Incarnate'
  'lethe.reinCore1'     = 'Dominus: Dread Onslaught'
  'lethe.reinCore2'     = 'Dominus: Pack United'
  'lethe.reinCore3'     = 'Dominus: Azrath'
  'lethe.reinCore4'     = 'Chains of Command'
}

# Returns @(name, short) for a node, or $null when the list doesn't name it. short is '' when the label under
# the node is the name itself.
function Get-GmsName([string]$ClassId, [string]$NodeId) {
  $v = $GmsNames["$ClassId.$NodeId"]
  if (-not $v) { return $null }
  $parts = $v -split '\|', 2
  $name = $parts[0]
  $short = if ($parts.Count -gt 1) { $parts[1] } elseif ($name -match ' / ') { ($name -split ' / ')[0] } else { '' }
  return , @($name, $short)
}
