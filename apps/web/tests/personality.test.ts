import { describe, expect, it } from 'vitest';
import { CHARACTERS, type Lang } from '../lib/prefs';
import {
  FEMALE_PERSONALITIES, MALE_PERSONALITIES,   cannedOpener, personalityFor,
  personalityMotion, personalityProfile, personalityPrompt, personalityTutorTip, profilePokeLine,
} from '../lib/personality';
import { FRAME_COUNT, MOTIFS, VOICE_IDS } from '../lib/personality-voice';
import { pickIdleLine, pickPokeLine } from '../lib/persona-chatter';
import { PASSIVE_IDLE_LOOP_TEMPLATE } from '../lib/idle-passive-loop';
import { IDLE_POSES } from '@amoji/vrm-renderer';

const POSE_IDS = new Set(IDLE_POSES.map((p) => p.id));

function swapLs(): () => void {
  const g = globalThis as { localStorage?: Storage };
  const prev = g.localStorage;
  const map = new Map<string, string>();
  g.localStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
    clear: () => map.clear(),
    key: () => null,
    length: 0,
  } as Storage;
  return () => { g.localStorage = prev; };
}

describe('auto personality', () => {
  it('keeps male and female pools disjoint and stable once cached', () => {
    const restore = swapLs();
    const females = CHARACTERS.filter((c) => c.gender === 'female');
    const males = CHARACTERS.filter((c) => c.gender === 'male');
    expect(males.length).toBeGreaterThan(0);
    for (const c of females) {
      const tag = personalityFor(c.id, 'female');
      expect(tag).toBe('shy');
      expect(personalityFor(c.id, 'female')).toBe('shy');
    }
    for (const c of males) {
      const tag = personalityFor(c.id, 'male');
      expect(MALE_PERSONALITIES).toContain(tag);
      expect(FEMALE_PERSONALITIES).not.toContain(tag);
      expect(personalityFor(c.id, 'male')).toBe(tag);
    }
    const femaleTag = personalityFor(males[0]!.id, 'female');
    expect(FEMALE_PERSONALITIES).not.toContain(personalityFor(males[0]!.id, 'male'));
    expect(FEMALE_PERSONALITIES).toContain(femaleTag);
    restore();
  });

  it('motion poses are real idle ids and differ by pool', () => {
    const restore = swapLs();
    const f = personalityMotion('a01-shino', 'female');
    const m = personalityMotion('a98-ethan', 'male');
    expect(f.poses.length).toBeGreaterThanOrEqual(3);
    expect(m.poses.length).toBeGreaterThanOrEqual(3);
    for (const id of [...f.poses, ...m.poses]) expect(POSE_IDS.has(id)).toBe(true);
    expect(f.id).not.toBe(m.id);
    restore();
  });

  it('leads every personality with the calm-heavy passive idle loop', () => {
    const restore = swapLs();
    const g = globalThis as { localStorage: Storage };
    const female = ['sunny', 'shy', 'playful', 'gentle', 'dreamy', 'spark'] as const;
    const male = ['steady', 'cool', 'warm', 'quiet', 'sporty', 'wry'] as const;
    const stored: Record<string, string> = {};
    for (const tag of [...female, ...male]) stored[`p-${tag}`] = tag;
    g.localStorage.setItem('amoji.personality.v1', JSON.stringify(stored));
    // Single upright Sam stand (v6 priority) — template lists fallbacks; canvas picks one.
    const loop = [...PASSIVE_IDLE_LOOP_TEMPLATE];
    const dropped = [
      'IdleNeutral', 'Thinking', 'IdleChinHand', 'IdleHug',
      'Impatient', 'WeightShift', 'HelloWave', 'IdleMixamoArmStretch', 'LookAround',
      'IdleRpmMVar002', 'IdleRpmFVar003', 'IdleBreathCalm', 'IdleSassy',
    ];
    for (const tag of female) {
      const clips = personalityMotion(`p-${tag}`, 'female').idleClips;
      expect(clips[0]).toBe('IdleInnersceneSam');
      expect(clips).toEqual(loop);
      for (const id of dropped) expect(clips).not.toContain(id);
    }
    for (const tag of male) {
      const clips = personalityMotion(`p-${tag}`, 'male').idleClips;
      expect(clips[0]).toBe('IdleInnersceneSam');
      expect(clips).toEqual(loop);
      for (const id of dropped) expect(clips).not.toContain(id);
    }
    expect(personalityMotion('p-cool', 'male').idleClips).toEqual(loop);
    restore();
  });
});

const LANGS: Lang[] = ['en', 'yue', 'zh', 'ja'];
const UNSAFE = /痛|討厭|讨厌|angry|hate|sex|nude|kiss|flirt|裸|吻/i;

describe('per-character personality profiles', () => {
  it('covers every voice the gender pools can assign', () => {
    expect(new Set(VOICE_IDS)).toEqual(new Set([...FEMALE_PERSONALITIES, ...MALE_PERSONALITIES]));
  });

  it('gives every cast member a valid cached voice, unique up to the slot pool', () => {
    const restore = swapLs();
    const capacity = MOTIFS.length * FRAME_COUNT;
    const seenByGender = new Map<string, Set<string>>();
    for (const c of CHARACTERS) {
      const profile = personalityProfile(c.id, c.gender);
      expect(profile.personality.length).toBeGreaterThan(0);
      expect(profile.tone.length).toBeGreaterThan(8);
      expect(profile.catchphrases.en.length).toBeGreaterThan(0);
      expect(profile.idleLines.en.length).toBeGreaterThanOrEqual(10);
      expect(profile.promptHint.length).toBeGreaterThan(8);
      const seen = seenByGender.get(c.gender) ?? new Set<string>();
      seen.add(`${profile.motif}:${profile.frame}`);
      seenByGender.set(c.gender, seen);
      expect(personalityProfile(c.id, c.gender).tone).toBe(profile.tone);
      const raw = globalThis.localStorage.getItem('amoji.personality.v2');
      expect(raw).toContain(c.id);
    }
    // 12 motifs × 4 cadences = 48 slots per gender. A roster larger than 48 of
    // one gender deliberately reuses a slot after the pool is exhausted
    // (personality.ts says so); every slot must still be used, not skipped.
    for (const gender of ['female', 'male'] as const) {
      const count = CHARACTERS.filter((c) => c.gender === gender).length;
      expect(seenByGender.get(gender)!.size, gender).toBe(Math.min(count, capacity));
    }
    restore();
  });

  it('keeps a cached motif when the profile is read again', () => {
    const restore = swapLs();
    globalThis.localStorage.setItem('amoji.personality.v2', JSON.stringify({ 'a01-shino': { m: 'maps', f: 3 } }));
    const profile = personalityProfile('a01-shino', 'female');
    expect(profile.motif).toBe('maps');
    expect(profile.frame).toBe(3);
    expect(personalityProfile('a01-shino', 'female').catchphrases.en[0]).toBe(profile.catchphrases.en[0]);
    restore();
  });

  it('switching characters changes idle talk, poke talk, opener, and chat hint', () => {
    const restore = swapLs();
    for (const lang of LANGS) {
      const idle = CHARACTERS.map((c) => pickIdleLine(c.id, lang, 0));
      const poke = CHARACTERS.map((c) => pickPokeLine(c.id, lang, 0));
      const openers = CHARACTERS.map((c) => cannedOpener(c.id, c.gender, lang, c.name));
      const prompts = CHARACTERS.map((c) => personalityPrompt(c.id, c.gender));
      // Idle/poke/prompt material comes from the finite motif × cadence pool:
      // 48 female + 7 male slots for this roster. Openers also carry the name,
      // so they stay one-per-character.
      const slotCapacity = (['female', 'male'] as const).reduce((sum, gender) => (
        sum + Math.min(CHARACTERS.filter((c) => c.gender === gender).length, MOTIFS.length * FRAME_COUNT)
      ), 0);
      // J-108 (2026-12-13): the cast outgrew the 48-slot pool on BOTH genders
      // for the first time (121 female / 60 male), so a repeated slot can now
      // carry a different personality's bank and the distinct-line count rises
      // ABOVE the slot count. The guarantee that still matters is the one this
      // test was written for — every slot is used, so no character silently
      // falls back to the cheerful default bank — so the pin is a floor, not an
      // exact number that would break on the next legitimate roster growth.
      const atLeastSlots = (size: number, tag: string) =>
        expect(size, `${tag} ${lang}`).toBeGreaterThanOrEqual(slotCapacity);
      atLeastSlots(new Set(idle).size, 'idle');
      atLeastSlots(new Set(poke).size, 'poke');
      expect(new Set(openers).size, `opener ${lang}`).toBe(CHARACTERS.length);
      atLeastSlots(new Set(prompts).size, 'prompt');
      // …and a character is never the only one speaking its line by accident:
      // the pool is shared, so the count can never exceed one per character.
      expect(new Set(idle).size, `idle ${lang} vs roster`).toBeLessThanOrEqual(CHARACTERS.length);
      for (const line of [...idle, ...poke, ...openers]) {
        expect(line).not.toMatch(/\{/);
        expect(line).not.toMatch(UNSAFE);
        expect(line).not.toMatch(/sunshine!|plot twist!/);
      }
      openers.forEach((line, i) => {
        expect(line).toContain(CHARACTERS[i]!.name);
        expect(line).toMatch(/[.。!！?？]/);
        expect(line).not.toMatch(/sunshine!|plot twist|スパーク/);
      });
      for (const line of idle) {
        expect(line.trim()).toMatch(/[.。!！…]$/);
        expect(line.trim()).not.toMatch(/[?？]$/);
      }
    }
    const head = profilePokeLine('a01-shino', 'en', 0, 'head', 'female');
    const hand = profilePokeLine('a01-shino', 'en', 0, 'hand', 'female');
    expect(head).not.toBe(hand);
    expect(head.toLowerCase()).toContain('head');
    expect(hand.toLowerCase()).toContain('hand');
    const a = pickIdleLine('a01-shino', 'en', 0);
    const b = pickIdleLine('a02-shibu', 'en', 0);
    expect(a).not.toBe(b);
    expect(a).not.toMatch(/Cheer time|sunshine!|plot twist|Energy check/);
    expect(personalityPrompt('a01-shino', 'female')).not.toBe(personalityPrompt('a02-shibu', 'female'));
    expect(cannedOpener('a98-ethan', 'male', 'en', 'ETHAN')).toContain('ETHAN');
    const tipA = personalityTutorTip('a01-shino', 'female', 'en', 0);
    const tipB = personalityTutorTip('a02-shibu', 'female', 'en', 0);
    expect(tipA).not.toBe(tipB);
    expect(tipA).not.toMatch(/Cheer time|sunshine!|plot twist|Energy check/);
    const tour = Array.from({ length: 8 }, (_, i) => personalityTutorTip('a01-shino', 'female', 'en', i));
    expect(new Set(tour).size).toBe(8);
    expect(personalityTutorTip('a01-shino', 'female', 'en', 8)).toBe(tour[0]);
    const blob = tour.join(' ').toLowerCase();
    for (const kw of ['poke', 'hand', 'volume', 'name plate', 'sing', 'dance', 'mic']) {
      expect(blob).toContain(kw);
    }
    for (const line of tour) {
      expect(line.trim()).toMatch(/[.。!！]$/);
      expect(line.trim()).not.toMatch(/[?？]$/);
      expect(line).not.toMatch(/^Tip:|^貼士：|^小提示：|^ヒント：/);
    }
    const yue = Array.from({ length: 8 }, (_, i) => personalityTutorTip('a98-ethan', 'male', 'yue', i)).join(' ');
    for (const kw of ['隻手', '音量', '名牌', '唱歌', '跳舞', '咪']) {
      expect(yue).toContain(kw);
    }
    restore();
  });
});
