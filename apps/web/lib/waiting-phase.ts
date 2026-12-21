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
// 4. BOUNDED BY CONSTRUCTION. The line bank is a list of STAGES: stage 0 is
//    spoken at most once, stage 1 at most once, and when every stage has been
//    spoken the decision is `stop` forever. There is no loop to cap.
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
    ],
    ['仲搵緊。', '未搵完。', '搜緊喇。', '搵緊，等多一陣。'],
    ['仲搜緊，再等一陣先。', '資料未齊，我繼續搵。', '搜尋仲未完，唔好走。', '再一陣就有結果。'],
  ],
  zh: [
    [
      '我在網上找一下。', '我搜一下。', '我查一下。', '上網看一下。',
      '嗯…我找找。', '讓我搜搜。', '我去查資料。', '上網看一眼。',
      '正在搜。', '我去找找。', '稍等我查一下。', '我看看網上。',
    ],
    ['還在查。', '還沒查完。', '搜尋還沒停。', '查完再告訴你。'],
    ['還在搜，請再等一會兒。', '資料還沒齊，我繼續找。', '搜尋還沒結束。', '再一會兒就有結果。'],
  ],
  ja: [
    [
      'ネットで探してみるね。', 'ちょっと検索するね。', '調べてみるね。', 'ウェブで見てみるね。',
      'うーん、探すね。', 'ネットで見てくるね。', '検索中。', 'ちょっと調べるね。',
      '探してくるね。', 'ウェブ見てみる。', '情報見てみるね。', 'ちょっと待って、探すね。',
    ],
    ['まだ探してる。', '検索はもう少し。', '検索中だよ。', '探し終わるまで待ってね。'],
    ['まだ検索中、もう少し待ってね。', '情報を集めているところ。', '検索はまだ終わってないよ。', 'あと少しで結果が出るよ。'],
  ],
  en: [
    [
      'Let me search online.', 'Let me look that up.', 'Searching the web.', 'Let me check online.',
      'Searching the web now.', 'I’ll look it up.', 'Checking the web.', 'One sec, searching.',
      'Let me find that.', 'Looking online.', 'I’ll check the web.', 'Searching now.',
    ],
    ['Still searching.', 'Search is almost done.', 'Still looking.', 'Search needs one more moment.'],
    ['Still searching, hang on a little longer.', 'Still gathering that.', 'Search is not finished yet.', 'Results should land in a moment.'],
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
    ],
    ['仲諗緊。', '就快喇。', '諗緊，等多一陣。', '仲爭少少。'],
    ['仲未諗完，再等一陣。', '我仲整理緊，唔好走。', '諗耐咗少少，就快答你。', '再一陣就講得。'],
  ],
  zh: [
    [
      '讓我想一下。', '我想一下。', '嗯…我琢磨一下。', '整理一下。',
      '稍等我整理一下。', '我琢磨一下。', '馬上就好。', '想一下。',
      '嗯…我琢磨琢磨。', '我整理一下。', '很快想好。', '讓我再琢磨看看。',
    ],
    ['還在想。', '就快好了。', '想完再等一下。', '還差一點。'],
    ['還在想，請再等一會兒。', '我還在整理。', '想得稍久一點。', '再一會兒就能回答。'],
  ],
  ja: [
    [
      'ちょっと考えるね。', 'ちょっと見てみるね。', 'うーん、考えるね。', 'すぐ整えるね。',
      '考え中。', '見てみるね。', 'すぐだよ。', 'ちょっと待ってね。',
      'うーん、見てみる。', '整えてるね。', 'もう少し。', '考えてるね。',
    ],
    ['まだ考え中。', 'もうすぐできる。', '考えはあと少し。', 'もう少し待ってね。'],
    ['まだ考え中、もう少し待ってね。', 'いま整えているところ。', '少し時間がかかってる。', 'あと少しで答えられるよ。'],
  ],
  en: [
    // Owner 2026-12-18 examples; waiting jobs bypass loadingFillerKind silence.
    [
      'Um… let me think.', 'Thinking it over.', 'Give me a moment to think.', 'One moment.',
      'Let me work this out.', 'Thinking.', 'Give me a sec.', 'Let me see.',
      'Um… thinking.', 'Working it out.', 'Almost.', 'Let me check my thoughts.',
    ],
    ['Still thinking.', 'Almost there.', 'One more moment.', 'Nearly done.'],
    ['Still thinking, hang on a little longer.', 'Still putting that together.', 'This one needs a bit more time.', 'The answer is almost ready.'],
  ],
};

/**
 * The two banks, each an ordered list of stages with variants. Index in the
 * outer array = how many waiting lines have already been spoken for this
 * request. The first stage is a light "one moment"; the second admits that it
 * is still going. Nothing past the last stage exists, which bounds a request.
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
 * The second (last) line. Chosen so a 3–6 s wait hears one line, and only a
 * genuinely long wait hears the second — never a stream of them.
 */
export const WAITING_SECOND_LINE_MS = 8_000;

/** The third (long) line. Only a genuinely long wait hears this stall. */
export const WAITING_THIRD_LINE_MS = 14_000;

/** How often the runner re-evaluates; it is not a speech interval. */
export const WAITING_POLL_MS = 250;

/** Smallest stage count across locales and banks: a request can never exceed this. */
export const WAITING_MAX_LINES = Math.min(
  ...(['search', 'think'] as const).flatMap((action) =>
    WAITING_LOCALES.map((locale) => WAITING_BANKS[action][locale].length),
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
  | { action: 'speak'; stage: number; text: string }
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
}

/**
 * The whole policy, as one pure function. The clock is an input, never read
 * here, so tests can pin every boundary.
 */
export function decideWaitingMove(obs: WaitingObservation): WaitingMove {
  if (obs.answerReady) return { action: 'stop', reason: 'answer-ready' };
  if (obs.floorHeld) return { action: 'stop', reason: 'floor-held' };

  const action: WaitingAction = obs.action ?? 'think';
  const stageCount = WAITING_BANKS[action][waitingLocale(obs.locale)].length;
  const spoken = Number.isFinite(obs.linesSpoken)
    ? Math.max(0, Math.floor(obs.linesSpoken))
    : 0;

  if (spoken >= stageCount) {
    // Never cut the last line just to announce that no more are coming.
    return obs.lineSpeaking
      ? { action: 'none', reason: 'line-speaking' }
      : { action: 'stop', reason: 'cap' };
  }
  if (obs.lineSpeaking) return { action: 'none', reason: 'line-speaking' };

  const dueAt = spoken === 0
    ? WAITING_FIRST_LINE_MS
    : spoken === 1
      ? WAITING_SECOND_LINE_MS
      : WAITING_THIRD_LINE_MS;
  if (!Number.isFinite(obs.elapsedMs) || obs.elapsedMs < dueAt) {
    return { action: 'none', reason: spoken === 0 ? 'early' : 'between' };
  }

  const text = waitingLineFor(obs.locale, spoken, obs.requestSeq, action);
  if (!text) return { action: 'none', reason: 'between' };
  return { action: 'speak', stage: spoken, text };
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
}

export type WaitingExternalStop = 'answer' | 'turn-end' | 'interrupt';

export interface WaitingPhaseController {
  /** Begin one wait. Retires and cuts any previous session. */
  start(opts: WaitingStartOptions): number;
  /** The answer / a new turn / a user interrupt arrived: end and cut. */
  stop(reason: WaitingExternalStop): void;
  /** End without touching audio — used when the caller already cut everything. */
  cancel(): void;
  isActive(): boolean;
}

interface WaitingSession {
  id: number;
  locale: string;
  characterId: string;
  requestSeq: number;
  action: WaitingAction;
  voicePin?: string | null;
  startedAt: number;
  linesSpoken: number;
  lineSpeaking: boolean;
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
    session.timer = deps.setTimer(() => {
      session.hasTimer = false;
      session.timer = null;
      tick(session);
    }, WAITING_POLL_MS);
    session.hasTimer = true;
  };

  const tick = (session: WaitingSession): void => {
    if (session.finished || active !== session) return;

    const elapsedMs = deps.now() - session.startedAt;
    const move = decideWaitingMove({
      elapsedMs,
      answerReady: false,
      floorHeld: deps.floorHeld(),
      linesSpoken: session.linesSpoken,
      lineSpeaking: session.lineSpeaking,
      requestSeq: session.requestSeq,
      locale: session.locale,
      action: session.action,
    });

    if (move.action === 'stop') {
      // An answer and a new floor both cut what is ours; a cap never has a
      // line of ours talking (the pure function waits for it first).
      finish(session, true);
      return;
    }

    if (move.action === 'speak') {
      session.linesSpoken += 1;
      session.lineSpeaking = true;
      let promise: Promise<void>;
      try {
        promise = deps.speak(move.text, {
          sessionId: session.id,
          locale: session.locale,
          characterId: session.characterId,
          voicePin: session.voicePin,
        });
      } catch {
        session.lineSpeaking = false;
        schedule(session);
        return;
      }
      void Promise.resolve(promise).then(
        () => {
          if (!session.finished) session.lineSpeaking = false;
        },
        () => {
          if (!session.finished) session.lineSpeaking = false;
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
        startedAt: deps.now(),
        linesSpoken: 0,
        lineSpeaking: false,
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

    isActive(): boolean {
      return active !== null;
    },
  };
}
