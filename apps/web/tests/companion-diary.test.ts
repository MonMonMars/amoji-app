import { beforeEach, describe, expect, it } from 'vitest';
import {
  DIARY_CADENCE,
  DIARY_MAX_VISIBLE,
  clearCompanionDiary,
  companionDiaryTurnCount,
  diaryTemplate,
  dismissCompanionDiaryCard,
  inferDiaryMood,
  listCompanionDiaryCards,
  noteCompanionDiaryTurn,
  resetCompanionDiaryStoreForTests,
} from '../lib/companion-diary';

describe('companion diary cards (J-169)', () => {
  beforeEach(() => {
    resetCompanionDiaryStoreForTests();
  });

  it('appends on cadence only', () => {
    const id = 'mira-face';
    for (let i = 1; i < DIARY_CADENCE; i++) {
      const list = noteCompanionDiaryTurn({
        characterId: id,
        lang: 'en',
        preview: `topic ${i}`,
      });
      expect(list).toHaveLength(0);
      expect(companionDiaryTurnCount(id)).toBe(i);
    }
    const onBeat = noteCompanionDiaryTurn({
      characterId: id,
      lang: 'en',
      preview: 'our picnic plan',
      moodHints: { joy: 0.8 },
    });
    expect(onBeat).toHaveLength(1);
    expect(onBeat[0]!.text).toMatch(/picnic|smile/i);
    expect(companionDiaryTurnCount(id)).toBe(DIARY_CADENCE);
  });

  it('localizes templates and stays kid-safe (no transcript dump)', () => {
    expect(diaryTemplate('yue', 'calm', '天氣')).toMatch(/天氣/);
    expect(diaryTemplate('zh', 'joy', '散步')).toMatch(/散步/);
    expect(diaryTemplate('ja', 'sad', '雨')).toMatch(/雨/);
    expect(diaryTemplate('en', 'calm', 'stars')).not.toMatch(/\btranscript\b/i);
  });

  it('isolates per character and Reset clears only that companion', () => {
    noteCompanionDiaryTurn({ characterId: 'a', lang: 'en', preview: 'one' });
    noteCompanionDiaryTurn({ characterId: 'a', lang: 'en', preview: 'two' });
    noteCompanionDiaryTurn({ characterId: 'a', lang: 'en', preview: 'three' });
    noteCompanionDiaryTurn({ characterId: 'a', lang: 'en', preview: 'four' });
    noteCompanionDiaryTurn({ characterId: 'b', lang: 'en', preview: 'x' });
    noteCompanionDiaryTurn({ characterId: 'b', lang: 'en', preview: 'y' });
    noteCompanionDiaryTurn({ characterId: 'b', lang: 'en', preview: 'z' });
    noteCompanionDiaryTurn({ characterId: 'b', lang: 'en', preview: 'w' });
    expect(listCompanionDiaryCards('a')).toHaveLength(1);
    expect(listCompanionDiaryCards('b')).toHaveLength(1);
    clearCompanionDiary('a');
    expect(listCompanionDiaryCards('a')).toHaveLength(0);
    expect(listCompanionDiaryCards('b')).toHaveLength(1);
  });

  it('dismiss hides a card; caps visible stack', () => {
    const id = 'pixel-face';
    for (let i = 0; i < DIARY_CADENCE * (DIARY_MAX_VISIBLE + 1); i++) {
      noteCompanionDiaryTurn({
        characterId: id,
        lang: 'en',
        preview: `moment ${i}`,
        at: 1_000 + i,
      });
    }
    const visible = listCompanionDiaryCards(id);
    expect(visible.length).toBe(DIARY_MAX_VISIBLE);
    const firstId = visible[0]!.id;
    const after = dismissCompanionDiaryCard(id, firstId);
    expect(after.every((c) => c.id !== firstId)).toBe(true);
    expect(after.length).toBeLessThanOrEqual(DIARY_MAX_VISIBLE);
  });

  it('infers mood from hints', () => {
    expect(inferDiaryMood('', { joy: 0.9 })).toBe('joy');
    expect(inferDiaryMood('', { sadness: 0.9 })).toBe('sad');
    expect(inferDiaryMood('ordinary chat')).toBe('calm');
  });
});
