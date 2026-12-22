import { createGame, type Game } from '../game';
import { CHARACTER_CLASSES, characterKey, decodeCharacter, encodeCharacter, restoreCharacter, type CharacterClass } from '../game/character';
import { CLASSES } from '../game/registry';
import lucha from '../assets/inventory/lucha1.png';
import pirate from '../assets/inventory/pirate1.png';
import bee from '../assets/inventory/bee1.png';
import './characters.css';

const art = { lucha, pirate, bee };
const descriptions = {
  lucha: 'Build heat with throws, then slam enemies into the ground.',
  pirate: 'Charge your cannon, aim your shots and ride cannonballs with a skill.',
  bee: 'Place a hive and command your bees. Skill paths are in development.',
};

function element<K extends keyof HTMLElementTagNameMap>(tag: K, copy = '') {
  const node = document.createElement(tag);
  node.textContent = copy;
  return node;
}

function choice(title: string, detail: string, click: () => void, cls?: CharacterClass) {
  const b = element('button');
  b.className = 'character-choice';
  if (cls) {
    const img = element('img');
    img.src = art[cls];
    img.alt = '';
    b.append(img);
  } else {
    const plus = element('span', '+');
    plus.className = 'new-character';
    plus.setAttribute('aria-hidden', 'true');
    b.append(plus);
  }
  b.append(element('strong', title), element('small', detail));
  b.onclick = click;
  return b;
}

function autosave(game: Game, seed: number, key: string, expected: string | null) {
  const notice = element('div');
  notice.className = 'save-notice';
  notice.setAttribute('role', 'status');
  document.body.append(notice);
  let conflict = false;
  const flush = () => {
    if (conflict) return;
    const next = encodeCharacter(game, seed);
    try {
      if (localStorage.getItem(key) !== expected) {
        conflict = true;
        notice.textContent = 'This slot changed in another tab. Saving paused. Reload to choose a character.';
        return;
      }
      if (next !== expected) localStorage.setItem(key, next);
      expected = next;
      notice.textContent = '';
    } catch {
      notice.textContent = 'Your browser could not save this character. Keep this tab open to retry.';
    }
  };
  flush();
  setInterval(flush, 2000);
  addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
}

/** Campaign entry point. Practice rooms bypass the picker and storage entirely. */
export function chooseCharacter(): Promise<Game> {
  return new Promise(resolve => {
    const root = element('main');
    root.className = 'characters';
    const panel = element('section');
    const title = element('h1');
    const help = element('p');
    const cards = element('div');
    cards.className = 'character-cards';
    const actions = element('div');
    actions.className = 'character-actions';
    const status = element('p');
    status.setAttribute('role', 'status');
    const body = element('div');
    body.className = 'character-body';
    body.append(help, cards);
    const footer = element('footer');
    footer.append(actions, status);
    panel.append(title, body, footer);
    root.append(panel);
    document.body.append(root);
    const page = (heading: string, hint: string) => {
      body.prepend(help);
      title.textContent = heading;
      help.textContent = hint;
      status.textContent = '';
      cards.replaceChildren();
      actions.replaceChildren();
    };
    const action = (label: string, click: () => void) => {
      const b = element('button', label);
      b.onclick = click;
      actions.append(b);
      return b;
    };
    function enter(slot: number, cls: CharacterClass, expected: string | null) {
      if (!navigator.locks) return openSlot(slot, cls, expected);
      void navigator.locks.request(characterKey(slot), { ifAvailable: true }, async lock => {
        if (!lock) {
          status.textContent = 'This character is open in another tab. Close that tab to continue here.';
          return;
        }
        if (openSlot(slot, cls, expected)) {
          await new Promise<void>(release => addEventListener('pagehide', () => release(), { once: true }));
        }
      }).catch(() => { status.textContent = 'Could not open this slot. Please try again.'; });
    }
    function openSlot(slot: number, cls: CharacterClass, expected: string | null) {
      const key = characterKey(slot);
      try {
        if (localStorage.getItem(key) !== expected) {
          slots();
          status.textContent = 'This slot changed in another tab. Choose it again.';
          return;
        }
        const saved = expected === null ? null : decodeCharacter(expected);
        const seed = saved?.seed ?? (Date.now() >>> 0);
        const game = createGame(seed, undefined, cls);
        if (saved) restoreCharacter(game, saved);
        // Reserve a new slot before play, so a failed write leaves the picker available.
        if (!saved) {
          expected = encodeCharacter(game, seed);
          localStorage.setItem(key, expected);
        }
        autosave(game, seed, key, expected);
        root.remove();
        resolve(game);
        return true;
      } catch {
        status.textContent = 'Could not open this character. Check that this browser allows local storage.';
      }
    }
    function classes(slot: number) {
      page('Choose your class', `Slot ${slot} · This choice lasts for the life of the character.`);
      CHARACTER_CLASSES.forEach(cls => {
        const b = choice(CLASSES[cls].name, descriptions[cls], () => {
          for (const other of cards.querySelectorAll('button')) other.setAttribute('aria-pressed', String(other === b));
          start.disabled = false;
          start.textContent = 'Begin as ' + CLASSES[cls].name;
          start.onclick = () => enter(slot, cls, null);
        }, cls);
        b.setAttribute('aria-pressed', 'false');
        cards.append(b);
      });
      action('Back', slots);
      const start = action('Begin adventure', () => {});
      start.disabled = true;
      cards.querySelector('button')?.focus();
    }
    function slots() {
      page('Choose your character', 'Three adventures saved on this device. Continue from your last town.');
      footer.prepend(help);
      for (let slot = 1; slot <= 3; slot++) {
        const key = characterKey(slot);
        const group = element('div');
        cards.append(group);
        let raw: string | null;
        try { raw = localStorage.getItem(key); }
        catch {
          status.textContent = 'Allow local storage in this browser to create or continue a character.';
          return;
        }
        if (raw === null) {
          group.append(choice('New adventure', `Slot ${slot} · Empty`, () => classes(slot)));
          continue;
        }
        try {
          const s = decodeCharacter(raw);
          group.append(choice(CLASSES[s.cls].name, `Slot ${slot} · Adventurer Lv ${s.level}`, () => enter(slot, s.cls, raw), s.cls));
        } catch {
          group.append(element('strong', `Slot ${slot} · Unreadable save`));
        }
        const erase = element('button', 'Erase slot ' + slot);
        erase.className = 'erase';
        erase.onclick = () => {
          page('Erase this character?', `All progress in slot ${slot} will be permanently erased from this device.`);
          action('Keep character', slots).focus();
          action('Erase character', () => {
            try {
              if (localStorage.getItem(key) === raw) localStorage.removeItem(key);
              slots();
            } catch { status.textContent = 'Could not erase this save.'; }
          });
        };
        group.append(erase);
      }
      cards.querySelector('button')?.focus();
    }
    slots();
    // The rest of the game supports controllers, including devices with no pointer.
    let held = false;
    const poll = () => {
      if (!root.isConnected) return;
      const pad = Array.from(navigator.getGamepads?.() ?? []).find(Boolean);
      const buttons = pad?.buttons;
      const confirm = buttons?.[0]?.pressed;
      const back = buttons?.[12]?.pressed || buttons?.[14]?.pressed;
      const forward = buttons?.[13]?.pressed || buttons?.[15]?.pressed;
      if (!held && (confirm || back || forward)) {
        const list = Array.from(root.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
        const i = list.indexOf(document.activeElement as HTMLButtonElement);
        if (confirm) list[i]?.click();
        else list[(i + (back ? -1 : 1) + list.length) % list.length]?.focus();
      }
      held = !!(confirm || back || forward);
      requestAnimationFrame(poll);
    };
    requestAnimationFrame(poll);
  });
}
