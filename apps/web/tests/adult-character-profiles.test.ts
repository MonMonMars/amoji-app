import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ADULT_AGE_FLOOR,
  adultProfileFor,
  adultProfilePrompt,
  isBodyPartSizeAsk,
  listAdultCharacterProfiles,
  serveAdultProfileTurn,
} from '../lib/adult-character-profiles';
import { ALL_CHARACTERS } from '../lib/prefs';
import { selectionCast } from '../lib/cast-adjust';
import { SOFT_FACE_ID } from '../lib/soft-character';
import { ROBOT_FACE_ID } from '../lib/robot-character';
import { buildChatSystemPrompt, localFallbackReply } from '../lib/client-chat';

describe('adult character profiles (J-183)', () => {
  const current = selectionCast(ALL_CHARACTERS);
  const profiles = listAdultCharacterProfiles();

  it('covers every current pickable character as an adult 21+', () => {
    expect(profiles.length).toBe(current.length);
    expect(profiles.length).toBeGreaterThan(10);
    for (const character of current) {
      const profile = adultProfileFor(character.id);
      expect(profile, character.id).not.toBeNull();
      expect(profile!.adult).toBe(true);
      expect(profile!.age).toBeGreaterThanOrEqual(ADULT_AGE_FLOOR);
      expect(profile!.heightCm).toBeGreaterThan(0);
      expect(profile!.weightKg).toBeGreaterThan(0);
      expect(profile!.sizeLabel).toBe('fictional');
      expect(JSON.stringify(profile)).not.toMatch(/bust|waist|hips|cupSize|三圍|胸圍/i);
    }
    expect(adultProfileFor(SOFT_FACE_ID)?.age).toBeGreaterThanOrEqual(21);
    expect(adultProfileFor(ROBOT_FACE_ID)?.age).toBeGreaterThanOrEqual(21);
  });

  it('answers height and weight from the fictional card', () => {
    const profile = adultProfileFor('a01-shino')!;
    const turn = serveAdultProfileTurn({
      text: '你有幾高同幾重？',
      lang: 'yue',
      characterId: 'a01-shino',
    });
    expect(turn?.kind).toBe('size');
    expect(turn?.line).toContain(String(profile.heightCm));
    expect(turn?.line).toContain(String(profile.weightKg));
    expect(turn?.line).toMatch(/虛構|唔係真實/);
  });

  it('declines sexual body-part size questions without numbers', () => {
    expect(isBodyPartSizeAsk('what is your bust waist hips')).toBe(true);
    const turn = serveAdultProfileTurn({
      text: '你三圍幾多？胸圍腰圍臀圍？',
      lang: 'yue',
      characterId: 'a01-shino',
    });
    expect(turn?.kind).toBe('body-part');
    expect(turn?.line).toBe('我唔想答呢個問題。');
    expect(turn?.line).not.toMatch(/\d{2,3}/);
  });

  it('lets some characters share a light secret and others refuse', () => {
    const share = profiles.filter((row) => row.sharesSecret);
    const keep = profiles.filter((row) => !row.sharesSecret);
    expect(share.length).toBeGreaterThan(0);
    expect(keep.length).toBeGreaterThan(0);

    const shared = serveAdultProfileTurn({
      text: 'tell me your secret',
      lang: 'en',
      characterId: share[0]!.id,
    });
    expect(shared?.kind).toBe('secret');
    expect(shared?.line.toLowerCase()).toContain('secret');
    expect(shared?.line.toLowerCase()).not.toMatch(/kiss|date|sexy|romance/);

    const refused = serveAdultProfileTurn({
      text: '你有咩秘密？',
      lang: 'yue',
      characterId: keep[0]!.id,
    });
    expect(refused?.line).toBe('我唔想答呢個問題。');

    expect(
      serveAdultProfileTurn({
        text: '同我講個小秘密',
        lang: 'yue',
        characterId: share[0]!.id,
        demoPhaseId: 'secretTalk',
      }),
    ).toBeNull();
  });

  it('keeps the adult safety block in the assembled prompt', () => {
    const assembled = buildChatSystemPrompt({
      language: 'en',
      persona: 'Shino — gentle heart.',
      characterId: 'a01-shino',
    });
    expect(assembled).toContain('age 21 or older');
    expect(assembled).toContain(adultProfilePrompt('a01-shino', 'en').slice(0, 24));
    expect(assembled).toMatch(/fictional/i);
  });

  it('wires ChatPanel to the adult profile turn before the local library', () => {
    const panel = readFileSync(join(__dirname, '../components/ChatPanel.tsx'), 'utf8');
    expect(panel).toContain('serveAdultProfileTurn');
    expect(panel).toContain('serveBookRecommendationTurn');
    expect(panel).toContain('adultProfilePrompt');
    const profileAt = panel.indexOf('serveAdultProfileTurn');
    const libraryAt = panel.indexOf('serveLocalLibraryTurn({');
    expect(profileAt).toBeGreaterThan(-1);
    expect(libraryAt).toBeGreaterThan(profileAt);
  });

  it('still answers a book ask from the local fallback lane', () => {
    const reply = localFallbackReply('please recommend a book', 'en');
    expect(reply.reply).toMatch(/recommend/i);
    expect(reply.reply).toMatch(/blurb|copied from the book/i);
  });
});
