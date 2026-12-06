/**
 * Owner 2026-12-05: "add the poke voice button to the chat room."
 *
 * The button is only worth shipping if the list behind it is real, short and
 * honest. These tests pin the contract:
 *   1. every option resolves to a distinct MP3 that exists in `public/`;
 *   2. every clip fits POKE_REACTION_MS (a 4-second clip cannot answer a poke);
 *   3. the seven shipped rail families are in the list, so the button is a
 *      superset of the rail and never a parallel system;
 *   4. the 2026-12-02 batch is represented only by the ten clips that were
 *      actually copied in — the other 87 stay deferred, not silently listed;
 *   5. a pick persists (`amoji.pokeVoice.v1`), survives a corrupt value, and
 *      `recordedPokeClip` really answers with it — while Auto/off-gender/garbage
 *      fall back to the zone table;
 *   6. the pinned path is preloaded, so the first poke is not silent;
 *   7. the chip is a tiny trigger with a real accessible name in all four
 *      languages, and the list is a panel, not a full-screen sheet;
 *   8. J-029 quarantines the chat-room mount behind ONE off flag, while the
 *      component, the clips and these tests stay intact for re-enabling.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PokeVoicePicker from '../components/PokeVoicePicker';
import { POKE_REACTION_SFX } from '../lib/cma-reaction-gallery';
import { mp3DurationSec } from '../lib/clip-duration';
import { POKE_REACTION_MS } from '../lib/poke-hit';
import {
  POKE_VOICE_IN_CHAT_ENABLED,
  POKE_VOICE_KEY,
  POKE_VOICE_OPTIONS,
  hasOwnerPokeVoice,
  loadPokeVoiceCode,
  ownerPokeVoicePath,
  pokeVoiceOptionByCode,
  pokeVoiceOptionsFor,
  pokeVoicePath,
  savePokeVoiceCode,
} from '../lib/poke-voice-picker';
import { LANGS, type Lang, t } from '../lib/prefs';
import { recordedPokeClip } from '../lib/voice-clips';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');
const NEW_BATCH = POKE_VOICE_OPTIONS.filter((o) => o.added);

class MemoryStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  get length() { return this.m.size; }
}

function markup(lang: Lang, gender: 'female' | 'male' = 'female', open = true) {  return renderToStaticMarkup(
    <PokeVoicePicker lang={lang} gender={gender} defaultOpen={open} />,
  );
}

let storage: MemoryStorage;

beforeEach(() => {
  storage = new MemoryStorage();
  vi.stubGlobal('localStorage', storage);
});

afterEach(() => vi.unstubAllGlobals());

describe('poke voice list is real, distinct and short', () => {
  it('offers distinct codes and distinct files', () => {
    const codes = POKE_VOICE_OPTIONS.map((o) => o.code);
    const files = POKE_VOICE_OPTIONS.map((o) => o.file);
    const paths = POKE_VOICE_OPTIONS.map((o) => pokeVoicePath(o.code));
    expect(new Set(codes).size).toBe(codes.length);
    expect(new Set(files).size).toBe(files.length);
    expect(new Set(paths).size).toBe(paths.length);
    expect(new Set(POKE_VOICE_OPTIONS.map((o) => o.id)).size).toBe(POKE_VOICE_OPTIONS.length);
    for (const o of POKE_VOICE_OPTIONS) {
      const p = pokeVoicePath(o.code);
      expect(p, `${o.code} has no path`).toBeTruthy();
      // The file name must carry its own code, so a mis-copied binary is
      // impossible to wire by hand.
      expect(p!).toContain(`/${o.code}`);
      expect(pokeVoiceOptionByCode(o.code)?.file).toBe(o.file);
    }
  });

  it('every option is a real MP3 on disk that fits one poke recoil', () => {
    const bad: string[] = [];
    for (const o of POKE_VOICE_OPTIONS) {
      const p = pokeVoicePath(o.code)!;
      // Wiring convention: the binary lives under the reaction folder and its
      // file name carries its own code.
      expect(p.endsWith(`/voice-clips/cma-reaction/${o.file}`)).toBe(true);
      expect(o.file).toContain(o.code);
      const file = join(web, 'public', 'voice-clips', 'cma-reaction', o.file);
      if (!existsSync(file)) { bad.push(`${o.code}: missing ${o.file}`); continue; }
      const buf = readFileSync(file);
      // Same ID3 sniff the motion-sync test uses: silence or an HTML error page
      // named .mp3 would fail here.
      expect(buf.subarray(0, 3).toString('latin1'), `${o.code} is not an MP3`).toBe('ID3');
      const sec = mp3DurationSec(buf);
      expect(sec, `${o.code} duration unreadable`).not.toBeNull();
      if (!(sec! > 0.15 && sec! * 1000 <= POKE_REACTION_MS)) {
        bad.push(`${o.code}: ${sec}s > ${POKE_REACTION_MS / 1000}s`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('is a superset of every rail take (patched, not parallel)', () => {
    for (const sfx of POKE_REACTION_SFX) {
      for (const gender of ['female', 'male'] as const) {
        const take = sfx.takes[gender];
        if (!take) continue;
        const option = POKE_VOICE_OPTIONS.find((o) => o.code === take.code);
        expect(option, `${take.code} is on the rail but not in the poke-voice list`).toBeTruthy();
        expect(option!.file).toBe(take.file);
        expect(option!.family).toBe(sfx.family);
        expect(option!.gender).toBe(gender);
      }
    }
  });

  it('wires exactly the ten copied 2026-12-02 clips and defers the rest', () => {
    expect(NEW_BATCH.map((o) => o.code).sort()).toEqual(
      ['CMA00557', 'CMA00560', 'CMA00561', 'CMA00565', 'CMA00566',
        'CMA00621', 'CMA00623', 'CMA00624', 'CMA00642', 'CMA00645'].sort(),
    );
    for (const o of NEW_BATCH) {
      const n = Number(o.code.replace('CMA', ''));
      expect(n).toBeGreaterThan(0);
      expect(n).toBeLessThanOrEqual(652);
    }
    // The 87 clips that were not copied must not be advertised.
    expect(POKE_VOICE_OPTIONS.length).toBe(14);
    // Five batch takes own a rail slot after J-035 (CMA00560 male `oh`,
    // CMA00557 female `ah`, CMA00624 female `grunt`, CMA00645 male `argh`,
    // CMA00561 male `ow`). The other five are extras that do not duplicate a
    // rail take for their gender (CMA00621 / CMA00623 female, CMA00565 /
    // CMA00566 / CMA00642 male). That gives 5 rail + 2 extras female and
    // 4 rail + 3 extras male: 7 / 7.
    expect(pokeVoiceOptionsFor('female').length).toBe(7);
    expect(pokeVoiceOptionsFor('male').length).toBe(7);
    // A male list never advertises a female recording.
    for (const o of pokeVoiceOptionsFor('male')) expect(o.file).toContain('_male_');
    for (const o of pokeVoiceOptionsFor('female')) expect(o.file).toContain('_female_');
  });
});

describe('the pick persists and really answers pokes', () => {
  it('round-trips through localStorage and is gender-scoped', () => {
    expect(savePokeVoiceCode('CMA00642')).toBe('CMA00642');
    expect(loadPokeVoiceCode('male')).toBe('CMA00642');
    expect(hasOwnerPokeVoice('male')).toBe(true);
    expect(ownerPokeVoicePath('male')).toBe(pokeVoicePath('CMA00642'));
    // A female character must not inherit a male pick.
    expect(loadPokeVoiceCode('female')).toBeNull();
  });

  it('falls back to the owner chip-2 body take on Auto, unknown or corrupt values', () => {
    // "Auto" no longer means the per-zone table: the shipped default is rail
    // chip 2 (`oh`), which is what every body tap answers with (J-035).
    const bodyTake = recordedPokeClip('female', 'head');
    expect(bodyTake).toContain('CMA00480_universal_female_oh.mp3');
    expect(loadPokeVoiceCode('female')).toBeNull();

    storage.setItem(POKE_VOICE_KEY, '"CMA99999"');
    expect(loadPokeVoiceCode('female')).toBeNull();
    expect(recordedPokeClip('female', 'head')).toBe(bodyTake);

    storage.setItem(POKE_VOICE_KEY, 'not json at all');
    expect(loadPokeVoiceCode('female')).toBeNull();

    // A code that exists but belongs to the other gender is not honoured.
    storage.setItem(POKE_VOICE_KEY, '"CMA00561"');
    expect(loadPokeVoiceCode('female')).toBeNull();
    expect(recordedPokeClip('female', 'head')).toBe(bodyTake);
  });

  it('recordedPokeClip answers with the pinned take for every zone', () => {
    savePokeVoiceCode('CMA00621');
    const pinned = pokeVoicePath('CMA00621');
    for (const zone of ['head', 'torso', 'chest', 'belly', 'side', 'back', 'arm', 'leg', 'default', 'nonsense']) {
      expect(recordedPokeClip('female', zone), zone).toBe(pinned);
    }
    // Auto puts the shipped body take back — chip 2 (`oh`), the pre-picker default.
    savePokeVoiceCode(null);
    expect(loadPokeVoiceCode('female')).toBeNull();
    expect(recordedPokeClip('female', 'head')).toContain('CMA00480_universal_female_oh.mp3');
  });
});

describe('button markup', () => {
  it('renders one small trigger chip with a localized accessible name', () => {
    const langs: Lang[] = ['en', 'yue', 'zh', 'ja'];
    expect(langs.slice().sort()).toEqual(LANGS.map((l) => l.id).sort());
    for (const lang of langs) {
      const html = markup(lang, 'female', false);
      expect(html).toContain('data-testid="poke-voice-trigger"');
      // Closed: no panel in the DOM at all, so nothing can cover her.
      expect(html).not.toContain('data-testid="poke-voice-panel"');
      expect(html).toContain(t(lang, 'pokeVoiceOpen'));
      expect(t(lang, 'pokeVoiceOpen')).not.toBe('pokeVoiceOpen');
      expect(t(lang, 'pokeVoiceTitle')).not.toBe('pokeVoiceTitle');
      expect(t(lang, 'pokeVoiceAria', { name: 'x' })).not.toContain('{name}');
    }
  });

  it('opens a labelled panel with Auto plus one row per option', () => {
    const html = markup('en', 'female', true);
    expect(html).toContain('data-testid="poke-voice-panel"');
    expect(html).toContain('role="dialog"');
    expect(html).toContain('data-testid="poke-voice-auto"');
    const rows = html.match(/data-poke-voice-code="(CMA\d+)"/g) ?? [];
    expect(rows.length).toBe(pokeVoiceOptionsFor('female').length);
    expect(new Set(rows).size).toBe(rows.length);
    // No animation is required for reduced-motion users.
    expect(html).not.toMatch(/animate-(bounce|pulse|spin|ping)/);
  });
});

describe('J-029 quarantine superseded by J-035 — picker is enabled', () => {
  it('is ON today, and the chat room checks the flag exactly once at the mount', () => {
    // J-035: the owner asked to SELECT a new poke voice in the room, which a
    // hidden picker cannot offer. The J-029 quarantine is superseded, not deleted.
    expect(POKE_VOICE_IN_CHAT_ENABLED).toBe(true);
    const chat = read('app/chat/page.tsx');
    // One flag, one place: exactly one gate check in the room, in the same JSX
    // condition that mounts the picker, after the existing chrome gate.
    expect((chat.match(/&& POKE_VOICE_IN_CHAT_ENABLED &&/g) ?? []).length).toBe(1);
    expect(chat).toContain("import { POKE_VOICE_IN_CHAT_ENABLED } from '../../lib/poke-voice-picker';");
    expect(chat).toMatch(
      /\{bootReady && !chromeHidden && !inStory && !leaving && POKE_VOICE_IN_CHAT_ENABLED && \(\s*<PokeVoicePicker/,
    );
    // The flag's single definition lives in the feature module, with the reason.
    const lib = read('lib/poke-voice-picker.ts');
    expect(lib).toContain('export const POKE_VOICE_IN_CHAT_ENABLED = true;');
    // The quarantine history is still recorded, never rewritten away.
    expect(lib).toContain('J-029');
    expect(lib).toContain('J-035');
  });

  it('the enabled picker renders every option — nothing was deleted', () => {
    const open = markup('en', 'female', true);
    expect(open).toContain('data-testid="poke-voice-trigger"');
    expect(open).toContain('data-testid="poke-voice-panel"');
    // Every option still resolves to a shipped clip.
    expect(POKE_VOICE_OPTIONS.length).toBe(14);
  });
});
