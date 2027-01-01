// J-236 — per-character story settings, all from Japan, city-born, adults
// over 19, and a positive / encouraging / caring tone injected into every
// LLM prompt lane. Owner (Pixel, Designer, 2027-01-01): "give each character
// a story setting, personality, characteristic, age, all from japan, all over
// age 19, city born , etc.  all kind of setting and make the LLM answer based
// on these settings.  make all of them positive thought and encouraging.
// bring happeness to the user and caring".
import { describe, expect, it } from 'vitest';
import { ALL_CHARACTERS, CHARACTERS } from '../lib/prefs';
import { adultProfileFor } from '../lib/adult-character-profiles';
import {
  CHARACTER_DOSSIER_COUNT,
  JAPAN_CITY_NAMES,
  POSITIVE_CARING_TONE_PROMPT,
  characterDossierBlock,
  characterDossierFor,
  characterPromptBlock,
  characterSettingsPrompt,
  listCharacterDossiers,
  promptHasCharacterSettings,
} from '../lib/character-settings';
import { edgeCastRoster, edgeCastVoice } from '../lib/edge-cast';
import { replySpeechLang } from '../lib/reply-speech-lang';
import { resolveVoiceLockIdentity } from '../lib/voice-lock';
import { buildChatSystemPrompt } from '../lib/client-chat';
import {
  BASE_SYSTEM,
  FAST_BASE_SYSTEM,
  MID_BASE_SYSTEM,
  buildFastChatSystemPrompt,
  buildMidChatSystemPrompt,
} from '../lib/llm';

const dossiers = listCharacterDossiers();
const rosterIds = ALL_CHARACTERS.map((c) => c.id);

describe('J-236 character settings — full cast coverage', () => {
  it('covers every playable character exactly once (no duplicate or missing ids)', () => {
    expect(CHARACTER_DOSSIER_COUNT).toBe(ALL_CHARACTERS.length);
    expect(dossiers.length).toBe(ALL_CHARACTERS.length);
    const ids = dossiers.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual([...rosterIds].sort());
    for (const id of rosterIds) {
      expect(characterDossierFor(id), `missing dossier for ${id}`).not.toBeNull();
    }
    // Edge-cast ids are the same characters, not a separate roster.
    const edgeIds = edgeCastRoster().map((c) => c.id);
    expect([...edgeIds].sort()).toEqual([...CHARACTERS.map((c) => c.id)].sort());
  });

  it('gives every character a complete, non-empty dossier', () => {
    for (const d of dossiers) {
      expect(d.name.trim().length, d.id).toBeGreaterThan(0);
      expect(d.storySetting.trim().length, d.id).toBeGreaterThan(40);
      expect(d.personality.trim().length, d.id).toBeGreaterThan(20);
      expect(d.dailyLife.trim().length, d.id).toBeGreaterThan(20);
      expect(d.characteristics.length, d.id).toBeGreaterThanOrEqual(3);
      for (const c of d.characteristics) expect(c.trim().length, d.id).toBeGreaterThan(0);
      expect(d.favoriteThings.length, d.id).toBeGreaterThanOrEqual(3);
      expect(d.storySetting, d.id).toContain(d.birthCity);
      expect(d.storySetting, d.id).toContain('Japan');
    }
  });

  it('all characters are adults clearly over 19 (20–32, no minors)', () => {
    for (const d of dossiers) {
      expect(Number.isInteger(d.age), d.id).toBe(true);
      expect(d.age, d.id).toBeGreaterThanOrEqual(20);
      expect(d.age, d.id).toBeGreaterThan(19);
      expect(d.age, d.id).toBeLessThanOrEqual(32);
    }
    expect(Math.min(...dossiers.map((d) => d.age))).toBeGreaterThan(19);
    expect(dossiers.every((d) => d.age > 19)).toBe(true);
  });

  it('every character is from Japan and city-born in a Japanese city', () => {
    expect(JAPAN_CITY_NAMES.length).toBeGreaterThanOrEqual(20);
    const allowed = new Set(JAPAN_CITY_NAMES);
    for (const d of dossiers) {
      expect(d.origin, d.id).toBe('Japan');
      expect(d.cityBorn, d.id).toBe(true);
      expect(allowed.has(d.birthCity), `${d.id} city ${d.birthCity}`).toBe(true);
    }
    // Rich variation — "all kind of setting".
    expect(new Set(dossiers.map((d) => d.birthCity)).size).toBeGreaterThanOrEqual(15);
    expect(new Set(dossiers.map((d) => d.storySetting)).size).toBeGreaterThanOrEqual(30);
    expect(new Set(dossiers.map((d) => d.personality)).size).toBeGreaterThanOrEqual(10);
  });

  it('keeps the J-183 adult profile card consistent with the dossier', () => {
    for (const d of dossiers) {
      const p = adultProfileFor(d.id);
      expect(p, d.id).not.toBeNull();
      expect(p!.age, d.id).toBe(d.age);
      expect(p!.birthplace.en, d.id).toBe(d.birthCity);
      expect(p!.personality.en.trim().length, d.id).toBeGreaterThan(10);
      const nonJapan = ['Hong Kong', 'Taipei', 'Singapore', 'Vancouver', 'Melbourne'];
      expect(nonJapan, d.id).not.toContain(p!.birthplace.en);
    }
  });

  it('reconciles non-Japanese production labels honestly while keeping ids', () => {
    const victoria = characterDossierFor('a17-victoria-rubin');
    expect(victoria).not.toBeNull();
    expect(victoria!.identityNote ?? '').toMatch(/production label/i);
    expect(victoria!.identityNote ?? '').toMatch(/Japan/);
    for (const special of ['pixel-face', 'mira-face']) {
      const d = characterDossierFor(special);
      expect(d, special).not.toBeNull();
      expect(d!.origin).toBe('Japan');
      expect(d!.cityBorn).toBe(true);
      expect(d!.identityNote ?? '').toMatch(/Japan/);
    }
    for (const stageId of ['a17-victoria-rubin', 'a77-sasha', 'a343-msmiami']) {
      const d = characterDossierFor(stageId);
      expect(d, stageId).not.toBeNull();
      expect(d!.id).toBe(stageId);
      expect(d!.origin).toBe('Japan');
      expect(d!.cityBorn).toBe(true);
      expect(d!.identityNote ?? '').toMatch(/production label/i);
      expect(d!.identityNote ?? '').toMatch(/Japan/);
    }
    const shino = characterDossierFor('a01-shino');
    expect(shino).not.toBeNull();
    expect(shino!.origin).toBe('Japan');
    expect(shino!.cityBorn).toBe(true);
  });
});

describe('J-236 prompt injection + positive caring tone', () => {
  const sample = characterDossierFor('a01-shino')!;
  const other = dossiers.find((d) => d.id !== 'a01-shino')!;

  it('defines a testable positive / encouraging / caring tone directive', () => {
    expect(POSITIVE_CARING_TONE_PROMPT).toMatch(/positive/i);
    expect(POSITIVE_CARING_TONE_PROMPT).toMatch(/encourag/i);
    expect(POSITIVE_CARING_TONE_PROMPT).toMatch(/caring/i);
    expect(POSITIVE_CARING_TONE_PROMPT).toMatch(/happiness/i);
    expect(POSITIVE_CARING_TONE_PROMPT).toMatch(/harsh|negative|discourag/i);
    expect(POSITIVE_CARING_TONE_PROMPT).toMatch(/boundaries/i);
    expect(POSITIVE_CARING_TONE_PROMPT).toMatch(/never invent harmful/i);
    expect(POSITIVE_CARING_TONE_PROMPT).toMatch(/AI companion/i);
  });

  it('carries the tone directive in every base prompt (full, FAST, MID) and dossier prompts', () => {
    expect(BASE_SYSTEM).toContain(POSITIVE_CARING_TONE_PROMPT);
    expect(FAST_BASE_SYSTEM).toContain(POSITIVE_CARING_TONE_PROMPT);
    expect(MID_BASE_SYSTEM).toContain(POSITIVE_CARING_TONE_PROMPT);
    const block = characterDossierBlock(sample.id);
    expect(block).toContain(sample.storySetting);
    const full = characterSettingsPrompt(sample.id);
    expect(full).toContain(block);
    expect(full).toContain(POSITIVE_CARING_TONE_PROMPT);
    expect(promptHasCharacterSettings(full)).toBe(true);
  });

  it('injects the selected character dossier into FAST, MID and full chat prompts', () => {
    const fast = buildFastChatSystemPrompt({
      language: 'yue',
      persona: 'You are Shino, a warm friend.',
      characterId: sample.id,
    });
    const mid = buildMidChatSystemPrompt({
      language: 'yue',
      persona: 'You are Shino, a warm friend.',
      characterId: sample.id,
    });
    const full = buildChatSystemPrompt({
      language: 'yue',
      persona: 'You are Shino, a warm friend.',
      characterId: sample.id,
    });
    for (const prompt of [fast, mid, full]) {
      expect(prompt).toContain('CHARACTER SETTINGS (canonical');
      expect(prompt).toContain(sample.name);
      expect(prompt).toContain(`Age: ${sample.age}`);
      expect(prompt).toContain('Origin: Japan');
      expect(prompt).toContain(sample.birthCity);
      expect(prompt).toContain(sample.storySetting);
      expect(prompt).toContain(sample.personality);
      expect(prompt).toContain(sample.characteristics[0]);
      expect(prompt).toContain(POSITIVE_CARING_TONE_PROMPT);
      expect(prompt).toMatch(/encouraging/i);
      expect(prompt).toMatch(/caring/i);
    }
  });

  it('switches the injected dossier when a different character is selected', () => {
    const a = buildFastChatSystemPrompt({ language: 'en', characterId: sample.id });
    const b = buildFastChatSystemPrompt({ language: 'en', characterId: other.id });
    expect(a).toContain(sample.name);
    expect(b).toContain(other.name);
    expect(a).toContain(sample.storySetting);
    expect(b).toContain(other.storySetting);
    if (sample.storySetting !== other.storySetting) {
      expect(b).not.toContain(sample.storySetting);
    }
  });

  it('does not double-inject when persona already carries the dossier', () => {
    const persona = `You are ${sample.name}.\n${characterDossierBlock(sample.id)}`;
    const once = characterPromptBlock(sample.id, 'en', persona);
    expect(once).not.toContain('CHARACTER SETTINGS (canonical');
    expect(promptHasCharacterSettings(persona)).toBe(true);
    const prompt = buildFastChatSystemPrompt({ language: 'en', persona, characterId: sample.id });
    expect(prompt.split('CHARACTER SETTINGS (canonical').length - 1).toBe(1);
    expect(once).toContain('ADULT PROFILE:'); // profile block still added once, separately
  });

  it('test-sanity: promptHasCharacterSettings is false on plain persona', () => {
    expect(promptHasCharacterSettings('You are Shino.')).toBe(false);
    expect(promptHasCharacterSettings(undefined)).toBe(false);
  });
});

describe('J-236 locks J-213 voice identity and J-226 script language', () => {
  it('keeps one-character-one-voice deterministic for every VRM character', () => {
    expect(CHARACTERS.length).toBe(175);
    for (const c of CHARACTERS) {
      const ja1 = resolveVoiceLockIdentity(c.id, 'ja', null);
      const ja2 = resolveVoiceLockIdentity(c.id, 'ja', null);
      expect(ja1.speakerKey, c.id).toBe(ja2.speakerKey);
      expect(ja1.edgeVoiceId, c.id).toBeTruthy();
      expect(edgeCastVoice(c.id, 'ja'), c.id).not.toBeNull();
      expect(edgeCastVoice(c.id, 'yue'), c.id).not.toBeNull();
    }
  });

  it('keeps J-226 script-language routing unchanged', () => {
    expect(replySpeechLang('はじめまして、よろしくお願いします。', 'yue')).toBe('ja');
    expect(replySpeechLang('Hello there!', 'yue')).toBe('yue');
    expect(replySpeechLang('你好呀', 'zh')).toBe('zh');
    expect(replySpeechLang('anything', 'ja')).toBe('ja');
  });

  it('adds settings without altering any character id or display name mapping', () => {
    for (const c of ALL_CHARACTERS) {
      const d = characterDossierFor(c.id)!;
      expect(d.id).toBe(c.id);
      expect(d.name.length).toBeGreaterThan(0);
    }
  });
});
