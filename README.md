# MapleTools

Tools for a MapleStory party, live at https://dubfighter1337.github.io/Mapletools/.

| Page | What it does |
|---|---|
| **Characters** (`index.html`, start page) | Your characters: add one by name (NA/EU), with picture, level, class, combat power or HEXA converted, and all Arcane/Sacred/Grand Sacred symbols. Your login (name + PIN) is here. |
| **Party** (`party.html`) | The parties you're in (you can be in several): everyone's characters, the code to invite people, members. Create or join a party here. |
| **HEXA Planner** (`hexa.html`) | Talent-calculator style 6th job planner: what to level next, what it costs, how many days of fragments. |
| **Boss Schedule** (`bosses.html`) | Boss groups with their members, ticked off when done; resets weekly (Thursday 00:00 UTC) or monthly (Black Mage, 1st of the month). |
| **Boss Planner** (`planner.html`) | Per character: the weekly bosses, crystals (14 per character, 180 per world) and mesos. Ticking a schedule group ticks its bosses here. |
| **Dailies** (`dailies.html`) | Per character: daily, weekly and monthly tasks (symbols, Monster Park, Ursus, daily bosses, guild, ...) plus custom ones. |
| **Boss Info** (`bossinfo.html`) | Every weekly and monthly boss: level, HP, ARC / SAC needed and crystal; click a boss for party size, time limit, deaths and drops. |

The menu on every page comes from `TOOLS` in `app/site.js`; add a new tool there. The logo is
`app/mushroom.png`, made from a MapleStory mushroom picture by `tools/make-logo.ps1` (recolours it to the
site's teal).

## Logins and parties

**Logins.** On the Characters page you make a login with a **name and PIN** (the main character's name works
well). Your characters and their Boss Planner and Dailies picks live in your login, so they're
the same on every device and in every party you're in: you only update them once. Log in on another device with
the same name and PIN, or scan **Show QR code** (a login link, `index.html?login=<key>`). Logged out, the site
still works, but only in that browser.

The name + PIN is turned into a key (`logins/<SHA-256 of name and PIN>`), so it's as safe as the PIN: fine for
this site, not for real secrets. Logins are kept separate from the data on purpose, so Google or email login can be
added later as another way to reach the same account.

**Parties.** On the **Party** page (`party.html`) you **create** a party (you get a code like `ABCDE-FGHJK`) or
**join** one with a code or invite link (`party.html?join=CODE`). You can be in several parties: the Party page
has a tab per party, and the chip at the top right of every page switches the party the Boss Schedule, Planner
and Dailies show. Each party shows everyone's characters; the boss schedule, presets and custom dailies
belong to the party. People only see the parties they're in.

Whoever made a party is its **leader**: they can rename it, remove people and delete it (if they leave, the next
one in becomes leader). Anyone can leave. Clean-up, automatic:
- the last one to leave deletes the party;
- a party with one person in it is deleted after **10 days**; the last 3 days every page shows a warning. That
  person keeps their characters, and the party's boss groups move to their own (no party) view.

**From before logins.** Old parties carry over as they are. The first time someone opens the new site in a browser
that was in a party, they become a login (their characters, picks and ticks move from the party into it) and
the Characters page asks them to pick a name and PIN. Someone whose browser forgot them can join the party with
its code and pick "I'm <name>" to take over their old player. Until then, old-style players show in the party as
"not logged in yet" with their characters, and nothing of theirs is lost when a party is deleted.

**Admin.** `admin.html` (not in the menu): sign in with Google to see every party and every login, rename or
delete parties, remove people from a party, rename people, **Reset PIN** (for someone who forgot it) and delete
a login. Opening it also runs the clean-up above. Only Google accounts listed in the database under
`admins/<Google user id>: true` get in; the page shows your id when you're not on the list yet.

**Firebase** (project `mapletools-69cbe`, free plan). The site's config is in `app/config.js` (public by design).
Data: `logins/<key>` (which account, which parties), `accounts/<id>` (profile, characters, picks, ticks) and
`parties/<code>` (name, leader, members, schedule). The rules in `database.rules.json`: codes, account ids and
login keys are the secrets, so nothing can be listed, except by an admin. To change them, paste the file into
Firebase console → Realtime Database → Rules → Publish. Google sign-in for the admin page is switched on under
Authentication → Sign-in method, with `dubfighter1337.github.io` under Authentication → Settings → Authorized
domains.

The HEXA Planner is personal: its levels stay in your browser.

### Order and layout

Characters are shown strongest first (combat power, then HEXA converted, level, name). **Reorder** in your own
block (Characters, Boss Planner, Dailies) lets you drag your cards into your own order, shared by those three
pages; **Reset to CP order** undoes it. On the Boss Schedule, **Arrange** lets anyone in the party drag the boss
cards into rows (and add empty spots) so the board looks like the party wants; the layout is shared.

### Your devices and backup

The **You** and **Your devices** cards on the Characters page (`app/account.js`):
- **Log in / Make a login / Change PIN / Log out**.
- **Show QR code / Copy login link**: scanning it on a phone logs it in as you. Old device links from before
  logins (`index.html?device=CODE.PLAYERID`) still work once: they move that player over like above.
- **Copy backup / Restore backup**: your characters with their Boss Planner and Dailies picks, your custom
  tasks and presets, and your Event ticks, as one piece of text (`MT1.` + compressed JSON). Restoring makes them
  yours in your login or in this browser; a character with the same name is replaced instead of duplicated.
## Characters

Type a name, pick NA or EU and press **+**. The character's level, class, world and picture come from
Nexon's official rankings (see "Character lookup" below); then fill in **combat power** (in millions) or
**HEXA converted** (at least one is required) and the symbol levels. ARC and SAC totals are worked out
from the symbol levels (Arcane: 30 at level 1, +10 per level; Sacred and Grand Sacred: 10 per level; Grand
Sacred counts toward SAC), plus the optional **Bonus ARC / Bonus SAC** fields: Force from skills or titles,
or just a total for anyone who doesn't want to fill in every symbol. **↻** on a card updates level, class and
picture from the rankings.

The lines on each card come from `CARD_ROWS` at the top of `app/roster.js`. To add a line, add a row
there and a field in the character form (`index.html`, and `openCharDialog`/`saveChar` in `roster.js`).

## Boss Schedule and Boss Planner

A schedule group has a name, a reset, up to 6 members, and one boss (from its name: `Hard Lucid 2`,
`HLucid`, `C Gloom`). Only a bundle (`Ctene ...`) clears several: its bosses show as checkboxes, so a group
that doesn't do one of them (Lotus and Damien when those are soloed) can untick it. Members show their ARC
for Arcane bosses and SAC for Sacred ones next to their power: green with enough Force, red without
with the extra damage (Arcane +10 / +30 / +50%, Sacred up to +25%; hover for details). A maxed region
symbol adds +20% damage on its boss (Cernium: Seren, Arcus: Kalos, Odium: First Adversary, Shangri-La: Kaling,
Arteria: Malefic Star, Carcion: Limbo, Tallahart: Baldrix, Geardock: Jupiter); the symbol's icon then shows
in front of SAC (`symbol` in `data/bosses.js`). The requirements come from the boss info sheet: run
`tools\import-boss-info.ps1` after it changes (writes `data/boss-info.js`).

When a group is ticked in the schedule, those bosses are ticked in the Boss Planner for every member
character, and the group's member count is used as the party size (the crystal's value is split). In the
planner each player picks their characters' bosses (**Bosses** on a card: difficulty, party size, presets,
max 14 weekly) and ticks what they cleared on their own. Ticks clear themselves at the weekly or monthly
reset.

Boss data is in `data/bosses.js`: each boss's difficulties and crystal price (Heroic worlds, from the
in-game price list), the bundles (Ctene) and the ready-made presets. Add a boss or update a price there;
`id`s are saved in party data, so don't rename them. Limits, as in game: 14 weekly-boss crystals per
character, 180 crystals per world (weekly and monthly; daily bosses count too but belong to the dailies tool).

## Dailies

Per character, the tasks done on a reset besides weekly bossing: symbol dailies and weeklies, Monster Park,
Ursus (a counter: 3 runs a day), daily bosses, guild, legion, Threads of Fate, 6th job dungeons. Each player
picks their characters' tasks (**Tasks** on a card: chips per group, "all" skips symbols that are maxed on
the Characters page, presets and "Same as <character>"), and anyone can add a **custom task** with its own
reset, shared with the party. Resets: daily 00:00 UTC, Monday, Wednesday (events), Thursday (weekly) and
the 1st of the month. The task list is `data/tasks.js`.

## Boss Info

A grid of every weekly and monthly boss with its level, HP, Force needed and crystal per difficulty; clicking a
boss shows the rest: level per phase, entry level, Arcane steps or Sacred rule, party size, time limit, deaths
allowed, crystal per party size, and the drops that matter: gear (signature items), the boss's own items, equipment
boxes, Boss Ring Boxes, Sol Erda and Whisper crystals. The numbers come from:
- `data/boss-info.js`: the party's boss info sheet (`tools\import-boss-info.ps1`). A boss the sheet doesn't have yet
  can be filled in by hand in the script's `Fallback` list until it does: Bellona (v.273) is, from the wiki's Bellona
  page (level 280, SAC 400 / 450 / 550, HP = both phases, which the wiki marks as estimated).
- `data/boss-details.js` and `data/icons/items`: the MapleStory wiki (`tools\import-boss-wiki.ps1`), Heroic
  worlds only, and only those drops (the filter is in the script). Run it again after a patch for new drops.
- `data/boss-party.js`: the most players per difficulty, from the same wiki run (Extreme Lotus 2, the Grandis
  bosses 3). The Boss Schedule caps a group at it and the Boss Planner splits a crystal no further.

## Event (taken down)

The Event page (the Challenger World 4, Day 0 checklist, ticked per player) was taken down on 2026-12-05.
`event.html` now sends old links to the start page. People's ticks are still in their accounts
(`events/<eventId>`), and the page is in git history: `event.html`, `app/event.js`, `app/event.css` and
`data/events.js` as of commit `38c7532`. For a new event, bring those back, put the new checklist in
`data/events.js` with a new `id`, and add the page to `TOOLS` in `app/site.js` again.

## Moving to a new address (domain)

Browsers keep saved data per address, so the site on a new address starts empty for everyone. Some of that
data exists nowhere else: HEXA planner levels (never stored in accounts), the characters, bosses and dailies of
people who aren't logged in, and logins without a PIN (only a code in the browser). `app/move.js`, loaded first
on every page, carries all of it over. It does nothing until `TO` in it is set. Tested on December 17, 2026 with
two local addresses: opening the new address first fetched the data from the old one; a later visit to the old
address only filled in what was missing (newer changes on the new address stayed); a made-up link with data
that didn't come from the old address was ignored.

How it works once switched on: the old address forwards every visit to the same page on the new one, with the
browser's MapleTools data (every `mapletools-*` / `maple-*` key) packed into the link after `#`, which is never
sent to any server. The new address stores it (the first time it replaces what's there, later it only fills in
what's missing), takes it out of the address bar and reloads. Someone who opens the new address first is sent to
the old one once and comes straight back with their data. The old address keeps its copy as a backup.

On switch day:
1. Register the domain (Cloudflare Registrar, or Porkbun if Cloudflare doesn't sell the ending).
2. Serve the site on the new address while the old one keeps running: Cloudflare Pages connected to this GitHub
   repo (free, no build command, output folder = the repo root), with the domain as its custom domain. Don't set a
   custom domain on this repo's GitHub Pages: GitHub would then redirect the old address itself, before
   `move.js` can send the data. (If the domain has to be on GitHub Pages after all, the sending has to happen
   from a small page in another repo on `dubfighter1337.github.io`, the same address for the browser.)
3. Set `TO` in `app/move.js` to the new address, ending in `/`, run `tools\bump-version.ps1` and publish. Both
   addresses serve the same files.
4. Check it: open the old address in a browser that has saved data (it should land on the new address with
   everything there), and the new address in a fresh browser profile.
5. Leave the old address up for months (it only forwards) and change links (Discord, etc.) to the new one.

Nothing else depends on the address: the Firebase database (logins are stored there, not in Firebase's own
login system) and the lookup relay work from any address. If the Firebase API key was given website
restrictions in Google Cloud, add the new domain there.
## Upcoming patches

Patch changes can be prepared in the data and switched on later in `data/patches.js`. v.272
(November 11, 2026) is live and switched on (`v272: true`, since December 15, 2026):
- Easy Cygnus is removed; Normal Cygnus, Hard Hilla and Chaos Pink Bean become daily bosses (they leave the
  Boss Planner and appear under Daily Bosses on the Dailies page).
- Monster Park Extreme is removed; the weekly "Extreme Monster Parker" quest and buying Extreme Momo are added.
- Ursus becomes once a day with 2x mesos all day (the Ursus countdown disappears).
- Weekly and monthly bosses get a 20 minute time limit (`MapleData.patchBossChanges` in the same file) and most
  lose about a third of their HP. The boss info sheet has the new HP since December 17, 2026 (checked against
  the MapleStory wiki), so `data/boss-info.js` has it and no cut is applied on top any more.

### Character lookup (Nexon rankings relay)

Nexon's ranking API doesn't allow other websites to read it from the browser, so the site asks a tiny relay
that runs as a free Google Apps Script web app (the code is `tools/lookup-relay.gs`). Without it, characters
are added by hand. To set it up:

1. Go to https://script.google.com, click **New project**, name it `MapleTools lookup`.
2. Replace the code in `Code.gs` with the contents of `tools/lookup-relay.gs` and save.
3. **Deploy → New deployment**, gear icon → **Web app**. Execute as: **Me**. Who has access: **Anyone**. Deploy.
4. Allow the permission Google asks for (the script needs to fetch `nexon.com`).
5. Copy the **Web app URL** (ends in `/exec`), put it in `window.LOOKUP_URL` in `app/config.js`, commit and push.

The relay is live. After changing `tools/lookup-relay.gs`, paste it into the Apps Script project again and use
**Deploy → Manage deployments → ✏️ → Version: New version → Deploy**, so the `/exec` URL stays the same.

## HEXA Planner

Covers all 54 classes.

| Classes | System | Data from |
|---|---|---|
| Hoyoung, Ren | HEXA Matrix | Soushi's HEXA tracker (MapleScouter priority orders: the 2 with the 3rd skill) |
| Erel Light, Sia Astelle | Erda Link | Erel / Sia Erda Link trackers ("Vinny Prog" order) |
| The other 50 | HEXA Matrix | [Metumtam](https://github.com/darealshekel/Metumtam) (MapleScouter orders, fragment- and Sol Erda-limited) |
| Dark Knight (extra) | HEXA Matrix | LazyVista's GMS charts (fragment- and Sol Erda-limited), default; MapleScouter's after them |
| Kanna, Hayato (extra) | HEXA Matrix | GMS charts (Kanna: will / Lostara, 2026-12-16; Hayato: Luminescence, 2026-08-29), default; MapleScouter's after them |
| Lynn (changed) | HEXA Matrix | MapleScouter's orders with the 3rd skill added next to Beast's Rage, shown with a red "guideline" warning |

All data lives in this folder (`data/`). The app never talks to Google Sheets or other sites.
Metumtam's orders for 48 classes were calculated with KMS data, so some skills can be ahead of GMS;
those classes say so under their name. Their skill names are GMS names from the
HEXA Matrix Progress Tracker sheet (see "GMS skill names" below).

### Using it

Open `hexa.html` (or the HEXA Planner in the menu). Double-clicking the file works too; no install needed.

- **Click** a node: +1 level. **Right-click**: −1. **Shift+click**: max. **Shift+right-click**: back to the start.
- The glowing node is the next upgrade in the selected **Priority** order. **Done: Lv X** marks it done.
- **Looking ahead** lists the next upgrades. Fill in **Fragments owned / per day** to get day estimates.
- **Undo** (or Ctrl+Z) reverts changes. **Reset** puts every node of the class back to its starting level.
- On a phone, tap to level up and use the − button in the **Node** panel to level down.
- The top bar shows up to 15 pinned classes (it scrolls sideways if they don't fit). **All classes ▾** opens the full list (with search); click the
  **★** next to a class to pin or unpin it. Each browser remembers its own pins.

Your levels are saved in the browser you use. Each browser, and each way of opening the page, has its own
saved copy. Use **Backup** to save a file and **Restore** to load it somewhere else.

On first open, each class starts from the levels in your own sheets (`data/my-levels.js`). That file only
exists on your PC; it's left out of git, so the shared GitHub Pages copy starts everyone at zero.

## Publishing (GitHub Pages)

The shared copy is this folder pushed to GitHub with Pages turned on. To publish changes:

```
powershell -ExecutionPolicy Bypass -File tools\bump-version.ps1
git add -A
git commit -m "Update data"
git push
```

`bump-version.ps1` gives the pages' links a new `?v=` stamp. GitHub Pages lets browsers keep files for
10 minutes, and without a new stamp a friend could get the new page with an old cached script, which breaks
it until the cache runs out. GitHub rebuilds the site in a minute or two. Friends' levels are saved in their
own browsers.

## Adding or changing data

### A class sheet got updated, or a new class

Run the importer on the sheet. It works for both tracker types and figures out which one it is:

```
powershell -ExecutionPolicy Bypass -File tools\import-class.ps1 -Source "<sheet link or .xlsx file>" -Id <id> -Name "<Display Name>"
```

- `-Source`: a Google Sheets link (shared as "Anyone with the link") or a downloaded `.xlsx`.
- `-Id`: short lowercase name used for the file, e.g. `kain`. Re-using an id overwrites that class.
- `-Name`: the tab name shown in the app.
- `-SaveLevels`: also copy the levels typed into that sheet as your starting levels.
- `-LevelsFrom "<link>"`: take the levels from another sheet (e.g. your own copy) instead.
- `-Category`: `Warrior`, `Mage`, `Archer`, `Thief` or `Pirate` (groups the class in the class list).
- `-KeepAllOrders`: HEXA sheets only. Since the 3rd skill went live (December 16, 2026), only the sheet's
  orders that level it are imported (Soushi's "(Skill3)" tabs for Ren, "(Taotie)" for Hoyoung); the older
  Hecate and Lotus tabs are left out. This keeps them too.

It writes `data/classes/<id>.js` and icons to `data/icons/<id>/`, and adds the class to `data/classes/index.js`.

Erda Link trackers: the 3rd skill (Geis of Lugh for Erel, Stellar Remnants for Sia; `$Skill3Bases` in the
script) becomes a Skill III node. The trackers added it to the board in December 2026 but not yet to the
"Vinny Prog" order ("Progression will update soon(tm)"), so the order doesn't level it and the tracker has
no costs for it (they come only from its order). Until then the script uses the in-game costs a player
gave: 7 Sol Erda / 140 fragments to unlock, then the same as Ascent (152 Sol Erda / 4,540 fragments to 30).
Re-import once the order has it, and the tracker's own costs and steps come along.

Examples (these are the commands used to build the current data):

```
# HEXA classes: point at the class's source sheet from Soushi's class list
tools\import-class.ps1 -Source "https://docs.google.com/spreadsheets/d/1dGuPsKLnCYrjYxcCLzUroBUi4TpG4iaLziMM8A0WTxU/edit" -Id hoyoung -Name "Hoyoung" -Category Thief
tools\import-class.ps1 -Source "https://docs.google.com/spreadsheets/d/1pkPMoiICiTzrrMGOyHKO0LiQjAifBBm0LDt5gT4ZT60/edit" -Id ren -Name "Ren" -Category Warrior -SaveLevels -LevelsFrom "<your own copy of the HEXA tracker>"

# Erda Link classes: point at the tracker sheet
tools\import-class.ps1 -Source "https://docs.google.com/spreadsheets/d/1N7pKMWa8cscPa_MtbiqRQNycCR8jbemKoyla1Z-mgto/edit" -Id erel -Name "Erel Light" -Category Warrior -SaveLevels -LevelsFrom "<your own copy of the Erel tracker>"
tools\import-class.ps1 -Source "https://docs.google.com/spreadsheets/d/1dOIP089yZPlNF7AeGT4S-tI8j2Xflu6bAhvY0WGVlhA/edit" -Id sia -Name "Sia Astelle" -Category Mage
```

### All other classes (Metumtam)

The other 50 classes come from Metumtam's `data.js`, which holds MapleScouter's priority orders for every
class (one for when fragments are your bottleneck, one for when Sol Erda is). To refresh them when
Metumtam updates, or to pull in a class it adds:

```
powershell -ExecutionPolicy Bypass -File tools\import-metumtam.ps1
powershell -ExecutionPolicy Bypass -File tools\import-metumtam.ps1 -Only kain,lara
```

It skips `hoyoung`, `ren`, `erel`, `sia`, `dark_knight`, `kanna`, `hayato`, `lynn` and `mo_xuan` (they have their own sources or orders; change
with `-Skip`), downloads
icons it doesn't have yet, adds Sol Janus (not in Metumtam's orders), and treats each HEXA Stat step as
"level that stat node to 20". Metumtam's names are KMS translations (third skill nodes only have a
Korean name), so when it's done it runs `tools\import-names.ps1` (below) on the classes it wrote.

### GMS skill names (HEXA Matrix Progress Tracker)

The [HEXA Matrix Progress Tracker](https://docs.google.com/spreadsheets/d/1tAqL-CsoV73_lJHcJ6SJyDT9BRJaoW6k_Nb2e_P9jhk/edit)
sheet has the GMS name of every node for every class: its **Full Class** tab has one row per class (the class
box on its first page looks names up there). It has no upgrade order. For names, the order of sources is:
a class's own tracker sheet (Hoyoung, Ren, Erel, Sia) > this sheet > Metumtam. To refresh:

```
powershell -ExecutionPolicy Bypass -File tools\import-names.ps1
powershell -ExecutionPolicy Bypass -File tools\import-names.ps1 -DryRun -Only kain,lara
```

It's a GMS sheet, so its names are used as they are, except for spelling mistakes. Only names change (ids,
icons, costs and orders stay, so saved levels too). Masteries, boosts and Sol Janus / Sol Hecate are paired with
the sheet's columns by position, because Metumtam's English names can be stale (Kinesis's "Psychic Tornado" is
"Ultimate: Checkmate" now). When every moved name matches exactly, it follows the names instead (Mo Xuan's
boosts). Where the sheet puts a skill on the wrong node, `-Override` gives the name: Kaiser's sheet row swaps
Inferno Breath and Stone Dragon between Mastery 3 and 4, but the game data has Inferno Breath alone and Wing
Beat with Stone Dragon. A node whose name lists several skills shows the first one under its icon. `-Fix`
holds the spelling fixes ("Imortal" -> "Immortal"), and `-DryRun` prints the changes without writing them.
Classes the sheet doesn't have yet (Lethe), and placeholders in it ("Skill 3", "TBD"), keep their old names.
When the sheet names a 3rd skill ("Skill 3") for a class that has no Skill III node, the script adds one
(`skillCore3`, cost `skill3`, with `data/icons/<id>/skillCore3.png` as its icon if that file exists): MapleScouter's
data has none for Mercedes, so its 3rd skill comes from here and isn't in Mercedes's priority orders. The sheet
calls it "Varian Surge", which isn't its GMS name: the official names list (below) makes it Glory of Belit,
and the icon is the wiki's. Kanna, Hayato, Lynn and Mo Xuan are in neither source (the
sheet says "Skill 3"), so their 3rd skill and 3rd common node were added by hand on December 17, 2026, with
names and icons from the MapleStory wiki (see "A priority order from a picture"). Lynn's and Mo Xuan's 3rd common
node (Ring of Samsara) and Mo Xuan's 3rd skill aren't in any order yet. Erel and Sia get theirs from their Erda Link trackers (see above). Running it again changes nothing unless the sheet did.

Official GMS names win over all of that: `tools/lib/gms-names.ps1` lists every class's 3rd skill (Nexon's v.273
patch notes) and 3rd common node (v.271 patch notes), plus Lethe's nodes (MapleStory wiki; Lethe isn't in the sheet).
`import-names.ps1` and every importer that writes a class file apply it, so re-importing can't bring back the
pre-release names (Hero's "Rage Explosion" is Exquisite Wrath in GMS). Add a line there when GMS names a skill
differently from our sources: `'<class id>.<node id>' = 'Name'`, or `'Name|Short label'`. When the patch notes list
several components for a 3rd skill ("Geis of Lugh/Deireadh of Lugh"), its name is the first one, as in game.

### A better priority order from a tracker sheet

Some classes have a community tracker sheet with a better (GMS) efficiency order than MapleScouter's, as a
list of one level-up per row under the headers **Skill Name** and **Level** ("Lv. 01"). To use its order
for a class that's already in MapleTools:

```
powershell -ExecutionPolicy Bypass -File tools\import-order.ps1 -Id wind_archer -Source "https://docs.google.com/spreadsheets/d/1OTzSShmoZ26MREzUkKt6BRF5nEWuIOxHd6wwTZrIWWY/edit" -OrderName "Efficiency order (WA tracker sheet)"
```

Only the class's priority orders change: the sheet's order becomes the first one in the list and the class's
other orders (MapleScouter's) stay after it, because they can cover nodes the sheet doesn't have yet. Its
nodes, icons and ids stay, so everyone's saved levels do too. Running it again resets `dataNote` to `-Note`.
The sheet's skill names are matched to the class's nodes (a name with "/" matches any of its parts, small
spelling differences are fine; the script prints every match, and `-Map @{ '<sheet name>' = '<node id>' }`
fixes one it can't place). A skill on its own list in the sheet (Sol Janus) stays out of the order. Costs
come from `data/hexa-costs.js` as for every class. Add a class done this way to the Metumtam importer's
`-Skip` list, or a Metumtam refresh would replace the sheet's order with MapleScouter's.

Wind Archer used this from 2026-12-03 to 2026-12-16 (the example above). That sheet has no Sylvan Breath, the
3rd skill, so since the 3rd skill went live Wind Archer is back on MapleScouter's orders, which have it.

### A priority order from a picture

Some guides are images: a grid of skill icons with "lv. N" under each, read left to right. Dark Knight's
GMS orders come from LazyVista's (XseedGames) "Dark Knight 6th Job Optimization GMS" charts, typed in by
hand on December 17, 2026: "Fragments" and "Energy" (Sol Erda). They come first in `dark_knight.js`, the
Fragments one as the default, with MapleScouter's two after them. Dark Knight is in the Metumtam importer's
`-Skip` list so a refresh doesn't drop them.

Kanna and Hayato were done the same way on December 17, 2026. Kanna's chart (will / Lostara, December 16) has the
3rd skill (Order: Fly Heavenly Arrow) and the 3rd common node (Twilight Bloom). Hayato's (Luminescence, August 29,
Fragments are the limit, Ring of Restraint lv. 4) has the 3rd common node but is older than the 3rd skill, so
Misty Echo is a node with `skill3` costs that no order levels yet. Their new nodes, and Kanna's GMS icons for
Summon Oni, Tengu and Orochi (the old ones were KMS art that didn't match the chart), come from the wiki's
`<Class>/Skills` page (HEXA Matrix section, images on media.maplestorywiki.net). Notes on reading such a chart:

- Match each icon to a node by its picture (the chart uses the same in-game icons as `data/icons/`), then
  check that every node's levels only go up and end at 30. A chart may jump (Darkness's Grace starts at
  "lv. 3"; Gungnir's Descent goes 9 -> 15), and the planner takes a jump as one step.
- HEXA Stat tiles: "Unlock" is level 1, "Until N" is level N and "Max it" is 20, each with a note.
- To make a new order the default for people who already opened the class, put it first and add
  `oldDefaultOrder: "<previous first order id>"` to the class: anyone still on that order who never picked
  one in the Priority box moves to the new first order. An order someone picked themselves stays.
- When an order is only a rough guide, add `orderWarning: "<text>"` to the class: the planner shows it in a red
  box above the class name and the Priority box, and the importers keep that line when they rewrite the file.
  Hayato, Lynn, Mo Xuan, Erel and Sia have one (December 17, 2026; Kanna had one until December 18, when its
  chart order with the 3rd skill counted as up to date): the community is still working out
  the most efficient order with the 3rd skill, but leveling it to 1 is always correct. Lynn's also says its
  orders are only a guideline: after MSEA's balance changes (not in GMS yet) there's no new guide, so they're
  MapleScouter's with Tooth and Claw right after each Beast's Rage step, on Lynn mains' advice (both do about
  the same damage; Tooth and Claw costs more).

### Icons

Metumtam classes get their icons from Metumtam. For other HEXA classes the icons come from the
MapleStory wiki. After importing one, run:

```
powershell -ExecutionPolicy Bypass -File tools\fetch-icons.ps1 -Id <id>
```

It matches node names against the wiki's `<Class>/Skills` page and prints every match. If it picks the
wrong file or finds nothing, choose one yourself, e.g. `-Map @{ '3b' = 'Skill_HEXA_Heaven_Consuming_Flames.png' }`.
Skills newer than the wiki (Ascent and Skill III nodes) usually aren't there yet; Metumtam's `assets/`
folder has them (that's where Hoyoung's and Ren's came from). Re-importing a class keeps icons that are
already in `data/icons/<id>/`.

For a HEXA tracker copy, only the class selected in its "Choose Class" box is in the file. Select the
class you want before downloading, or use that class's source sheet as above.

### Adding a skill or changing numbers by hand

Each class is one readable file, `data/classes/<id>.js`, with two lists.

**`nodes`**, one line per node:

```js
{ id: "3e", name: "New Mastery Skill", short: "New Skill", group: "mastery", role: "Mastery", max: 30, cost: "mastery" },
```

| Field | Meaning |
|---|---|
| `id` | Unique within the class; orders refer to it. |
| `name`, `short` | Full name and the short label shown under the tile (`short` is optional). |
| `group` | Colour/section: `skill`, `mastery`, `boost`, `common`, `stat`, `shinestone`, `utility`, `special`. |
| `role` | Small label under the name (HEXA), e.g. `Origin`, `Mastery`, `Boost`. |
| `min`, `max` | Level range. `min: 1` for Origin (granted at 6th job). |
| `cost` | HEXA only: a cost table from `data/hexa-costs.js` (`origin`, `skill`, `skill3`, `mastery`, `boost`, `common`, `common3`). |
| `costs` | Or per-level costs: `[[solErda, fragments], ...]`, entry 1 is the cost to reach level 1. |
| `icon` | Optional picture, e.g. `data/icons/ren/3e.png`. Without one the tile shows initials. |
| `x`, `y` | Erda Link only: position on the board (the tracker sheet's column and row numbers). |

**`orders`**, the priority lists. Each step is `["node id", target level]`, optionally with a note:
`["m1", 1, "Goal: Unlock M1"]`. The planner walks a list top to bottom and recommends the first step
you haven't reached yet. Add a node to an order where it should be levelled, or add a whole new order
`{ id: "my-order", name: "My order", steps: [...] }` and pick it in the Priority box.

To add a new class by hand, copy an existing file of the same system, change `id` and `name`, and add
the id to `data/classes/index.js`.

HEXA cost tables are shared by every HEXA class in `data/hexa-costs.js`. If Nexon changes the costs,
edit them there.

## Notes on the data

- HEXA Stat fragment costs depend on rolls, so they're not counted in totals (same as the sheet).
- Erda Link costs come from the order list. Shinestone costs are averages (upgrades can fail), and nodes
  the order never touches (drop rate, meso, Lock, …) show `?` for cost.
- Sol Janus on Erda Link uses Sol Hecate's costs past level 1 (the order only unlocks it).
- Nodes without an icon show initials. Drop a PNG in `data/icons/<class>/` and set `icon` on the node.

## Files

```
index.html            Characters page (start page)
hexa.html             HEXA Planner
bosses.html           Boss Schedule
planner.html          Boss Planner
dailies.html          Dailies
app/site.js, site.css    shared menu, helpers and styles
app/move.js              carries saved browser data over to a new address (off until switched on)
app/party.js          logins, accounts and parties (local, or live via Firebase): the doc every page reads
party.html            Party page (app/partypage.js, partypage.css)
admin.html            admin page, Google sign-in (app/admin.js, admin.css)
app/bossing.js        boss helpers shared by the schedule and planner (resets, which bosses a group clears)
app/config.js         Firebase config + character lookup relay URL
app/roster.*, hexa.*, bosses.*, planner.*, dailies.*   one script + stylesheet per page
app/account.js        Characters page: login, QR code / login link and backup
app/charcard.js       the character card (Characters and Party pages)
app/arrange.js        drag and drop for Reorder (characters) and Arrange (schedule layout)
app/tracker.css       character cards shared by the Boss Planner and Dailies
app/mushroom.png      logo and tab icon (tools/make-logo.ps1)
data/bosses.js        bosses, crystal prices, bundles (Ctene) and presets
data/tasks.js         the Dailies task list
data/patches.js       upcoming patch switches (v272)
data/boss-info.js     boss level, HP and Force needed per difficulty (from the boss info sheet)
data/boss-details.js  party, time limit, deaths and drops per difficulty (from the wiki)
data/boss-party.js    the most players per boss difficulty (from the wiki)
bossinfo.html         Boss Info
event.html            redirect to the start page (the Event page was taken down)
database.rules.json   Firebase Realtime Database rules
tools/lookup-relay.gs  character lookup relay (Google Apps Script)
data/hexa-costs.js    HEXA cost tables
data/classes/         one file per class + index.js (load order)
data/icons/           node icons
data/my-levels.js     your starting levels from your sheets (local only, not in git)
tools/import-class.ps1  sheet -> data importer
tools/import-metumtam.ps1  Metumtam data.js -> the other 50 classes
tools/import-order.ps1  tracker sheet's efficiency order -> a class's priority order
tools/import-names.ps1  HEXA Matrix Progress Tracker -> GMS skill names for the Metumtam classes
tools/fetch-icons.ps1   wiki -> skill icons
tools/lib/              shared helpers (xlsx reader, class file writer)
tools/serve.ps1       optional local web server (http://localhost:8765)
tools/bump-version.ps1  new ?v= stamp on the pages' links (run before publishing)
tools/make-logo.ps1   mushroom picture -> teal logo
tools/import-boss-info.ps1  boss info sheet -> data/boss-info.js (level, HP, ARC / SAC needed)
tools/import-boss-wiki.ps1  wiki -> data/boss-details.js, data/boss-party.js and data/icons/items (drops)
tools/fetch-wiki-icons.ps1  wiki -> boss and symbol icons (data/icons/bosses, data/icons/symbols)
```

## Credits

Priority orders: MapleScouter, via Soushi's HEXA Matrix Tracker (Hoyoung, Ren), Metumtam by darealshekel
(other classes) and "Vinny Prog" (Erel Light, Sia Astelle). GMS skill names: the HEXA Matrix Progress
Tracker sheet. Icons: MapleStory Wiki, Metumtam and the tracker sheets. Game names and art belong to Nexon.
