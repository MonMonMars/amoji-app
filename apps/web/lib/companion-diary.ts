// Companion diary cards (J-169 / Animates research ship 4).
//
// Character-perspective notes shown in-app after a cadence of assistant turns —
// not a transcript dump. Deterministic templates (offline-safe, testable).
// Persist per character; Reset clears that companion only.

import type { Lang } from './prefs';

const KEY = 'amoji.companionDiary.v1';
/** Append one card every N completed assistant turns for that companion. */
export const DIARY_CADENCE = 4;
/** Keep at most this many visible (non-dismissed) cards in chrome. */
export const DIARY_MAX_VISIBLE = 3;

export type DiaryMood = 'joy' | 'sad' | 'calm';

export interface CompanionDiaryCard {
  id: string;
  text: string;
  at: number;
  mood: DiaryMood;
  dismissed?: boolean;
}

interface CharacterDiary {
  turnCount: number;
  cards: CompanionDiaryCard[];
}

type Store = Record<string, CharacterDiary>;

let memoryStore: Store = {};

function readStore(): Store {
  if (typeof localStorage === 'undefined') return { ...memoryStore };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...memoryStore };
    const parsed = JSON.parse(raw) as Store;
    return parsed && typeof parsed === 'object' ? { ...parsed } : { ...memoryStore };
  } catch {
    return { ...memoryStore };
  }
}

function writeStore(store: Store): void {
  memoryStore = { ...store };
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch { /* quota */ }
}

function emptyDiary(): CharacterDiary {
  return { turnCount: 0, cards: [] };
}

function getDiary(characterId: string): CharacterDiary {
  const id = characterId.trim();
  if (!id) return emptyDiary();
  const hit = readStore()[id];
  if (!hit || typeof hit.turnCount !== 'number' || !Array.isArray(hit.cards)) {
    return emptyDiary();
  }
  return {
    turnCount: hit.turnCount,
    cards: hit.cards.filter((c) => c && typeof c.id === 'string' && typeof c.text === 'string'),
  };
}

function setDiary(characterId: string, diary: CharacterDiary): void {
  const id = characterId.trim();
  if (!id) return;
  const store = readStore();
  store[id] = diary;
  writeStore(store);
}

/** Test helper — wipe both layers. */
export function resetCompanionDiaryStoreForTests(): void {
  memoryStore = {};
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(KEY);
  } catch { /* ignore */ }
}

export function inferDiaryMood(preview: string, hints?: Record<string, number>): DiaryMood {
  const joy = hints?.joy ?? 0;
  const sad = hints?.sadness ?? 0;
  if (joy >= 0.55 && joy >= sad) return 'joy';
  if (sad >= 0.55) return 'sad';
  const t = preview.toLowerCase();
  if (/happy|開心|高兴|楽しい|yay|excited|興奮/.test(t)) return 'joy';
  if (/sad|難過|伤心|傷心|悲しい|cry|唔開心/.test(t)) return 'sad';
  return 'calm';
}

function clipTopic(preview: string): string {
  return preview.trim().replace(/\s+/g, ' ').slice(0, 36);
}

/** Kid-safe character-perspective blurb — never a raw transcript. */
export function diaryTemplate(lang: Lang, mood: DiaryMood, topic: string): string {
  const u = clipTopic(topic) || '…';
  switch (lang) {
    case 'yue':
      if (mood === 'joy') return `今日同你傾「${u}」，我心裏面笑咗好耐。`;
      if (mood === 'sad') return `聽你講「${u}」，我想靜靜陪住你一陣。`;
      return `我將「${u}」寫低咗，想記住同你一齊嘅感覺。`;
    case 'zh':
      if (mood === 'joy') return `今天聊到「${u}」，我心里偷偷开心了好久。`;
      if (mood === 'sad') return `听你说「${u}」，我想安静陪你一下。`;
      return `我把「${u}」记下来了，想留住和你在一起的感觉。`;
    case 'ja':
      if (mood === 'joy') return `「${u}」の話、なんだかとても嬉しかったな。`;
      if (mood === 'sad') return `「${u}」のこと、そっとそばにいさせてね。`;
      return `「${u}」を日記に書いたよ。一緒にいた気持ち、残したい。`;
    default:
      if (mood === 'joy') return `Thinking about "${u}" with you made me smile for a while.`;
      if (mood === 'sad') return `Hearing "${u}" — I want to sit quietly with you for a bit.`;
      return `I wrote down "${u}" — keeping the feeling of being with you.`;
  }
}

export function listCompanionDiaryCards(characterId: string): CompanionDiaryCard[] {
  const diary = getDiary(characterId);
  return diary.cards
    .filter((c) => !c.dismissed)
    .sort((a, b) => b.at - a.at)
    .slice(0, DIARY_MAX_VISIBLE);
}

export function dismissCompanionDiaryCard(characterId: string, cardId: string): CompanionDiaryCard[] {
  const diary = getDiary(characterId);
  diary.cards = diary.cards.map((c) => (c.id === cardId ? { ...c, dismissed: true } : c));
  setDiary(characterId, diary);
  return listCompanionDiaryCards(characterId);
}

/** Reset = clear this companion’s diary only. */
export function clearCompanionDiary(characterId: string): void {
  const id = characterId.trim();
  if (!id) return;
  const store = readStore();
  if (!(id in store)) return;
  delete store[id];
  writeStore(store);
}

/**
 * Count an assistant turn; every DIARY_CADENCE turns append one card.
 * Returns the new visible list (may be unchanged when off-cadence).
 */
export function noteCompanionDiaryTurn(input: {
  characterId: string;
  lang: Lang;
  preview: string;
  moodHints?: Record<string, number>;
  at?: number;
}): CompanionDiaryCard[] {
  const id = input.characterId.trim();
  if (!id) return [];
  const diary = getDiary(id);
  diary.turnCount += 1;
  if (diary.turnCount % DIARY_CADENCE === 0) {
    const mood = inferDiaryMood(input.preview, input.moodHints);
    const text = diaryTemplate(input.lang, mood, input.preview);
    const card: CompanionDiaryCard = {
      id: `d-${input.at ?? Date.now()}-${diary.turnCount}`,
      text,
      at: input.at ?? Date.now(),
      mood,
    };
    diary.cards.push(card);
    // Bound stored history; dismissed + old fall away.
    if (diary.cards.length > 24) diary.cards = diary.cards.slice(-24);
  }
  setDiary(id, diary);
  return listCompanionDiaryCards(id);
}

export function companionDiaryTurnCount(characterId: string): number {
  return getDiary(characterId).turnCount;
}
