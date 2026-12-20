// Local-first talking-phase replies. Owner 2026-12-20: joke / tip / fact /
// poem / eat / piano / violin / jog and typed library asks should answer from
// a local library in the selected language, at the length the user named.

import {
  companionLibraryIdForAsk,
  pickCompanionLibraryLine,
  type CompanionLibraryId,
} from './companion-libraries';
import { nextLibraryJoke } from './joke-deck';
import type { MoveKind } from './moves';

export type LocalLibraryTurn = {
  line: string;
  hints: Record<string, number>;
  move?: MoveKind;
  library: CompanionLibraryId;
};

const HINTS: Record<CompanionLibraryId, Record<string, number>> = {
  joke: { joy: 0.78 },
  tip: { contentment: 0.5, joy: 0.28 },
  funFact: { surprise: 0.35, joy: 0.4 },
  funScience: { surprise: 0.32, contentment: 0.4 },
  poem: { contentment: 0.62, love: 0.28 },
  personalTalk: { love: 0.45, contentment: 0.5 },
  secretTalk: { joy: 0.42, contentment: 0.48 },
  eat: { joy: 0.55, contentment: 0.4 },
  jog: { joy: 0.6 },
  piano: { contentment: 0.58, joy: 0.35 },
  violin: { contentment: 0.58, love: 0.3 },
  chat: { contentment: 0.55, joy: 0.32 },
  learn: { surprise: 0.28, contentment: 0.42 },
  recipe: { joy: 0.48, contentment: 0.4 },
  trip: { joy: 0.5, contentment: 0.38 },
};

const MOVES: Partial<Record<CompanionLibraryId, MoveKind>> = {
  eat: 'eat',
  jog: 'jog',
  piano: 'piano',
  violin: 'violin',
};

const CHIP_LEAD: Record<CompanionLibraryId, Record<'yue' | 'zh' | 'ja' | 'en', string>> = {
  joke: { yue: '笑話：', zh: '笑話：', ja: 'ジョーク：', en: 'Joke: ' },
  tip: { yue: '小貼士：', zh: '小貼士：', ja: 'ヒント：', en: 'Tip: ' },
  funFact: { yue: '冷知識：', zh: '冷知識：', ja: '豆知識：', en: 'Fun fact: ' },
  funScience: { yue: '科學：', zh: '科學：', ja: '科学：', en: 'Science: ' },
  poem: { yue: '小詩：', zh: '小詩：', ja: '詩：', en: 'Poem: ' },
  personalTalk: { yue: '心裡話：', zh: '心裡話：', ja: '本音：', en: 'Personal: ' },
  secretTalk: { yue: '悄悄話：', zh: '悄悄話：', ja: '秘密：', en: 'Secret: ' },
  eat: { yue: '一齊食：', zh: '一起吃：', ja: '一緒に食べよう：', en: 'Eat together: ' },
  jog: { yue: '慢跑：', zh: '慢跑：', ja: 'ジョギング：', en: 'Jog: ' },
  piano: { yue: '鋼琴：', zh: '鋼琴：', ja: 'ピアノ：', en: 'Piano: ' },
  violin: { yue: '小提琴：', zh: '小提琴：', ja: 'バイオリン：', en: 'Violin: ' },
  chat: { yue: '傾偈：', zh: '聊天：', ja: 'おしゃべり：', en: 'Chat: ' },
  learn: { yue: '學習：', zh: '學習：', ja: '学ぶ：', en: 'Learn: ' },
  recipe: { yue: '食譜：', zh: '食譜：', ja: 'レシピ：', en: 'Recipe: ' },
  trip: { yue: '出遊：', zh: '出遊：', ja: 'おでかけ：', en: 'Trip: ' },
};

function withChipLead(id: CompanionLibraryId, lang: string | undefined, line: string): string {
  const L = lang === 'zh' || lang === 'ja' || lang === 'en' || lang === 'yue' ? lang : 'yue';
  const lead = CHIP_LEAD[id][L];
  const stem = lead.replace(/[：:]\s*$/, '');
  if (!stem || line.includes(stem)) return line;
  return `${lead}${line}`;
}

export function serveLocalLibraryTurn(opts: {
  text: string;
  lang: string | undefined;
  demoPhaseId?: string | null;
  rotationIndex?: number;
  fromChip?: boolean;
}): LocalLibraryTurn | null {
  const id = companionLibraryIdForAsk(opts.text, opts.demoPhaseId);
  if (!id) return null;
  const rotation = opts.rotationIndex ?? 0;
  const raw =
    id === 'joke'
      ? nextLibraryJoke(opts.lang, opts.text, {
          rotationIndex: rotation,
          rotateWhenUnspecified: opts.fromChip === true,
        })
      : pickCompanionLibraryLine(id, opts.lang, opts.text, rotation);
  const line = opts.fromChip ? withChipLead(id, opts.lang, raw) : raw;
  if (!line.trim()) return null;
  return {
    line,
    hints: HINTS[id],
    move: MOVES[id],
    library: id,
  };
}
