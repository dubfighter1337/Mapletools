// Upcoming game patches, already worked into the data but switched off until they're live.
// Set a patch to true once it's in the game (then run tools/bump-version.ps1 and publish).
MapleData.patches = {
  // v.272, November 11, 2026: Easy Cygnus removed; Normal Cygnus, Hard Hilla and Chaos Pink Bean become
  // daily bosses; Monster Park Extreme removed (new weekly "Extreme Monster Parker" quest and Extreme Momo
  // in the General Store); Ursus once a day with 2x Golden Time all day; weekly and monthly bosses get a
  // 20 minute time limit and most lose about a third of their HP (below).
  v272: true,
};

// What a patch changes about the bosses themselves, shown on the Boss Info page once it's switched on.
// hpCut: the share of HP taken off per boss and difficulty (the patch notes give them as "~31.5%").
MapleData.patchBossChanges = {
  v272: {
    timeLimit: '20 minutes',
    // hpCut (the share of HP taken off per boss) was used until data/boss-info.js had the new HP: the boss info
    // sheet has the post-v.272 values since December 17, 2026 (they match the MapleStory wiki), so no cut here.
  },
};
