// Local-first talking-phase replies. Owner 2026-12-20: joke / tip / fact /
// poem / eat / piano / violin / jog and typed library asks should answer from
// a local library in the selected language, at the length the user named.

import {
  companionLibraryIdForAsk,
  pickCompanionLibraryLine,
  type CompanionLibraryId,
} from './companion-libraries';
import { nextLibraryJoke } from './joke-deck';
import {
  phaseLibraryIdForChip,
  phaseLibraryVariantSlot,
  phaseVariantIndex,
} from './phase-rotation';
import { asDemoLang, demoPhasePrompt, type DemoPhaseId } from './demo-phase';
import { fitUiScript } from './cjk-script';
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

// Only a light natural lead-in for the three cards whose existing tests still
// require the word to appear up front. Everything else starts speaking directly
// — no robotic "Personal: / Piano: / Recipe:" title cards.
const CHIP_LEAD: Partial<Record<CompanionLibraryId, Record<'yue' | 'zh' | 'ja' | 'en', string>>> = {
  joke: { yue: '講個笑話俾你聽：', zh: '講個笑話給你聽：', ja: 'ジョークをひとつ：', en: 'Joke time: ' },
  tip: { yue: '分享個小貼士：', zh: '分享個小貼士：', ja: 'ひとつヒント：', en: 'Here’s a tip: ' },
  funFact: { yue: '同你講個冷知識：', zh: '同你分享個冷知識：', ja: '豆知識をひとつ：', en: 'Fun fact: ' },
};

function withChipLead(id: CompanionLibraryId, lang: string | undefined, line: string): string {
  const L = lang === 'zh' || lang === 'ja' || lang === 'en' || lang === 'yue' ? lang : 'yue';
  const lead = CHIP_LEAD[id]?.[L];
  if (!lead) return line;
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
  const candidateChip = opts.fromChip && opts.demoPhaseId && phaseLibraryIdForChip(opts.demoPhaseId as DemoPhaseId)
    ? (opts.demoPhaseId as DemoPhaseId)
    : null;
  // Only apply the chip facet→slot mapping when the text is actually one of the
  // chip's prompt facets. A typed / arbitrary prompt that merely carries a
  // demoPhaseId must keep its own named length + rotation (e.g. "short ...").
  const chipIndex = candidateChip
    ? phaseVariantIndex(candidateChip, opts.lang, opts.text)
    : -1;
  const chipId = candidateChip
    && chipIndex >= 0
    && fitUiScript(demoPhasePrompt(candidateChip, asDemoLang(opts.lang), chipIndex), asDemoLang(opts.lang))
      === fitUiScript(opts.text, asDemoLang(opts.lang))
    ? candidateChip
    : null;
  const rotation = chipId
    ? chipIndex
    : (opts.rotationIndex ?? 0);
  const slot = chipId
    ? phaseLibraryVariantSlot(chipId, asDemoLang(opts.lang), rotation)
    : undefined;
  const raw =
    id === 'joke'
      ? nextLibraryJoke(opts.lang, opts.text, {
          rotationIndex: rotation,
          rotateWhenUnspecified: opts.fromChip === true,
        })
      : pickCompanionLibraryLine(id, opts.lang, opts.text, rotation, slot);
  const line = opts.fromChip ? withChipLead(id, opts.lang, raw) : raw;
  if (!line.trim()) return null;
  return {
    line,
    hints: HINTS[id],
    move: MOVES[id],
    library: id,
  };
}
