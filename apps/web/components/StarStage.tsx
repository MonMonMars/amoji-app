'use client';

// The star-watching SCREEN — not a backdrop.
//
// Owner 2026-12-01: "add a quit button for the watch star screen, or it will
// not jump back to normal chat room. and please hide other functions buttons or
// will have mixed. make it like a game screen, like the other game, use a
// unique UI".
//
// So this is the fourth sibling of MiniGameOverlay's family: a full-screen game
// screen that owns its own frame, vignette, HUD type and exit control, and that
// mounts the night sky (WatchingStarsBackdrop keeps its `active` contract — the
// sky agent is turning its internals into a star map).
//
// TWO LAYERS, and the split is load-bearing:
//   z-[4]  the sky wash + vignette + scrims, BELOW her
//   z-50   the HUD frame + quit + title + footer, ABOVE everything
// `CompanionCanvas` raises itself to `z-[5]` only while `stargazing` is on (see
// its r334 comment), so she must sit BETWEEN these two layers to get the
// owner's "big head side view watching upward, right next to you" shot. One
// opaque z-50 wrapper around the sky would bury her behind a star gradient —
// exactly what this component did in r347 before the two-layer fix.
//
// Deliberate difference from the action games: both layers are
// `pointer-events-none` (only the quit control opts back in). Tag and Lane
// capture the pointer because you steer the avatar; stargazing has no avatar to
// steer, and the sky agent is turning WatchingStarsBackdrop into a draggable
// star map — its own root can opt into `pointer-events-auto` without these
// wrappers eating the gesture first. The chrome is still gone — hiding buttons
// is a page-level mode flag, not pointer capture.
//
// No hooks on purpose: it is a pure function of its props, which lets the test
// walk the element tree and invoke the real quit handler without a DOM.

import WatchingStarsBackdrop from './WatchingStarsBackdrop';
import { uiCopy } from '../lib/minigames/lines';
import { quitStarScene, starSceneCopy } from '../lib/star-scene';
import { watchingStarsIntroLine } from '../lib/watching-stars';
import type { Lang } from '../lib/prefs';

export interface StarStageProps {
  active: boolean;
  lang: Lang;
  /** Called after the scene flag is cleared so the page can drop its state. */
  onQuit?: () => void;
}

/** Viewfinder brackets — the thing that reads "game screen" at a glance. */
function CornerBrackets() {
  const arm = 'pointer-events-none absolute h-9 w-9 border-sky-200/30 sm:h-11 sm:w-11';
  return (
    <div aria-hidden className="pointer-events-none absolute inset-3 sm:inset-5">
      <span className={`${arm} left-0 top-0 border-l border-t rounded-tl-md`} />
      <span className={`${arm} right-0 top-0 border-r border-t rounded-tr-md`} />
      <span className={`${arm} bottom-0 left-0 border-b border-l rounded-bl-md`} />
      <span className={`${arm} bottom-0 right-0 border-b border-r rounded-br-md`} />
    </div>
  );
}

export default function StarStage({ active, lang, onQuit }: StarStageProps) {
  if (!active) return null;

  const copy = starSceneCopy(lang);
  // Quit label reuses the shared mini-game back string ("Back to chat" /
  // 返去傾偈 / 返回聊天 / チャットに戻る) so the whole family reads the same.
  const ui = uiCopy(lang);

  const quit = () => {
    // Clears the scene flag first, then tells audio + chrome to go home.
    quitStarScene();
    onQuit?.();
  };

  return (
    <>
      {/* ---- LAYER 1 · the sky, BELOW her -------------------------------- */}
      <div
        data-testid="starwatch-sky"
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[4] overflow-hidden"
      >
        <WatchingStarsBackdrop active />
        {/* Cinematic vignette + soft top/bottom scrim. They live with the sky
            (not over her) so the frame never darkens the close-up; the HUD
            pills carry their own black/45 + blur for legibility. */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_38%,rgba(2,4,12,0.72)_100%)]" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#02040c]/85 via-[#02040c]/35 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#02040c]/90 via-[#02040c]/40 to-transparent" />
      </div>

      {/* ---- LAYER 2 · the HUD, ABOVE everything ------------------------- */}
      <section
        data-testid="starwatch-stage"
        data-star-scene="active"
        aria-label={copy.title}
        className="pointer-events-none fixed inset-0 z-50 overflow-hidden text-white"
      >
        <CornerBrackets />

        {/* ---- HUD: quit (left) · mode + title (center) · sky signal (right) ---- */}
        <div
          className="absolute inset-x-0 top-0 flex items-start justify-between gap-3"
          style={{
            paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
            paddingLeft: 'max(1rem, env(safe-area-inset-left))',
            paddingRight: 'max(1rem, env(safe-area-inset-right))',
          }}
        >
          <button
            type="button"
            data-testid="starwatch-quit"
            data-dev="SWQ1"
            aria-label={ui.back}
            title={ui.back}
            onClick={quit}
            autoFocus
            className="ui-btn pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 bg-black/55 px-4 text-sm font-semibold tracking-wide backdrop-blur-md hover:bg-black/70"
          >
            <span aria-hidden className="text-base leading-none">←</span>
            <span>{ui.back}</span>
          </button>

          <div className="pointer-events-none min-w-0 flex-1 text-center">
            <p className="text-[10px] font-bold uppercase tracking-[0.32em] text-sky-100/70">{copy.mode}</p>
            <h2
              data-testid="starwatch-title"
              className="mt-1 truncate text-xl font-semibold tracking-[0.14em] text-white drop-shadow-[0_2px_12px_rgba(120,160,255,0.45)] sm:text-2xl"
            >
              {copy.title}
            </h2>
          </div>

          {/* Decorative only — no words, so it needs no translation and never
              competes with the mode label above the title. */}
          <p
            aria-hidden
            className="pointer-events-none mt-1 flex h-11 items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-3 backdrop-blur-md"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-sky-200/40" />
            <span className="h-1 w-1 rounded-full bg-sky-200/70" />
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-100" />
          </p>
        </div>

        {/* ---- Footer HUD: one quiet line, no controls besides quit ---- */}
        <div
          className="absolute inset-x-0 bottom-0 flex justify-center px-4"
          style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
        >
          <div
            data-testid="starwatch-hint"
            className="pointer-events-none max-w-[min(100%,26rem)] rounded-2xl border border-white/10 bg-black/45 px-5 py-3 text-center backdrop-blur-md"
          >
            <p className="text-sm leading-relaxed text-white/85">{copy.hint}</p>
            <p className="mt-1 text-xs leading-relaxed text-white/55">{watchingStarsIntroLine(lang)}</p>
          </div>
        </div>
      </section>
    </>
  );
}
