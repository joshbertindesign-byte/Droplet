import { BANK_SIZE, bankOf } from '../game/bank';
import { KEY_RING, TIER_NAMES } from '../game/loot';
import type { MenuSpec } from './listmenu';

/** Menus the simulation can ask a client to open, by name (see the 'menu' event). */
export const MENUS: Record<string, MenuSpec> = {
  bank: {
    title: 'Bank',
    art: 'bank',
    note: 'The same bank in every town.',
    rows: (p) => {
      const chests = bankOf(p).chests;
      const keys = p.data.keys as number[];
      const banked = p.data.bankKeys as number[];
      const carrying = !!p.data.chest;
      return [
        { heading: true, label: `Chests (${chests.length}/${BANK_SIZE}): taken out onto the ground, open with ↓+F` },
        ...(chests.length
          ? chests.map((t, i) => ({ label: `${TIER_NAMES[t]} chest`, action: carrying ? 'hands full' : 'take out', cmd: carrying ? undefined : `bank:take:${i}` }))
          : [{ label: 'none yet: carry chests here and press F', action: '' }]),
        { heading: true, label: `Key ring (${keys.length}/${KEY_RING})` },
        ...(keys.length ? keys.map((t, i) => ({ label: `${TIER_NAMES[t]} key`, action: 'to the bank', cmd: `bank:keyIn:${i}` })) : [{ label: 'empty', action: '' }]),
        { heading: true, label: 'Keys in the bank' },
        ...TIER_NAMES.map((n, t) => ({
          label: `${n} keys: ${banked[t]}`,
          action: banked[t] ? (keys.length < KEY_RING ? 'onto the ring' : 'ring full') : '',
          cmd: banked[t] && keys.length < KEY_RING ? `bank:keyOut:${t}` : undefined,
        })),
      ];
    },
  },
};
