import { BANK_SIZE, bankOf } from '../game/bank';
import { KEY_RING, TIER_NAMES } from '../game/loot';
import type { MenuSpec } from './listmenu';

/** Menus the simulation can ask a client to open, by name (see the 'menu' event). */
export const MENUS: Record<string, MenuSpec> = {
  bank: {
    title: 'Bank',
    art: 'bank',

    rows: (p) => {
      const chests = bankOf(p).chests;
      const keys = p.data.keys as number[];
      const banked = p.data.bankKeys as number[];
      const carrying = !!p.data.chest;
      return [
        ...chests.map((t, i) => ({
          shelf: 0,
          model: 'chest' + t,
          label: TIER_NAMES[t] + ' chest',
          detail: 'Take out a chest, then press ↓ + F to open it on the ground.',
          action: carrying ? 'Hands full' : 'Take out',
          cmd: carrying ? undefined : 'bank:take:' + i,
        })),
        ...keys.map((t, i) => ({
          shelf: 1,
          model: 'key' + t,
          label: TIER_NAMES[t] + ' key',
          detail: 'Store this key to free a place on your ring.',
          action: 'Deposit',
          cmd: 'bank:keyIn:' + i,
        })),
        ...TIER_NAMES.map((n, t) => ({
          shelf: 2,
          model: 'key' + t,
          label: n + ' key',
          count: banked[t],
          detail: 'Stored keys are available in every town.',
          action: !banked[t] ? 'None stored' : keys.length >= KEY_RING ? 'Ring full' : 'Withdraw',
          cmd: banked[t] && keys.length < KEY_RING ? 'bank:keyOut:' + t : undefined,
        })),
      ];
    },
    shelves: (p) => ['Chests  ' + bankOf(p).chests.length + ' / ' + BANK_SIZE, 'Key ring  ' + p.data.keys.length + ' / ' + KEY_RING, 'Stored keys'],
  },
};
