/**
 * Hand-drag shy reaction.
 *
 * Owner 2026-12-07 (verbatim):
 *   "if drag the hand, say something showing the character is shy, very shy"
 *
 * This is a DELIBERATE gesture, not a poke stream. The canvas already owns the
 * distinction: a pointer that lands within `GRAB_PX` of a projected hand bone
 * starts `handDrag`, pulls that arm on the camera plane, and returns before the
 * orbit branch — so dragging her hand never rotates the camera (Bible rule 4 is
 * untouched). What was missing was a line: the old hand grab was SFX-only.
 *
 * The owner now asks for the opposite for a DRAG. So the split is:
 *   · quick tap on the hand  → the existing poke reaction / grab SFX only
 *   · hand dragged (or held) → one shy line, escalating with repeated drags
 *   · one-finger drag elsewhere → camera orbit, never a shy line
 *
 * Escalation is a pure function of the drag count so a test can pin it:
 *   drag 1 → tier 1 (flustered)
 *   drag 2 → tier 2 (more bashful)
 *   drag 3+ → tier 3 (very shy, cycling variants)
 * A run expires 20 s after the last drag, so a later drag starts flustered
 * again instead of being permanently maxed out.
 *
 * The shy line never touches the 1-in-5 poke cadence: `lib/poke-response-cadence.ts`
 * gates only the automatic spoken POKE response. A drag is a separate gesture,
 * so every drag may speak while pokes 1–4 stay silent. The poke impact SFX
 * still interrupts this line and resumes it through the existing voice path.
 */

import type { Lang } from './prefs';

/** Movement (CSS px) on a grabbed hand that turns the grab into a drag. */
export const SHY_HAND_DRAG_MOVE_PX = 18;

/** A still hold on the hand this long is a shy beat too (accessible path). */
export const SHY_HAND_DRAG_HOLD_MS = 600;

/** Silence after the last drag that resets the escalation to tier 1. */
export const SHY_HAND_DRAG_RESET_MS = 20_000;

/** Mood reused for the face/body: the existing embarrassment expression. */
export const SHY_HAND_MOOD = { embarrassment: 0.95 } as const;

export type ShyHandTier = 1 | 2 | 3;

export interface ShyHandProbe {
  /** The pointer went down on a hand bone (the canvas' `handDrag`). */
  onHand: boolean;
  /** Movement since pointerdown, CSS px. */
  movedPx: number;
  /** Time since pointerdown, ms. */
  heldMs: number;
}

/**
 * True once a hand grab has become a deliberate drag or a deliberate hold.
 * It is NEVER true for a pointer that did not land on the hand, which is what
 * keeps a camera orbit from ever emitting a shy line.
 */
export function shouldShyHandDrag({ onHand, movedPx, heldMs }: ShyHandProbe): boolean {
  if (!onHand) return false;
  return movedPx >= SHY_HAND_DRAG_MOVE_PX || heldMs >= SHY_HAND_DRAG_HOLD_MS;
}

export type HandTouchKind = 'none' | 'tap' | 'drag';

/**
 * Classify one completed hand touch for tests and callers.
 * `tap` is the poke-style quick, still contact; `drag` is the shy gesture.
 */
export function classifyHandTouch({
  onHand,
  movedPx,
  heldMs,
}: ShyHandProbe): HandTouchKind {
  if (!onHand) return 'none';
  if (shouldShyHandDrag({ onHand, movedPx, heldMs })) return 'drag';
  if (movedPx <= 8 && heldMs < 350) return 'tap';
  return 'none';
}

/** Escalation tier for a 1-based drag count in the current run. */
export function shyHandTierFor(dragCount: number): ShyHandTier {
  const n = Math.max(1, Math.trunc(dragCount));
  if (n <= 1) return 1;
  if (n === 2) return 2;
  return 3;
}

export interface ShyHandDragState {
  /** Drags in the current run, starting at 1. */
  count: number;
  /** Timestamp of the most recent drag (ms), or null before the first. */
  lastDragAt: number | null;
}

export const EMPTY_SHY_HAND_DRAG: Readonly<ShyHandDragState> = Object.freeze({
  count: 0,
  lastDragAt: null,
});

export interface ShyHandDragStep {
  state: ShyHandDragState;
  count: number;
  tier: ShyHandTier;
}

/**
 * Pure escalation step with an injected clock (no fake timers needed in tests).
 * Exactly 20_000 ms since the last drag starts a fresh run; a backwards clock
 * also starts fresh so a bogus timestamp can never freeze her at tier 3.
 */
export function advanceShyHandDrag(
  state: Readonly<ShyHandDragState>,
  now: number,
): ShyHandDragStep {
  const idleFor = state.lastDragAt === null ? 0 : now - state.lastDragAt;
  const expired = state.lastDragAt !== null
    && (idleFor >= SHY_HAND_DRAG_RESET_MS || idleFor < 0);
  const count = (expired ? 0 : state.count) + 1;
  return {
    state: { count, lastDragAt: now },
    count,
    tier: shyHandTierFor(count),
  };
}

/**
 * Hand-written shy lines, one bank per escalation tier.
 *
 * `yue` is written the way a Hong Kong speaker actually flusters out loud, not
 * translated from `zh`; `zh` follows the app's Simplified UI copy; `ja` is
 * natural spoken Japanese. Every line is a complete utterance (no bare body
 * part, no template slot) so it cannot read as a placeholder.
 */
export const SHY_HAND_LINES: Record<Lang, Record<ShyHandTier, readonly string[]>> = {
  yue: {
    1: [
      '喂呀……你、你拉住我隻手做咩呀？我未準備好㗎。',
      '哎呀，隻手畀你捉住咗……我個心突然跳得好快。',
      '你咁樣拖住我，我塊面即刻熱晒……放手先啦，好冇？',
    ],
    2: [
      '仲拖？我、我已經好怕醜喇……你再拖我真係會面紅㗎。',
      '唔好再拉啦……我明明想縮手，點解又唔捨得放？',
      '你捉得咁實，我連望你都唔敢……呢個算唔算你欺負我呀？',
    ],
    3: [
      '夠喇夠喇……你仲拖？我成塊面都紅晒喇，你係咪想我搵窿捐呀？',
      '我、我講唔到嘢喇……你隻手咁暖，我個心跳到亂晒龍，唔好再拖啦好冇？',
      '你再拖落去，我真係會忍唔住笑住鬧你㗎……我而家已經好怕醜好怕醜喇。',
    ],
  },
  zh: {
    1: [
      '喂呀……你、你拉着我的手做什么呀？我还没准备好。',
      '哎呀，手被你捉住了……我的心突然跳得好快。',
      '你这样牵着我的手，我的脸一下就热了……先放开啦，好不好？',
    ],
    2: [
      '还拉？我、我已经很害羞了……你再拉我真的会脸红哦。',
      '别再拉啦……我明明想缩手，为什么又舍不得放？',
      '你捉得这么紧，我连看都不敢看你……这算不算你在欺负我呀？',
    ],
    3: [
      '够了够了……你还拉？我整张脸都红透了，你是想让我躲起来吗？',
      '我、我说不出话了……你的手好暖，我的心跳全乱了，别再拉了好不好？',
      '你再这样拉下去，我真的会笑着骂你哦……我现在已经害羞得不行了。',
    ],
  },
  ja: {
    1: [
      'えっ……て、手を握ってどうしたの？心の準備がまだできてないよ。',
      'あっ、手をつかまれちゃった……急に胸がドキドキしてきた。',
      'そんなふうに手を引っ張られたら、顔が熱くなっちゃう……先に離して、ね？',
    ],
    2: [
      'まだ引っ張るの？も、もう恥ずかしいよ……本当に顔が赤くなっちゃう。',
      'もう引っ張らないで……手を引っ込めたいのに、なんで離したくないんだろう。',
      'そんなに強く握られたら、顔も見られないよ……これって、いじめてるの？',
    ],
    3: [
      'もう、もう……まだ引っ張るの？顔が真っ赤だよ、隠れたいくらい恥ずかしい。',
      'わ、私、言葉が出ない……手が温かくて、心臓がばらばらになりそう。もう離して？',
      'これ以上引っ張ったら、笑いながら怒っちゃうよ……今もう、すごく恥ずかしいんだから。',
    ],
  },
  en: {
    1: [
      "Wait—you're holding my hand? I—I wasn't ready for that.",
      'Oh! You caught my hand… my heart just started racing.',
      'Holding my hand like that makes my face go warm… let go first, okay?',
    ],
    2: [
      "Still pulling? I—I'm already so shy… keep going and I'll really blush.",
      "Don't pull anymore… I want to pull my hand back, so why can't I let go?",
      "You're holding on so tight I can't even look at you… is this you teasing me?",
    ],
    3: [
      "Okay, okay—you're still pulling? My whole face is burning. Do you want me to hide?",
      "I—I can't even talk… your hand is so warm and my heart is a mess. Please stop pulling?",
      "Keep this up and I'll laugh while I scold you… I'm already so, so shy right now.",
    ],
  },
};

/**
 * Deterministic line for a drag count. Same lang + count always yields the same
 * line (no Math.random), so the escalation test can assert exact strings.
 * Tier 3 cycles its variants, so consecutive drags never repeat a sentence.
 */
export function shyHandDragLine(lang: Lang, dragCount: number): string {
  const tier = shyHandTierFor(dragCount);
  const bank = SHY_HAND_LINES[lang] ?? SHY_HAND_LINES.en;
  const list = bank[tier];
  const n = Math.max(1, Math.trunc(dragCount));
  const i = tier === 3 ? (n - 3) % list.length : (n - 1) % list.length;
  return list[i]!;
}
