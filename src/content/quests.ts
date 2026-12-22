import type { QuestDef } from '../game/quests';

/**
 * Elder Drip's quest, from the toy. Stages run in order; see game/quests.ts for
 * what each field does. The flags open the cave door and the gates in the cave.
 */
export const ELDER_QUEST: QuestDef = {
  id: 'elder-bats',
  name: 'Something Below',
  giver: 'elder',
  relics: {
    crystal: { name: 'Echo Crystal', color: 0x7fe0ff },
    heart: { name: 'Dripstone Heart', color: 0x58d6b0 },
    feather: { name: 'Roost Feather', color: 0xc58cff },
  },
  stages: [
    {
      track: 'Talk to Elder Drip in Dewdrop Village',
      goal: { type: 'talk' },
      done: { say: 'Ah, an adventurer! Bats keep seeping up into the village at night, and I fear something below is pushing them. Thin them out for me: defeat 4 bats up in Windy Peaks.' },
    },
    {
      track: 'Defeat bats in Windy Peaks',
      goal: { type: 'kill', kind: 'bat', n: 4, zone: 'windy-peaks', turnIn: true, label: 'Bats for Elder Drip' },
      nag: 'Still a few bats to go up in Windy Peaks.',
      done: {
        say: "Just as I feared: they come from below us. That old door by the bank has been sealed since I was a drip. I've opened it. Go down to the Echo Cavern and carry the Echo Crystal back up to me.",
        flags: ['cave-open'],
      },
    },
    {
      track: 'Bring the Echo Crystal up to Elder Drip',
      goal: { type: 'deliver', relic: 'crystal' },
      relic: 'crystal',
      nag: 'The Echo Crystal is down in the Echo Cavern. Carry it back carefully: if you lose it, it reforms where you found it.',
      done: {
        say: 'The Echo Crystal... it still hums with their calls. The gate below the Echo Cavern has opened. Go deeper: bring me the Dripstone Heart.',
        flags: ['gate-echo'],
        keys: [1],
      },
    },
    {
      track: 'Bring the Dripstone Heart up to Elder Drip',
      goal: { type: 'deliver', relic: 'heart' },
      relic: 'heart',
      nag: 'The Dripstone Heart is in the Dripstone Depths. Carry it back carefully: if you lose it, it reforms where you found it.',
      done: {
        say: 'The Dripstone Heart is cold. Something drinks the warmth down there. One more gate is open. Find the Roost and bring me one of its feathers.',
        flags: ['gate-depths'],
        keys: [1],
      },
    },
    {
      track: 'Bring the Roost Feather up to Elder Drip',
      goal: { type: 'deliver', relic: 'feather' },
      relic: 'feather',
      nag: 'The Roost Feather is in Roost Hollow. Carry it back carefully: if you lose it, it reforms where you found it.',
      done: {
        say: 'This feather is far too big for any bat I know. So she is real: the Bat Matriarch. The way to her nest is open. Be careful, little drop.',
        flags: ['gate-roost'],
        keys: [1],
      },
    },
    {
      track: "Defeat the Bat Matriarch in the deepest nest",
      goal: { type: 'kill', kind: 'matriarch', n: 1, zone: 'nest' },
      summon: { boss: 'matriarch', zone: 'nest' },
      nag: "The Matriarch waits at the very bottom. Knock her out of the air: hit her with anything you can throw, roll or fly, and she'll come crashing down.",
      done: { item: { type: 'equipment', cls: 'any', slot: 'back', level: 1, name: 'Bat Wings', look: 'batWings', boosts: { jump: 25 }, effect: '+25 jump height' }, at: 'wings', xp: 200 },
    },
    {
      track: 'Return to Elder Drip',
      goal: { type: 'talk' },
      done: { say: "You did it! The village will sleep easy. Keep those wings, they suit you. And take this gold key, you've earned it.", keys: [2], xp: 300 },
    },
    { track: 'Story complete', goal: { type: 'end' } },
  ],
};
