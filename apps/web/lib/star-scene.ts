// Star-watching game screen — the session flag and the one exit handshake.
//
// Owner 2026-12-01: "add a quit button for the watch star screen, or it will
// not jump back to normal chat room… make it like a game screen".
//
// The star scene used to be a passive backdrop: `WatchingStarsBackdrop` painted
// stars over the chat that never went away, so there was no way back to the
// room and the chat chrome stayed mixed into the night sky. It is now a screen
// (`components/StarStage.tsx`) with exactly one owner of "the star scene is on
// screen" and exactly one way out: `quitStarScene()`.
//
// Layers subscribe to that one exit event instead of growing their own:
//   - ChatPanel  → stops the `bed-observing-star` audio bed, clears the
//                  now-playing chip and hands the body back to normal idle.
//   - chat page  → unmounts the stage, clears the scene flag, restores chrome.
// Keeping it in one module means a quit cannot half-happen: the flag is cleared
// before anyone is told, so a second quit is a no-op and re-entering is clean.

import { setMiniGameView } from './minigames/session';
import type { Lang } from './prefs';

const EXIT_EVENT = 'amoji:star-scene-exit';

/** Subscribers (ChatPanel's audio/body teardown) — works without a DOM too. */
const listeners = new Set<() => void>();

/** True while the star game screen owns the chat room. */
let active = false;

export function setStarSceneActive(next: boolean): void {
  active = next;
}

export function isStarSceneActive(): boolean {
  return active;
}

/** Fired once per quit, after the flag is already false. */
export function requestStarSceneExit(): void {
  for (const fn of [...listeners]) fn();
  // Also broadcast on window so a listener that only has the DOM (or a test
  // watching the documented seam) can observe the same single exit.
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EXIT_EVENT));
}

/**
 * Subscribe to the quit handshake. Registration is module-local (so it works in
 * node tests) AND mirrored on window (so a sibling layer can join later); the
 * pair fires once per quit either way.
 */
export function subscribeStarSceneExit(fn: () => void): () => void {
  listeners.add(fn);
  if (typeof window === 'undefined') {
    return () => {
      listeners.delete(fn);
    };
  }
  const on = () => fn();
  window.addEventListener(EXIT_EVENT, on);
  return () => {
    listeners.delete(fn);
    window.removeEventListener(EXIT_EVENT, on);
  };
}

/**
 * THE way out of the star screen. Clears the scene flag, then tells the audio
 * and chrome layers to go back to the normal chat room.
 *
 * Camera hand-back: the star framing (distance / yaw / head pitch) belongs to
 * `lib/camera-frame.ts` + `CompanionCanvas`, which another agent owns. So this
 * function never writes camera numbers. What it does own is the shared
 * camera-override channel (`MiniGameView`): clearing it means a quit can never
 * leave the canvas stuck on a game rig. See STAR_CAMERA_HANDOFF below for the
 * single integration point when the star framing mode lands.
 */
export function quitStarScene(): void {
  active = false;
  // Shared override channel, not framing values: drop any stale game rig.
  setMiniGameView(null);
  // STAR_CAMERA_HANDOFF — the ONE integration point (do not invent values here).
  // Today `lib/camera-frame.ts` exports only the normal chat home framing,
  // `DEFAULT_CAMERA_HOME` (`{ lookX: 0, lookY: 1.05, dist: 2.6 }`), which
  // CompanionCanvas already uses as HOME — so on main there is no star framing
  // to undo and a quit needs no camera write at all. When the starview agent's
  // star-framing mode lands (it is NOT on main at r2026-12-01.347), call its
  // off-switch / hand back `DEFAULT_CAMERA_HOME` here, so every exit path
  // (button, Escape, typed turn) restores the room through this one call site.
  requestStarSceneExit();
}

export interface StarSceneCopy {
  /** HUD title — matches the demo chip label (`睇星星` / `看星星` / `星見`). */
  title: string;
  /** Small caps mode chip above the title. */
  mode: string;
  /** One quiet line: this screen is not a task. */
  hint: string;
}

const COPY: Record<Lang, StarSceneCopy> = {
  yue: {
    title: '睇星星',
    mode: '星空模式',
    hint: '冇任務，冇掣。淨係陪你仰望。',
  },
  zh: {
    title: '看星星',
    mode: '星空模式',
    hint: '没有任务，没有按钮。只是陪你看星星。',
  },
  ja: {
    title: '星見',
    mode: '星空モード',
    hint: 'タスクもボタンもなし。ただ一緒に空を見る。',
  },
  en: {
    // Same word as the demo chip (`demoPhaseLabel('watchingStars', 'en')`), so
    // the screen the chip opens is labelled the chip that opened it.
    title: 'Stars',
    mode: 'Star mode',
    hint: 'No tasks, no buttons — just the sky and me.',
  },
};

export function starSceneCopy(lang: Lang): StarSceneCopy {
  return COPY[lang] ?? COPY.en;
}
