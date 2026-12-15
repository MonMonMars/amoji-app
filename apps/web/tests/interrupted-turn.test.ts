/**
 * 「we can resume a little bit earlier of the stopped point」 — owner, 2026-12-14.
 *
 * The resume must always back up before the cut, and the amounts must be ONE
 * named constant each (`RESUME_REWIND_CLAUSES`, `RESUME_REWIND_SECONDS`) so they
 * are tunable in a single line. These tests pin the arithmetic and the boundary
 * cases the owner named:
 *
 *   · an answer cut at clause n resumes at n−1;
 *   · an answer cut MID-clause resumes at the START of that clause (never a
 *     fragment that begins mid-thought);
 *   · a song cut at 12.0 s with a 2.5 s rewind resumes at 9.5 s — not 0, not 12;
 *   · index 0 / time 0 clamp to the start, and a track cut inside the first
 *     2.5 s simply starts from the top (the phrase starts there);
 *   · the record is single-use, expires, and is superseded by a second
 *     unrelated turn but survives the first one (the question he interrupted
 *     her for).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  INTERRUPTED_TURN_SURVIVES_TURNS,
  INTERRUPTED_TURN_TTL_MS,
  RESUME_REWIND_CLAUSES,
  RESUME_REWIND_SECONDS,
  answerRemainder,
  clearInterruptedTurn,
  hasInterruptedTurn,
  loadInterruptedTurn,
  noteUnrelatedTurn,
  recordInterruptedAnswer,
  recordInterruptedSong,
  resetInterruptedTurnForTests,
  resumeChipLabel,
  resumeContextFragment,
  resumeTargetOf,
  rewindAnswerIndex,
  songResumeSec,
  takeInterruptedTurn,
} from '../lib/interrupted-turn';

const REPLY = 'One is the first. Two is the second. Three is the third. Four is the last.';

function stubWindow(): { restore: () => void } {
  const g = globalThis as Record<string, unknown> & { window?: unknown };
  const prev = g.window;
  const store = new Map<string, string>();
  const sessionStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => store.clear(),
  };
  g.window = {
    sessionStorage,
    dispatchEvent: () => true,
  };
  return {
    restore: () => {
      if (prev === undefined) delete (g as { window?: unknown }).window;
      else g.window = prev;
    },
  };
}

let win: { restore: () => void } | null = null;

beforeEach(() => {
  vi.useRealTimers();
  resetInterruptedTurnForTests();
  win = stubWindow();
});

afterEach(() => {
  win?.restore();
  win = null;
  resetInterruptedTurnForTests();
});

describe('the announced constants', () => {
  it('are one clause and 2.5 seconds — the numbers reported to the owner', () => {
    expect(RESUME_REWIND_CLAUSES).toBe(1);
    expect(RESUME_REWIND_SECONDS).toBe(2.5);
  });
});

describe('a spoken answer resumes one boundary earlier', () => {
  it('clause n resumes at n−1 (the lead-in, not a fragment)', () => {
    // Cut cleanly at the START of sentence 2 (the third sentence).
    expect(rewindAnswerIndex(2, 4, false)).toBe(1);
    expect(rewindAnswerIndex(3, 4, false)).toBe(2);
  });

  it('a cut MID-clause resumes at the start of that same clause', () => {
    // He heard half of sentence 2; replaying it whole is the lead-in.
    expect(rewindAnswerIndex(2, 4, true)).toBe(2);
    expect(rewindAnswerIndex(1, 4, true)).toBe(1);
  });

  it('index 0 clamps to 0 — never a negative index', () => {
    expect(rewindAnswerIndex(0, 4, false)).toBe(0);
    expect(rewindAnswerIndex(0, 4, true)).toBe(0);
  });

  it('a one-sentence reply resumes from its start (the only honest lead-in)', () => {
    expect(rewindAnswerIndex(0, 1, false)).toBe(0);
    expect(rewindAnswerIndex(0, 1, true)).toBe(0);
  });

  it('a stored record carries the rewound index, not the cut index', () => {
    const turn = recordInterruptedAnswer({
      text: REPLY,
      cutIndex: 2,
      cutMidClause: false,
      characterId: 'shino',
      lang: 'en',
    });
    expect(turn?.resumeIndex).toBe(1);
    expect(turn?.cutIndex).toBe(2);
    expect(turn?.sentenceCount).toBe(4);
  });
});

describe('a song resumes a couple of seconds earlier', () => {
  it('12.0 s with a 2.5 s rewind resumes at 9.5 s — not 0, not 12.0', () => {
    expect(songResumeSec(12)).toBeCloseTo(9.5, 5);
    expect(songResumeSec(12)).not.toBe(0);
    expect(songResumeSec(12)).not.toBe(12);
  });

  it('time 0 clamps to 0', () => {
    expect(songResumeSec(0)).toBe(0);
    expect(songResumeSec(-3)).toBe(0);
  });

  it('a cut inside the first rewind window starts from the top instead of < 0', () => {
    expect(songResumeSec(1)).toBe(0);
    expect(songResumeSec(2.5)).toBe(0);
    // …and just past it, the rewind is real again.
    expect(songResumeSec(3)).toBeCloseTo(0.5, 5);
  });

  it('a stored song record keeps both the cut offset and the rewound start', () => {
    const turn = recordInterruptedSong({
      clipId: 'clip-42',
      offsetSec: 12,
      characterId: 'shino',
      lang: 'yue',
    });
    expect(turn?.offsetSec).toBe(12);
    expect(turn?.resumeSec).toBeCloseTo(9.5, 5);
  });
});

describe('what a resumed answer says', () => {
  it('speaks from the rewound sentence to the end, from the ORIGINAL string', () => {
    const turn = recordInterruptedAnswer({
      text: REPLY,
      cutIndex: 2,
      cutMidClause: false,
      characterId: 'shino',
      lang: 'en',
    })!;
    expect(answerRemainder(turn)).toBe('Two is the second. Three is the third. Four is the last.');
  });

  it('a mid-clause cut repeats the clause he heard only half of', () => {
    const turn = recordInterruptedAnswer({
      text: REPLY,
      cutIndex: 2,
      cutMidClause: true,
      characterId: 'shino',
      lang: 'en',
    })!;
    expect(answerRemainder(turn)).toBe('Three is the third. Four is the last.');
  });

  it('a one-sentence reply speaks the whole sentence again', () => {
    const turn = recordInterruptedAnswer({
      text: 'Only this.',
      cutIndex: 0,
      cutMidClause: true,
      characterId: 'shino',
      lang: 'en',
    })!;
    expect(answerRemainder(turn)).toBe('Only this.');
  });

  it('keeps CJK punctuation (no invented spaces between sentences)', () => {
    const text = '第一句。第二句。第三句。';
    const turn = recordInterruptedAnswer({
      text,
      cutIndex: 2,
      cutMidClause: false,
      characterId: 'shino',
      lang: 'yue',
    })!;
    expect(answerRemainder(turn)).toBe('第二句。第三句。');
  });

  it('offers the tail of the previous sentence as the chip context', () => {
    const turn = recordInterruptedAnswer({
      text: REPLY,
      cutIndex: 2,
      cutMidClause: false,
      characterId: 'shino',
      lang: 'en',
    })!;
    expect(resumeContextFragment(turn)).toBe('One is the first.');
    const first = recordInterruptedAnswer({
      text: REPLY,
      cutIndex: 0,
      cutMidClause: true,
      characterId: 'shino',
      lang: 'en',
    })!;
    // Resuming from sentence 0 has nothing earlier to recall.
    expect(resumeContextFragment(first)).toBe('');
  });
});

describe('lifecycle: one resume, stale never resurrected', () => {
  it('is single-use — a second 「繼續」 finds nothing', () => {
    recordInterruptedAnswer({ text: REPLY, cutIndex: 2, cutMidClause: false, characterId: 'shino', lang: 'en' });
    expect(hasInterruptedTurn('shino')).toBe(true);
    const first = takeInterruptedTurn({ characterId: 'shino' });
    expect(first?.kind).toBe('answer');
    expect(hasInterruptedTurn('shino')).toBe(false);
    expect(takeInterruptedTurn({ characterId: 'shino' })).toBeNull();
  });

  it('survives the question he interrupted her for, dies on the next one', () => {
    recordInterruptedAnswer({ text: REPLY, cutIndex: 2, cutMidClause: false, characterId: 'shino', lang: 'en' });
    // He asked the new question …
    noteUnrelatedTurn();
    expect(INTERRUPTED_TURN_SURVIVES_TURNS).toBe(1);
    expect(hasInterruptedTurn('shino')).toBe(true);
    // … and now 「繼續」 still brings the old answer back.
    expect(takeInterruptedTurn({ characterId: 'shino', target: 'answer' })?.kind).toBe('answer');
  });

  it('a second unrelated turn retires it for good', () => {
    recordInterruptedAnswer({ text: REPLY, cutIndex: 2, cutMidClause: false, characterId: 'shino', lang: 'en' });
    noteUnrelatedTurn();
    noteUnrelatedTurn();
    expect(loadInterruptedTurn()).toBeNull();
  });

  it('expires after the TTL instead of resurfacing tomorrow', () => {
    const at = Date.now() - INTERRUPTED_TURN_TTL_MS - 1;
    recordInterruptedAnswer({ text: REPLY, cutIndex: 2, cutMidClause: false, characterId: 'shino', lang: 'en', at });
    expect(loadInterruptedTurn()).toBeNull();
  });

  it('is dropped, not spoken, in another character\'s voice', () => {
    recordInterruptedAnswer({ text: REPLY, cutIndex: 2, cutMidClause: false, characterId: 'shino', lang: 'en' });
    expect(takeInterruptedTurn({ characterId: 'other' })).toBeNull();
    expect(loadInterruptedTurn()).toBeNull();
  });

  it('an explicit song ask does not spend a stored ANSWER', () => {
    recordInterruptedAnswer({ text: REPLY, cutIndex: 2, cutMidClause: false, characterId: 'shino', lang: 'en' });
    expect(takeInterruptedTurn({ characterId: 'shino', target: 'song' })).toBeNull();
    // …the answer is still there for a plain 「繼續」.
    expect(takeInterruptedTurn({ characterId: 'shino' })?.kind).toBe('answer');
  });

  it('clearing (stop / leave / mute) leaves nothing to resume', () => {
    recordInterruptedAnswer({ text: REPLY, cutIndex: 2, cutMidClause: false, characterId: 'shino', lang: 'en' });
    clearInterruptedTurn();
    expect(hasInterruptedTurn('shino')).toBe(false);
  });
});

describe('intent routing — four languages', () => {
  it('bare continue words resume whatever was stored', () => {
    for (const said of ['continue', 'Continue.', 'carry on', 'keep going', 'go on']) {
      expect(resumeTargetOf(said)).toBe('any');
    }
    for (const said of ['繼續', '繼續啦', '继续', '続けて', '続きを']) {
      expect(resumeTargetOf(said)).toBe('any');
    }
  });

  it('the spoken-answer forms name the answer', () => {
    expect(resumeTargetOf('continue talking')).toBe('answer');
    expect(resumeTargetOf('繼續講')).toBe('answer');
    expect(resumeTargetOf('繼續說')).toBe('answer');
    expect(resumeTargetOf('讲下去')).toBe('answer');
    expect(resumeTargetOf('話の続き')).toBe('answer');
  });

  it('the song forms name the music', () => {
    expect(resumeTargetOf('繼續播')).toBe('song');
    expect(resumeTargetOf('继续唱')).toBe('song');
    expect(resumeTargetOf('resume the music')).toBe('song');
    expect(resumeTargetOf('続きを歌って')).toBe('song');
  });

  it('a sentence that merely CONTAINS a continue word is not a resume', () => {
    expect(resumeTargetOf('can you continue explaining photosynthesis to me please')).toBeNull();
    expect(resumeTargetOf('我唔知你講咩繼續啦好無')).toBeNull();
    expect(resumeTargetOf('')).toBeNull();
  });

  it('the four-language continue wording stays available for diagnostics (no chip UI)', () => {
    // J-152 removed the continue chip; the helper remains for wording parity tests.
    expect(resumeChipLabel('yue')).toBe('繼續');
    expect(resumeChipLabel('zh')).toBe('继续');
    expect(resumeChipLabel('ja')).toBe('続ける');
    expect(resumeChipLabel('en')).toBe('Continue');
  });

  it('spoken continue + takeInterruptedTurn resumes answer and song from the rewound cut', () => {
    // Talk: cut mid-clause on sentence 2 → resume that clause from its start.
    recordInterruptedAnswer({
      text: REPLY,
      cutIndex: 1,
      cutMidClause: true,
      characterId: 'shino',
      lang: 'en',
    });
    expect(resumeTargetOf('continue talking')).toBe('answer');
    expect(resumeTargetOf('keep going')).toBe('any');
    const answer = takeInterruptedTurn({ characterId: 'shino', target: 'answer' });
    expect(answer?.kind).toBe('answer');
    if (answer?.kind === 'answer') {
      expect(answer.resumeIndex).toBe(1);
      expect(answerRemainder(answer)).toMatch(/^Two is the second/);
    }

    // Song/music: cut at 12.0 s → resume at 9.5 s (RESUME_REWIND_SECONDS).
    recordInterruptedSong({
      clipId: 'clip-demo',
      offsetSec: 12,
      characterId: 'shino',
      lang: 'yue',
    });
    expect(resumeTargetOf('繼續播')).toBe('song');
    expect(resumeTargetOf('resume the music')).toBe('song');
    const song = takeInterruptedTurn({ characterId: 'shino', target: 'song' });
    expect(song?.kind).toBe('song');
    if (song?.kind === 'song') {
      expect(song.resumeSec).toBe(9.5);
      expect(song.resumeSec).not.toBe(0);
      expect(song.resumeSec).not.toBe(12);
    }
  });
});
