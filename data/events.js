// The current event's checklist, shown on the Event page (event.html). Ticks are saved per player under
// the event's id, not per character (event characters often don't exist yet), so for the next event:
// replace this with its list and give it a new id, and everyone starts with nothing ticked.
//   sections: [{ title, tasks: [{ id, text, tag?, notes?: [text], sub?: [{ id, text }] }] }]
//   id: unique within the event and kept when a line's text is changed, so its tick stays.
//   tag: a small label before the text (Optional, Paid). notes: extra lines under it, no checkbox.
//   sub: lines under it that get their own checkbox.
MapleData.event = {
  id: 'cw4-day0',
  name: 'Challenger World 4',
  part: 'Day 0',
  sections: [
    {
      title: 'Before the update',
      tasks: [
        { id: 'pre1', text: 'Make sure Winter Countdown is completed' },
        { id: 'pre2', text: 'Do not complete Erda Request, save it for CW4',
          notes: ['You can pre-complete it: kill 5,000 mobs in your main world, just in case the update is late and you won\'t have time to redeem it in CW4.'] },
        { id: 'pre3', text: 'Complete Auto Harvest before the game goes down so you can redeem it in CW4',
          notes: ['Jump-starts the materials for Wealth Pots.'] },
        { id: 'pre4', text: 'Don\'t complete High Mountain this week (save it for CW4)' },
        { id: 'pre5', text: 'Save your MVP rewards (both the weekly and the monthly ones)' },
      ],
    },
    {
      title: 'Create your character and reach level 200',
      tasks: [
        { id: 'new1', text: 'Create your character in Challenger World' },
        { id: 'new2', text: 'For this CW4 route, do NOT designate it as a Quanah World Leap character' },
        { id: 'new3', text: 'Designate the character for Hyper Burning MAX' },
        { id: 'new4', text: 'Skip to level 30; skip the story summary' },
        { id: 'new5', text: 'Complete Hyper Blink to reach level 200' },
        { id: 'new6', text: 'Complete 5th job' },
        { id: 'new7', text: 'Complete "A Greater Power" and skip the Vanishing Journey prequests' },
        { id: 'new8', text: 'Unlock the Arcane Seal. Open 1 seal and equip it, even if it\'s rare' },
      ],
    },
    {
      title: 'Set up your level 200 character',
      tasks: [
        { id: 'set1', text: 'Claim the level 200 Hyper Burning MAX rewards and boosters, and the EXP and nodes from Winter Gifts' },
        { id: 'set2', text: 'Equip your Item Burning gear and title' },
        { id: 'set3', text: 'Start Ultima Report and claim and equip the Pendant of the Spirit' },
        { id: 'set4', text: 'Use all your nodes and level Decent Holy Symbol as high as possible' },
        { id: 'set5', text: 'Spend as many of your Hyper Stat points as possible on EXP' },
        { id: 'set6', text: 'Select Insight with the Trait Pot' },
        { id: 'set7', text: 'Claim the 10 VIP Coupons from New Recruit Missions' },
      ],
    },
    {
      title: 'Level from 200 to 260',
      tasks: [
        { id: 'lvl1', text: 'Go to Hidden Lakeshore, use 4x EXP, VIP Coupons and boosters and start the grind',
          notes: ['1-2 boosters to hit 220.'] },
        { id: 'lvl2', text: 'Skip the Reverse City, Chu Chu and Lachelein prequests where available. Equip the new level 10 symbols, finish Holy Symbol and equip the fake Dominator Pendant' },
        { id: 'lvl3', text: '220-230: Chicken Festival 3 or Occupied Dance Floor 2', notes: ['2 boosters to hit 230.'] },
        { id: 'lvl4', text: 'Skip the Arcana and Morass prequests where available. Equip the new level 10 symbols' },
        { id: 'lvl5', text: '230-245: Shadow Dance Hall 2', notes: ['4 boosters to hit 245.'] },
        { id: 'lvl6', text: 'Skip the Esfera, Sellas and Moonbridge prequests where available. Equip the level 10 Esfera symbol' },
        { id: 'lvl7', text: '245-260: Last Horizon 6 or Void Current 3',
          notes: ['8 boosters to hit 260. You can change maps between boosters if you want to.'] },
        { id: 'lvl8', text: 'Complete your 6th job advancement at level 260' },
      ],
    },
    {
      title: 'Finish your node and HEXA setup',
      tasks: [
        { id: 'hex1', text: 'Claim all Nodestones from Hyper Burning MAX' },
        { id: 'hex2', tag: 'Paid', text: 'Buy the two Challenger Premium Passes, 19,800 Maple Points each' },
        { id: 'hex3', text: 'Express Pass High Mountain' },
        { id: 'hex4', text: 'Claim the 1,200 Nodestones from Challenger Pass level 2' },
        { id: 'hex5', text: 'Max the boost and skill nodes and Erda Fountain' },
        { id: 'hex6', text: 'Get at least level 1 Decent Sharp Eyes, Decent Combat Orders and Decent Advanced Blessing' },
        { id: 'hex7', text: 'Claim the level 30 Sol Janus' },
      ],
    },
    {
      title: 'Complete your kill missions and event setup',
      tasks: [
        { id: 'kil1', text: 'Kill 10k mobs for Item Burning and Erda Request', notes: ['Can also complete the Cernium daily.'] },
        { id: 'kil2', text: 'Best map: Burning Cernium: Eastern City Ramparts in Battle 3',
          notes: ['Use boosters to make it go faster (20-30 minutes).'] },
        { id: 'kil3', text: 'Get level 4 Boss Damage and Monster Park Clear EXP event stats' },
        { id: 'kil4', tag: 'Optional', text: 'Invest further into Etherion Relics\' Monster Park Clear EXP' },
        { id: 'kil5', text: 'Claim Erda Request and 4 Sol Erda Fragment Coupons (210 fragments)' },
        { id: 'kil6', text: 'Buy 2 Sol Erda from the Challenger Shop' },
        { id: 'kil7', text: 'Unlock M1, M2, M3 and M4' },
      ],
    },
    {
      title: 'Complete daily and weekly content',
      tasks: [
        { id: 'day1', text: 'Complete Monster Park Sweep: buy 7 tickets and complete them all in one run' },
        { id: 'day2', text: 'Open the Monster Park boxes and buy a Greed Pendant, a green pot and a red/blue pot' },
        { id: 'day3', text: 'Complete the Arcane River dailies' },
        { id: 'day4', text: 'Complete the Arcane River weeklies' },
        { id: 'day5', tag: 'Optional', text: 'Use Express Pass and pay 12k Maple Points to skip the weeklies' },
        { id: 'day6', text: 'Join a guild and complete Flag Race and Culvert' },
      ],
    },
    {
      title: 'Prepare drop gear and Inner Ability',
      tasks: [
        { id: 'gea1', text: 'Defeat Chaos Vellum for the free Unique emblem from "New Recruit Mission"' },
        { id: 'gea2', text: 'Obtain the event rings',
          sub: [
            { id: 'gea2a', text: 'Winter Countdown: comes with a Legendary Scroll' },
            { id: 'gea2b', text: 'New Recruit Mission: comes with a Legendary Scroll' },
            { id: 'gea2c', text: 'Hyper Burning MAX: can use the Legendary Scroll from the Event Shop' },
            { id: 'gea2d', text: 'Hyper Burning MAX: Unique' },
          ],
          notes: ['Use spare ring cubes and pray for a tier up.'] },
        { id: 'gea3', text: 'Use the Legendary Potential Scroll from the Inkwell Note on the Greed Pendant',
          notes: ['This scroll can be smuggled into Quanah, but it expires on Nov 23rd.',
            'Tier up using Solid Cubes from the Challenger Shop or mesos from bosses.'] },
        { id: 'gea4', text: 'Roll Inner Ability to Unique with Honor, then use the 10 Circulators from Hyper Burning MAX',
          notes: ['Hopefully you hit Legendary and item drop rate; use Honor to roll at Legendary and try to hit it.',
            'If you hit a Unique drop line, keep it.'] },
      ],
    },
    {
      title: 'Final segment: boss rush',
      tasks: [
        { id: 'bos1', text: 'Complete Collector\'s Quest (it can be skipped now)' },
        { id: 'bos2', text: 'Stock up on bossing potions' },
        { id: 'bos3', text: 'Prioritise the bosses that give equipment',
          sub: [
            { id: 'bos3a', text: 'Chaos Papulatus: Pap Mark' },
            { id: 'bos3b', text: 'Princess No: ring and secondary tokens' },
            { id: 'bos3c', text: 'Ark: pendant' },
            { id: 'bos3d', text: 'Pink Bean: PB Mark and PB Cup (it\'s also a daily now)' },
            { id: 'bos3e', text: 'Hellux: coins' },
          ] },
        { id: 'bos4', text: 'Clear additional weekly bosses for mesos if you have time' },
      ],
    },
  ],
};
