/**
 * Owner 2026-12-05: "add the poke voice button to the chat room."
 *
 * The button is only worth shipping if the list behind it is real, short and
 * honest. These tests pin the contract:
 *   1. every option resolves to a distinct MP3 that exists in `public/`;
 *   2. every clip fits POKE_REACTION_MS (a 4-second clip cannot answer a poke);
 *   3. the seven shipped rail families are in the list, so the button is a
 *      superset of the rail and never a parallel system;
 *   4. the 2026-12-02 batch is represented only by the nine clips that are
 *      actually copied in — the other 88 stay deferred, not silently listed;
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

  it('wires the rail takes from the 2026-12-02 batch and defers the rest', () => {
    // CMA00624 (`grunt`) was removed with rail chip 9 on 2026-12-06; the MP3
    // stays on disk but is no longer advertised anywhere.
    // 2026-12-07 (J-052): catalog-only extras (CMA00621 / CMA00565 / CMA00642)
    // are no longer pickable body voices — a body voice is a NUMBERED rail
    // take, so `recordedPokeClip` can never resolve outside POKE_REACTION_SFX.
    // 2026-12-13 (J-135): CMA00566 and CMA00623 left with the deleted `ouch`
    // chip (#8) and CMA00645 with the deleted `argh` chip (#6).
    expect(NEW_BATCH.map((o) => o.code).sort()).toEqual(
      ['CMA00557', 'CMA00560', 'CMA00561'].sort(),
    );
    for (const o of NEW_BATCH) {
      const n = Number(o.code.replace('CMA', ''));
      expect(n).toBeGreaterThan(0);
      expect(n).toBeLessThanOrEqual(652);
    }
    // The 88 clips that were not copied must not be advertised.
    // 2026-12-07: chip 13 (`smile`) was deleted. 2026-12-13: four more chips
    // (#3/#6/#8/#10) were pruned and four library voices appended.
    expect(POKE_VOICE_OPTIONS.length).toBe(14);
    // 10 female / 4 male takes (`hey` is male-only); the picker adds nothing
    // outside the numbered rail (J-052).
    expect(pokeVoiceOptionsFor('female').length).toBe(10);
    expect(pokeVoiceOptionsFor('male').length).toBe(4);
    // A male list never advertises a female recording.
    for (const o of pokeVoiceOptionsFor('male')) expect(o.file).toContain('_male_');
    for (const o of pokeVoiceOptionsFor('female')) expect(o.file).toContain('_female_');
  });
});

describe('chip 13 is deleted and every row carries its rail number', () => {
  it('never offers the deleted smile / CMA00354 option', () => {
    expect(POKE_VOICE_OPTIONS.some((o) => o.code === 'CMA00354')).toBe(false);
    expect(POKE_VOICE_OPTIONS.some((o) => o.file === 'CMA00354_universal_female_ouch_smile.mp3')).toBe(false);
    expect(POKE_VOICE_OPTIONS.some((o) => o.family === ('smile' as never))).toBe(false);
  });

  it('stamps his rail numbers (2/4/5/7/9/11/12 + 13…15) on the panel rows', () => {
    const html = markup('en', 'female', true);
    for (const n of [2, 4, 5, 7, 9, 11, 12, 13, 14, 15]) {
      expect(html, `panel number ${n}`).toContain(`data-poke-voice-number="${n}"`);
      expect(html, `panel badge ${n}`).toContain(`data-poke-voice-number-badge="${n}"`);
      expect(html, `panel aria ${n}`).toMatch(new RegExp(`aria-label="#${n} `));
    }
    // Every option is a numbered rail chip; there is no unnumbered take the
    // panel could show without a number the owner can name (J-052).
    expect(pokeVoiceOptionsFor('female').every((o) => typeof o.n === 'number')).toBe(true);
    // A deleted chip's number is never painted here.
    for (const n of [1, 3, 6, 8, 10, 16]) {
      expect(html, `retired panel number ${n}`).not.toContain(`data-poke-voice-number="${n}"`);
    }
  });

  it('a stale pin to the deleted chip fails closed onto chip 2 (`oh`)', () => {
    storage.setItem(POKE_VOICE_KEY, '"CMA00354"');
    expect(loadPokeVoiceCode('female')).toBeNull();
    expect(ownerPokeVoicePath('female')).toBeNull();
    for (const zone of ['head', 'chest', 'arm', 'torso', 'default']) {
      expect(recordedPokeClip('female', zone), zone).toContain('CMA00480_universal_female_oh.mp3');
    }
  });
});

describe('the pick persists and really answers pokes', () => {
  it('round-trips through localStorage and is gender-scoped', () => {
    // J-135: CMA00645 (`argh` male) is gone, so the live male take used here is
    // `what` (CMA00550).
    expect(savePokeVoiceCode('CMA00550')).toBe('CMA00550');
    expect(loadPokeVoiceCode('male')).toBe('CMA00550');
    expect(hasOwnerPokeVoice('male')).toBe(true);
    expect(ownerPokeVoicePath('male')).toBe(pokeVoicePath('CMA00550'));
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

  it('pins the picker choice per gender and the pin answers a BODY poke', () => {
    // Resolution 2026-12-06 (merge with the build repair): main restored the
    // `ownerPokeVoicePath` branch in `recordedPokeClip` that #713 had dropped,
    // so a pinned take answers a body poke for its own gender. That repair is
    // authoritative; later rounds only change which chips exist and which takes
    // they carry, never whether a pin is honoured.
    // J-135: `huh` (CMA00496) was deleted, so pin the kept `gasp` (#2) instead.
    savePokeVoiceCode('CMA00483');
    expect(loadPokeVoiceCode('female')).toBe('CMA00483');
    expect(ownerPokeVoicePath('female')).toBe(pokeVoicePath('CMA00483'));
    for (const zone of ['head', 'torso', 'chest', 'belly', 'side', 'back', 'arm', 'leg', 'default', 'nonsense']) {
      expect(recordedPokeClip('female', zone), zone).toContain('CMA00483_universal_female_gasp.mp3');
    }
    // Auto clears the pin; the body falls back to the `oh` default.
    savePokeVoiceCode(null);
    expect(loadPokeVoiceCode('female')).toBeNull();
    expect(ownerPokeVoicePath('female')).toBeNull();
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

describe('J-029 quarantine superseded — the rail is the in-room surface', () => {
  it('is ON today; the room selects through the numbered right rail', () => {
    // J-035 superseded J-029's hidden picker. On this branch the in-room
    // selection surface is the numbered right rail (10 chips), not the
    // optional `PokeVoicePicker` overlay, which is intentionally not mounted
    // on the chat page while the rail owns the corner. The flag and component
    // stay compiled and tested so the overlay can return without a rewrite.
    expect(POKE_VOICE_IN_CHAT_ENABLED).toBe(true);
    const chat = read('app/chat/page.tsx');
    expect(chat).toContain('<ChatIdlePokeRails');
    expect(chat).toContain('onPokeVoice={(variant) => playPokeRailSfx');
    expect(chat).toContain('gender={rosterGender(character.id)}');
    // 2026-12-06 merge with the build repair: main had already restored the
    // J-035 `PokeVoicePicker` chip while reconciling #712/#713, and that repair
    // is authoritative. So both surfaces exist — the numbered rail and the
    // small overlay chip — and round 2 removes neither.
    expect(chat).toContain('<PokeVoicePicker');
    // The flag's single definition lives in the feature module, with the reason.
    const lib = read('lib/poke-voice-picker.ts');
    expect(lib).toContain('export const POKE_VOICE_IN_CHAT_ENABLED = true;');
    // The quarantine history is still recorded, never rewritten away.
    expect(lib).toContain('J-029');
    expect(lib).toContain('J-035');
  });

  it('the enabled picker renders every option — nothing else was deleted', () => {
    const open = markup('en', 'female', true);
    expect(open).toContain('data-testid="poke-voice-trigger"');
    expect(open).toContain('data-testid="poke-voice-panel"');
    // Every option still resolves to a shipped clip: 14 takes over 11 chips
    // after the 2026-12-13 prune (J-135).
    expect(POKE_VOICE_OPTIONS.length).toBe(14);
  });
});
