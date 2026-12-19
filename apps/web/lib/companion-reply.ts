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
  const line =
    id === 'joke'
      ? nextLibraryJoke(opts.lang, opts.text, {
          rotationIndex: rotation,
          rotateWhenUnspecified: opts.fromChip === true,
        })
      : pickCompanionLibraryLine(id, opts.lang, opts.text, rotation);
  if (!line.trim()) return null;
  return {
    line,
    hints: HINTS[id],
    move: MOVES[id],
    library: id,
  };
}
