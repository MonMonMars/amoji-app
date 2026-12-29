// A new waiting phase — spoken "one moment, let me look" lines while a reply
// is still being made. Pure decisions + an injected-clock runner. No DOM, no
// speech engines, no timers created here (the caller supplies `setTimer`).
//
// WHY A NEW MODULE (owner, 2026-12-09)
// -----------------------------------
// 「since the loading now is very very long, I prefer add some loading phase …
//   please try to add back the loading phase, but will not overlap with all
//   other phase. say the phase one by one and line up, on queue.」
// Then: 「please totally make a new waiting phase, the previous one is suck」
//
// The failed attempt is not a starting point: it queued a waiting line and the
// real reply as two independent voices, so a slow reply produced a filler
// talking over (or immediately before) the answer. This module is designed
// against that failure mode, not repaired from it.
//
// THE MECHANISM THAT MAKES OVERLAP UNREPRESENTABLE
// ------------------------------------------------
// 1. ONE speaker. The runner never starts a line while it believes one is
//    audible: `lineSpeaking` gates every `speak` move, and every line it asks
//    for is enqueued into the room's ONE serial speech queue (voice.ts). Two
//    waiting lines, or a waiting line plus the reply, cannot both be active —
//    there is no second channel to play them on.
// 2. ONE waiter. `start()` retires the previous session and cuts its line
//    before a new session exists, so two concurrent requests can never each
//    own a filler.
// 3. THE ANSWER OWNS THE SPEAKER. `stop('answer')` cuts the filler through
//    `cutLine` and clears the session BEFORE the reply is enqueued. The reply
//    never waits for a filler to finish; it pre-empts mid-word.
// 4. CONTINUOUS THROUGH THE WAIT (J-211, owner 2026-12-23: 「while the loading
//    bar is loading … please show some demo loading phase, pre recorded loading
//    phase mp3, please pre record many and some are long and some are short」).
//    The bank is a list of STAGES (short / medium / long); the runner rotates
//    through a short↔medium/long pattern, then cycles the variants with a
//    request-offset so a long wait is never left silent and no two lines
//    repeat back-to-back. The answer or a held floor is still the only stop.
// 5. SILENCE IS THE DEFAULT. Below `WAITING_FIRST_LINE_MS` the decision is
//    `none`, so a fast reply is never preceded by a filler.
// 6. THE FLOOR STAYS WITH WHATEVER ALREADY HOLDS IT. `floorHeld` (music/song
//    bed, an audible news/story read, a poke clip, another line) turns the
//    decision into `stop` — no line is layered over it, and a line already
//    speaking is cut. Bible rules 30 and 31 stay intact.
// 7. IT NEVER INVENTS CONTENT. Every line stalls ("let me look"); none carries
//    a result, a summary or a fact. Stalling is not lying.
// 8. IT NAMES THE RIGHT ACTION. Two banks, chosen by the caller: `search` when
//    the turn actually fetches a page, `think` when it is pure generation. The
//    default is `think`, because "let me think" while generating is honest and
//    "let me look this up" when she is not is not (Bible rule 34).
//
// The lines are deliberately NOT the old 「um……」 stubs and must never match
// `loadingFillerKind()` — that gate silences the old wait cue in `voice.ts`,
// and a waiting line routed into it would be inaudible. A test pins every line
// against that classifier.

export type WaitingLocale = 'en' | 'yue' | 'zh' | 'ja';

export const WAITING_LOCALES: readonly WaitingLocale[] = ['en', 'yue', 'zh', 'ja'];

/**
 * WHAT she is doing, not just that she is waiting.
 *
 * Owner 2026-12-09 gave four example lines and every one is search-flavoured
 * (「I am searching for the internet」 / 「let me search the web」 / 「let me go
 * and check it out」 / 「let me check」), because the long waits are a web
 * lookup plus the model turn. Saying 「等我度下先」 ("let me think a bit") while
 * she is fetching a page describes the wrong action — Bible rule 34 is about
 * never misdescribing what she is actually doing. So the bank is chosen by the
 * caller: `search` when this turn fetches something, `think` when it is pure
 * generation.
 */
export type WaitingAction = 'search' | 'think';

// J-232: the three tiny role LLMs (loading / funny / comforting) write
// dynamic waiting lines; pre-recorded clips still fill any missing slot.
import { pickWaitingLlmLine, type WaitingLlmLines } from './waiting-llm';

type WaitingBank = Readonly<Record<WaitingLocale, readonly (readonly string[])[]>>;

const SEARCH_BANK: WaitingBank = {
  // Spoken Cantonese, not translated English. 「搵」 / 「查」 / 「上網」 are how
  // someone actually says "I'll look it up"; 「搜尋」 would read written.
  // 「上網」 is natural here — it used to be written 「網上」 only to dodge the
  // old contains-the-word wait-cue gate, which is narrowed (J-087), so the
  // workaround is gone.
  yue: [
    [
      '等我上網搵下先。', '等我搜吓。', '等我查吓。', '等我睇吓網上。',
      '嗯…等我搵吓。', '等我上網睇吓。', '我去搜吓先。', '等我查一查。',
      '搜緊，一陣。', '等我上網查吓。', '我去搵資料。', '上網搵緊。',
      '等我幫你搵吓。', '我去睇吓網頁。', '等我搵一搵先。', '我上網睇緊。',
      '畀我一陣搵。', '我幫你查緊。', '等我搵下資料。', '上網搵一搵先。',
    ],
    ['仲搵緊。', '未搵完。', '搜緊喇。', '搵緊，等多一陣。',
      '仲喺度搵緊。', '我仲查緊喎。', '等一下，搵緊。', '畀多陣我搵。'],
    ['仲搜緊，再等一陣先。', '資料未齊，我繼續搵。', '搜尋仲未完，唔好走。', '再一陣就有結果。',
      '仲未搵完，畀多一陣。', '我仲喺網上搵緊。', '搵多一陣就返嚟。', '再等一等，就嚟搵到。'],
  ],
  zh: [
    [
      '我在網上找一下。', '我搜一下。', '我查一下。', '上網看一下。',
      '嗯…我找找。', '讓我搜搜。', '我去查資料。', '上網看一眼。',
      '正在搜。', '我去找找。', '稍等我查一下。', '我看看網上。',
      '讓我幫你找一下。', '我去看一下網頁。', '稍等我找找看。', '我正在上網看。',
      '給我一會兒找。', '我幫你查一查。', '讓我查一下資料。', '上網找一找。',
    ],
    ['還在查。', '還沒查完。', '搜尋還沒停。', '查完再告訴你。',
      '還在幫你找。', '我還在查呢。', '等一下，正在找。', '再給我一點時間。'],
    ['還在搜，請再等一會兒。', '資料還沒齊，我繼續找。', '搜尋還沒結束。', '再一會兒就有結果。',
      '還沒找完，再等一下。', '我還在網上找。', '再找一會兒就回來。', '請再等等，快找到了。'],
  ],
  ja: [
    [
      'ネットで探してみるね。', 'ちょっと検索するね。', '調べてみるね。', 'ウェブで見てみるね。',
      'うーん、探すね。', 'ネットで見てくるね。', '検索中。', 'ちょっと調べるね。',
      '探してくるね。', 'ウェブ見てみる。', '情報見てみるね。', 'ちょっと待って、探すね。',
      'ちょっと探してみるね。', 'ウェブを見てくるね。', '少し待って、調べるね。', 'いま見てみるね。',
      'すぐ探してみる。', '私が調べるね。', 'ネットで確認するね。', 'ちょっと待ってね、見るね。',
    ],
    ['まだ探してる。', '検索はもう少し。', '検索中だよ。', '探し終わるまで待ってね。',
      'まだ探しているよ。', 'いま調べてるね。', 'もう少し待ってね。', '引き続き探してるよ。'],
    ['まだ検索中、もう少し待ってね。', '情報を集めているところ。', '検索はまだ終わってないよ。', 'あと少しで結果が出るよ。',
      'まだ検索が終わらないよ。', 'もう少し時間がかかるよ。', '探し続けてるね。', 'あと少しで見つかるよ。'],
  ],
  en: [
    [
      'Let me search online.', 'Let me look that up.', 'Searching the web.', 'Let me check online.',
      'Searching the web now.', 'I’ll look it up.', 'Checking the web.', 'One sec, searching.',
      'Let me find that.', 'Looking online.', 'I’ll check the web.', 'Searching now.',
      'Let me peek online.', 'I’m checking now.', 'Give me a second to search.', 'I’ll search that.',
      'One moment, looking it up.', 'Let me scan the web.', 'Hunting for that now.', 'Looking that up now.',
    ],
    ['Still searching.', 'Search is almost done.', 'Still looking.', 'Search needs one more moment.',
      'I’m still looking.', 'Still on it.', 'Hang on, still checking.', 'Just a little longer.'],
    ['Still searching, hang on a little longer.', 'Still gathering that.', 'Search is not finished yet.', 'Results should land in a moment.',
      'Still searching, almost there.', 'I’m still gathering the details.', 'Hang tight, still looking.', 'Give me one more moment.'],
  ],
};

const THINK_BANK: WaitingBank = {
  // Cantonese first: these are spoken lines, so they are written as speech,
  // not translated from the English. 「度下」 is the everyday word for
  // "think it over"; a line that is ONLY 「諗下」 is still the old wait cue.
  yue: [
    [
      '等我諗吓。', '等我度吓。', '嗯…等我諗吓。', '等我度下先。',
      '等我整理吓。', '一陣就得。', '等我諗清楚。', '諗緊。',
      '嗯…等我度吓。', '等我執一執。', '諗好就講。', '等我諗一諗。',
      '等我組織吓。', '嗯…畀我一陣。', '我諗一諗先。', '等我唸清楚。',
      '等我消化吓。', '我理順吓先。', '諗緊點答你。', '等我一陣，好快。',
    ],
    ['仲諗緊。', '就快喇。', '諗緊，等多一陣。', '仲爭少少。',
      '仲喺度諗。', '我仲諗緊喎。', '等一下，就嚟。', '畀多陣我諗。'],
    ['仲未諗完，再等一陣。', '我仲整理緊，唔好走。', '諗耐咗少少，就快答你。', '再一陣就講得。',
      '仲未諗完，畀多一陣。', '我仲喺度整理緊。', '諗多一陣就講。', '再等一等，就快有答案。'],
  ],
  zh: [
    [
      '讓我想一下。', '我想一下。', '嗯…我琢磨一下。', '整理一下。',
      '稍等我整理一下。', '我琢磨一下。', '馬上就好。', '想一下。',
      '嗯…我琢磨琢磨。', '我整理一下。', '很快想好。', '讓我再琢磨看看。',
      '讓我理一理。', '嗯…給我一會兒。', '我想想看。', '讓我梳理一下。',
      '我消化一下。', '我順一順思路。', '正在想怎麼回你。', '稍等，馬上就好。',
    ],
    ['還在想。', '就快好了。', '想完再等一下。', '還差一點。',
      '還在思考。', '我還在想呢。', '等一下，快好了。', '再給我想一想。'],
    ['還在想，請再等一會兒。', '我還在整理。', '想得稍久一點。', '再一會兒就能回答。',
      '還沒想完，再等一下。', '我還在整理呢。', '再想一會兒就說。', '請再等等，快有答案了。'],
  ],
  ja: [
    [
      'ちょっと考えるね。', 'ちょっと見てみるね。', 'うーん、考えるね。', 'すぐ整えるね。',
      '考え中。', '見てみるね。', 'すぐだよ。', 'ちょっと待ってね。',
      'うーん、見てみる。', '整えてるね。', 'もう少し。', '考えてるね。',
      'ちょっと整理するね。', 'うーん、少し待ってね。', '考えてみるね。', '頭の中でまとめるね。',
      '少しだけ待ってね。', 'いま考えてるところ。', 'すぐに答えを出すね。', 'ちょっと待って、考えるね。',
    ],
    ['まだ考え中。', 'もうすぐできる。', '考えはあと少し。', 'もうちょっと待ってね。',
      'まだ考えてるよ。', 'もうすぐまとまるよ。', 'あと少し待ってね。', 'いま考え中だよ。'],
    ['まだ考え中、もう少し待ってね。', 'いま整えているところ。', '少し時間がかかってる。', 'あと少しで答えられるよ。',
      'まだ終わってないよ。', 'もうちょっと時間がかかるよ。', '引き続き考えてるね。', 'もうすぐ答えを言えるよ。'],
  ],
  en: [
    // Owner 2026-12-18 examples; waiting jobs bypass loadingFillerKind silence.
    [
      'Um… let me think.', 'Thinking it over.', 'Give me a moment to think.', 'One moment.',
      'Let me work this out.', 'Thinking.', 'Give me a sec.', 'Let me see.',
      'Um… thinking.', 'Working it out.', 'Almost.', 'Let me check my thoughts.',
      'Let me mull that over.', 'Just a second to think.', 'Hmm, let me ponder.', 'Let me sort that out.',
      'Give me a quick moment.', 'I’m mulling it over.', 'Let me think it through.', 'Hmm, one second.',
    ],
    ['Still thinking.', 'Almost there.', 'One more moment.', 'Nearly done.',
      'Still mulling it over.', 'Just a little more time.', 'Hang on, still thinking.', 'I’m still on it.'],
    ['Still thinking, hang on a little longer.', 'Still putting that together.', 'This one needs a bit more time.', 'The answer is almost ready.',
      'Still thinking, almost there.', 'Let me finish putting that together.', 'Hang tight, still thinking.', 'Almost ready, one moment more.'],
  ],
};

/**
 * The two banks, each an ordered list of stages with variants. Stage 0 is a
 * short "one moment", stage 1 a medium "still working", stage 2 a longer
 * "still here, hang on" line. J-211 cycles those stages continuously for the
 * whole wait and rotates the variants inside each stage.
 */
export const WAITING_BANKS: Readonly<Record<WaitingAction, WaitingBank>> = {
  search: SEARCH_BANK,
  think: THINK_BANK,
};

/**
 * The thinking bank. Kept exported under its old name because the default
 * (caller cannot tell what the turn is doing) is `think` — see the header:
 * "let me think" while generating is honest, "let me look this up" when she is
 * not is not.
 */
export const WAITING_STAGES = THINK_BANK;


/**
 * Silence under this. A filler behind a 700 ms wait is worse than silence,
 * and the reply's own TTS needs a beat to start anyway.
 */
export const WAITING_FIRST_LINE_MS = 2_000;

/**
 * Legacy phase-label boundary (the spoken runner is no longer capped by these;
 * it schedules each next clip from when the previous one ends + gap).
 */
export const WAITING_SECOND_LINE_MS = 8_000;

/** Legacy phase-label boundary for the long stage (see above). */
export const WAITING_THIRD_LINE_MS = 14_000;

/** How often the runner re-evaluates; it is not a speech interval. */
export const WAITING_POLL_MS = 150;

/**
 * J-211 — the stage order for one continuous wait: short, medium, short, long,
 * repeating. Every other line is short, and medium/long lines alternate, so a
 * long wait stays varied (owner 2026-12-23: 「some are long and some are
 * short」). The pattern never places the same stage twice in a row, so two
 * consecutive clips can never be the same line.
 */
export const WAITING_STAGE_PATTERN: readonly number[] = [0, 1, 0, 2];

/** Breathing room between two pre-recorded waiting clips (they never overlap). */
export const WAITING_GAP_MS = 350;

/** One line in the continuous schedule. */
export interface WaitingSlot {
  stage: number;
  variant: number;
  text: string;
  length: 'short' | 'medium' | 'long';
}

export function waitingClipLength(stage: number): 'short' | 'medium' | 'long' {
  if (stage <= 0) return 'short';
  if (stage === 1) return 'medium';
  return 'long';
}

/**
 * One full rotation of distinct lines per bank/locale (kept under the old
 * export name for existing callers/tests; the runner no longer stops here).
 */
export const WAITING_MAX_LINES = Math.min(
  ...(['search', 'think'] as const).flatMap((action) =>
    WAITING_LOCALES.map((locale) =>
      WAITING_BANKS[action][locale].reduce((sum, variants) => sum + variants.length, 0),
    ),
  ),
);

export function waitingLocale(lang: string): WaitingLocale {
  return lang === 'yue' || lang === 'zh' || lang === 'ja' ? lang : 'en';
}

/**
 * The line for one stage, rotated by request so two turns do not repeat it.
 * `action` defaults to `think` — see `WaitingAction`: the honest default when
 * the caller cannot tell whether this turn fetches anything.
 */
export function waitingLineFor(
  locale: string,
  stage: number,
  requestSeq: number,
  action: WaitingAction = 'think',
): string {
  const stages = WAITING_BANKS[action][waitingLocale(locale)];
  const variants = stages[Math.max(0, Math.floor(stage))];
  if (!variants || variants.length === 0) return '';
  const seq = Number.isFinite(requestSeq) ? Math.abs(Math.floor(requestSeq)) : 0;
  return variants[seq % variants.length] ?? '';
}

/**
 * J-211 — the continuous-schedule line for `slot` (0-based within one wait).
 * Stage follows WAITING_STAGE_PATTERN; the variant is offset by both the slot
 * and the per-request seq so successive clips vary and two turns do not open
 * with the same clip. Never repeats the previous slot's text.
 */
export function waitingSlotFor(
  locale: string,
  slot: number,
  requestSeq: number,
  action: WaitingAction = 'think',
): WaitingSlot | null {
  const stages = WAITING_BANKS[action][waitingLocale(locale)];
  if (!stages.length) return null;
  const slotN = Number.isFinite(slot) ? Math.max(0, Math.floor(slot)) : 0;
  const pattern = WAITING_STAGE_PATTERN;
  const cycleLen = pattern.length;
  const stageAt = (index: number): number => pattern[index % cycleLen]!;
  // How many times `targetStage` has already appeared before `index`.
  const occurrencesBefore = (index: number, targetStage: number): number => {
    const full = Math.floor(index / cycleLen);
    const rest = index % cycleLen;
    let n = full * pattern.filter((s) => s === targetStage).length;
    for (let i = 0; i < rest; i += 1) if (pattern[i] === targetStage) n += 1;
    return n;
  };

  const stage = stageAt(slotN);
  const variants = stages[stage];
  if (!variants || variants.length === 0) return null;
  const seq = Number.isFinite(requestSeq) ? Math.abs(Math.floor(requestSeq)) : 0;

  let previousText = '';
  if (slotN > 0) {
    const prevSlot = slotN - 1;
    const prevStage = stageAt(prevSlot);
    const prevVariants = stages[prevStage] ?? [];
    if (prevVariants.length) {
      const prevOccurrence = occurrencesBefore(prevSlot, prevStage);
      previousText = prevVariants[(seq + prevOccurrence) % prevVariants.length] ?? '';
    }
  }

  // Rotate through every variant of this stage in order (offset by the
  // per-request seq), so medium/long clips also use the whole pool rather than
  // toggling between two files.
  const occurrence = occurrencesBefore(slotN, stage);
  const start = (seq + occurrence) % variants.length;
  let variant = start;
  let text = variants[variant] ?? '';
  if (!text) return null;
  for (let k = 0; k < variants.length && text === previousText; k += 1) {
    variant = (start + k + 1) % variants.length;
    text = variants[variant] ?? '';
  }
  if (!text) return null;
  return { stage, variant, text, length: waitingClipLength(stage) };
}

// ---------------------------------------------------------------------------
// On-screen phase (J-099)
//
// The owner asked for the wait itself to be a bar/icon, with ONE phase line
// only when it runs long:
//
//   «You can replace it by a loading bar or loading icon. And if the loading
//    too long. Please use the loading phases, such as, please wait, I am
//    searching the web, or please wait for a moment, I am loading, or I am
//    thinking. Let me think. Um… let me think.»
//
// These helpers use the SAME banks as the spoken lines, so the words on screen
// and the words she says can never disagree (Bible rule 34), and the same
// 2 s / 8 s boundaries apply. Nothing here speaks.
// ---------------------------------------------------------------------------

/**
 * Which phase line to show, or -1 for "bar only, no words yet".
 * Reuses `WAITING_FIRST_LINE_MS` / `WAITING_SECOND_LINE_MS` so the visual phase
 * and the spoken phase turn over together.
 */
export function waitingPhaseStage(
  elapsedMs: number,
  action: WaitingAction = 'think',
  locale: string = 'en',
): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return -1;
  const stageCount = WAITING_BANKS[action][waitingLocale(locale)].length;
  if (stageCount <= 0) return -1;
  if (elapsedMs < WAITING_FIRST_LINE_MS) return -1;
  if (elapsedMs < WAITING_SECOND_LINE_MS) return 0;
  if (elapsedMs < WAITING_THIRD_LINE_MS) return Math.min(1, stageCount - 1);
  return Math.min(2, stageCount - 1);
}

/** The single phase line to paint, or '' while the bar alone should show. */
export function waitingPhaseLabel(
  locale: string,
  elapsedMs: number,
  requestSeq = 0,
  action: WaitingAction = 'think',
): string {
  const stage = waitingPhaseStage(elapsedMs, action, locale);
  if (stage < 0) return '';
  return waitingLineFor(locale, stage, requestSeq, action);
}

export type WaitingStopReason = 'answer-ready' | 'floor-held' | 'cap';
export type WaitingWaitReason = 'early' | 'between' | 'line-speaking';

export type WaitingMove =
  | { action: 'none'; reason: WaitingWaitReason }
  | {
      action: 'speak';
      stage: number;
      text: string;
      /** J-211: 0-based index in the continuous schedule. */
      slot?: number;
      variant?: number;
      length?: 'short' | 'medium' | 'long';
    }
  | { action: 'stop'; reason: WaitingStopReason };

export interface WaitingObservation {
  /** Milliseconds since this request was sent. */
  elapsedMs: number;
  /** A real reply (first stream token or the final text) has arrived. */
  answerReady: boolean;
  /**
   * Something other than this waiting line owns the speaker: a music/song
   * bed, an audible news/story read, a poke clip, or any other queued line.
   */
  floorHeld: boolean;
  /** Waiting lines already spoken for this request. */
  linesSpoken: number;
  /** This request's own waiting line is still audible. */
  lineSpeaking: boolean;
  /** Stable per-request number; rotates which variant is chosen. */
  requestSeq: number;
  locale: string;
  /**
   * What this turn is doing. Optional so every existing caller and test keeps
   * working; the default is `think`, the honest stall when the caller cannot
   * tell whether a page is being fetched.
   */
  action?: WaitingAction;
  /**
   * J-211: absolute elapsed ms when the next clip is due (first line at
   * WAITING_FIRST_LINE_MS; after each clip, when it ends + WAITING_GAP_MS).
   * Omitted by simple policy tests -> derived from `linesSpoken`.
   */
  nextDueAtMs?: number;
}

/**
 * The whole policy, as one pure function. The clock is an input, never read
 * here, so tests can pin every boundary.
 *
 * J-211: there is no stage cap. While the loading bar is up and neither the
 * answer nor a held floor has taken over, the schedule keeps rotating short /
 * medium / long pre-recorded lines (WAITING_STAGE_PATTERN) with no back-to-back
 * repeat. The answer and floor-held stops still cut a mid-line clip at once.
 */
export function decideWaitingMove(obs: WaitingObservation): WaitingMove {
  if (obs.answerReady) return { action: 'stop', reason: 'answer-ready' };
  if (obs.floorHeld) return { action: 'stop', reason: 'floor-held' };
  if (obs.lineSpeaking) return { action: 'none', reason: 'line-speaking' };

  const action: WaitingAction = obs.action ?? 'think';
  const spoken = Number.isFinite(obs.linesSpoken)
    ? Math.max(0, Math.floor(obs.linesSpoken))
    : 0;

  const fallbackDue =
    spoken === 0
      ? WAITING_FIRST_LINE_MS
      : WAITING_FIRST_LINE_MS + spoken * (WAITING_GAP_MS + 2_600);
  const dueAt =
    typeof obs.nextDueAtMs === 'number' && Number.isFinite(obs.nextDueAtMs)
      ? obs.nextDueAtMs
      : fallbackDue;
  if (!Number.isFinite(obs.elapsedMs) || obs.elapsedMs < dueAt) {
    return { action: 'none', reason: spoken === 0 ? 'early' : 'between' };
  }

  const slot = waitingSlotFor(obs.locale, spoken, obs.requestSeq, action);
  if (!slot) return { action: 'stop', reason: 'cap' };
  return {
    action: 'speak',
    stage: slot.stage,
    text: slot.text,
    slot: spoken,
    variant: slot.variant,
    length: slot.length,
  };
}

// ---------------------------------------------------------------------------
// Runner — injected clock, injected speaker. Every effect is a dependency so
// the concurrency rules are provable with a fake single-channel speaker.
// ---------------------------------------------------------------------------

export interface WaitingSpeakContext {
  sessionId: number;
  locale: string;
  characterId: string;
  /** J-170: same selected TTS pin as the reply for this turn. */
  voicePin?: string | null;
  /**
   * J-232: `llm` = a tiny role-LLM line (spoken live in her own voice);
   * `clip` / omitted = the existing pre-recorded waiting clip.
   */
  source?: 'clip' | 'llm';
}

export interface WaitingPhaseDeps {
  now(): number;
  /** True when something other than this waiting line owns the speaker. */
  floorHeld(): boolean;
  /**
   * Enqueue ONE line in the room's single serial speaker and resolve when it
   * ends or is cut. Starting a second line while one is audible is a bug.
   */
  speak(text: string, ctx: WaitingSpeakContext): Promise<void>;
  /** Remove every queued or audible line belonging to `sessionId`. */
  cutLine(sessionId: number): void;
  setTimer(fn: () => void, ms: number): unknown;
  clearTimer(id: unknown): void;
}

export interface WaitingStartOptions {
  locale: string;
  characterId: string;
  /** Defaults to this controller's own start counter. */
  requestSeq?: number;
  /** `search` when this turn fetches a page; defaults to `think`. */
  action?: WaitingAction;
  /** J-170: pin waiting lines to the same selected voice as the reply. */
  voicePin?: string | null;
  /** J-232: tiny role-LLM lines available for this wait (optional). */
  llmLines?: WaitingLlmLines | null;
}

export type WaitingExternalStop = 'answer' | 'turn-end' | 'interrupt';

export interface WaitingPhaseController {
  /** Begin one wait. Retires and cuts any previous session. */
  start(opts: WaitingStartOptions): number;
  /** The answer / a new turn / a user interrupt arrived: end and cut. */
  stop(reason: WaitingExternalStop): void;
  /** End without touching audio — used when the caller already cut everything. */
  cancel(): void;
  /** J-232: attach asynchronously generated role lines to the active wait. */
  provideLlmLines(lines: WaitingLlmLines): void;
  isActive(): boolean;
}

interface WaitingSession {
  id: number;
  locale: string;
  characterId: string;
  requestSeq: number;
  action: WaitingAction;
  voicePin?: string | null;
  /** J-232: tiny role-LLM lines for this wait; null = clips only. */
  llmLines: WaitingLlmLines | null;
  startedAt: number;
  linesSpoken: number;
  lineSpeaking: boolean;
  /** J-211: when the next clip is due (elapsed ms from startedAt). */
  nextDueAt: number;
  timer: unknown;
  hasTimer: boolean;
  finished: boolean;
}

export function createWaitingPhase(deps: WaitingPhaseDeps): WaitingPhaseController {
  let active: WaitingSession | null = null;
  let sessionSeq = 0;
  let requestSeq = 0;

  const finish = (session: WaitingSession, cut: boolean): void => {
    if (session.finished) return;
    session.finished = true;
    if (session.hasTimer) {
      deps.clearTimer(session.timer);
      session.hasTimer = false;
      session.timer = null;
    }
    if (cut) deps.cutLine(session.id);
    if (active === session) active = null;
  };

  const schedule = (session: WaitingSession): void => {
    if (session.finished) return;
    if (session.hasTimer) deps.clearTimer(session.timer);
    // Poll at the regular cadence while a clip is audible (so a held floor cuts
    // promptly), but land exactly on the next due boundary otherwise. That
    // keeps a 2 s first line exactly at WAITING_FIRST_LINE_MS instead of
    // slipping to the next 150 ms poll (e.g. 2.1 s).
    let delay = WAITING_POLL_MS;
    if (!session.lineSpeaking) {
      const elapsed = Math.max(0, deps.now() - session.startedAt);
      const remaining = session.nextDueAt - elapsed;
      if (remaining > 0) delay = Math.min(WAITING_POLL_MS, remaining);
      else if (remaining <= 0) delay = 1;
    }
    session.timer = deps.setTimer(() => {
      session.hasTimer = false;
      session.timer = null;
      tick(session);
    }, Math.max(1, Math.ceil(delay)));
    session.hasTimer = true;
  };

  const tick = (session: WaitingSession): void => {
    if (session.finished || active !== session) return;

    const now = deps.now();
    const elapsedMs = now - session.startedAt;
    const move = decideWaitingMove({
      elapsedMs,
      answerReady: false,
      floorHeld: deps.floorHeld(),
      linesSpoken: session.linesSpoken,
      lineSpeaking: session.lineSpeaking,
      requestSeq: session.requestSeq,
      locale: session.locale,
      action: session.action,
      nextDueAtMs: session.nextDueAt,
    });

    if (move.action === 'stop') {
      // An answer and a new floor both cut what is ours; a cap only happens
      // for an empty bank and never has a line of ours talking.
      finish(session, true);
      return;
    }

    if (move.action === 'speak') {
      // J-232: prefer the tiny role-LLM line for this slot when it arrived;
      // otherwise the pre-recorded clip covers the wait exactly as before.
      const slotIndex = session.linesSpoken;
      const llmText = pickWaitingLlmLine(session.llmLines, slotIndex, session.action);
      const speakText = llmText || move.text;
      session.linesSpoken += 1;
      session.lineSpeaking = true;
      let promise: Promise<void>;
      try {
        promise = deps.speak(speakText, {
          sessionId: session.id,
          locale: session.locale,
          characterId: session.characterId,
          voicePin: session.voicePin,
          source: llmText ? 'llm' : 'clip',
        });
      } catch {
        session.lineSpeaking = false;
        session.nextDueAt = (deps.now() - session.startedAt) + WAITING_GAP_MS;
        schedule(session);
        return;
      }
      void Promise.resolve(promise).then(
        () => {
          if (!session.finished) {
            session.lineSpeaking = false;
            session.nextDueAt = (deps.now() - session.startedAt) + WAITING_GAP_MS;
          }
        },
        () => {
          if (!session.finished) {
            session.lineSpeaking = false;
            session.nextDueAt = (deps.now() - session.startedAt) + WAITING_GAP_MS;
          }
        },
      );
    }

    schedule(session);
  };

  return {
    start(opts: WaitingStartOptions): number {
      if (active) finish(active, true);
      sessionSeq += 1;
      requestSeq += 1;
      const session: WaitingSession = {
        id: sessionSeq,
        locale: opts.locale,
        characterId: opts.characterId,
        requestSeq:
          typeof opts.requestSeq === 'number' && Number.isFinite(opts.requestSeq)
            ? Math.floor(opts.requestSeq)
            : requestSeq,
        action: opts.action ?? 'think',
        voicePin: opts.voicePin,
        llmLines: opts.llmLines ?? null,
        startedAt: deps.now(),
        linesSpoken: 0,
        lineSpeaking: false,
        nextDueAt: WAITING_FIRST_LINE_MS,
        timer: null,
        hasTimer: false,
        finished: false,
      };
      active = session;
      tick(session);
      return session.id;
    },

    stop(_reason: WaitingExternalStop): void {
      if (!active) return;
      finish(active, true);
    },

    cancel(): void {
      if (!active) return;
      finish(active, false);
    },

    provideLlmLines(lines: WaitingLlmLines): void {
      if (!active) return;
      active.llmLines = { ...(active.llmLines ?? {}), ...(lines ?? {}) };
    },

    isActive(): boolean {
      return active !== null;
    },
  };
}
