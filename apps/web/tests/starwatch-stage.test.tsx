// Star-watching is a SCREEN, not a backdrop (owner 2026-12-01).
//
// These tests render the real component and invoke the real quit handler, so
// "the quit button works" is proved by the exit path running — not by a label
// existing. No DOM environment is shipped in this repo, so the element tree is
// walked directly (StarStage is hook-free on purpose) and static markup is used
// for the rendered-shape assertions.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import StarStage from '../components/StarStage';
import { getMiniGameView, setMiniGameView } from '../lib/minigames/session';
import type { MiniGameView } from '../lib/minigames/types';
import { uiCopy } from '../lib/minigames/lines';
import { LANGS } from '../lib/prefs';
import {
  isStarSceneActive,
  quitStarScene,
  requestStarSceneExit,
  setStarSceneActive,
  starSceneCopy,
  subscribeStarSceneExit,
} from '../lib/star-scene';

interface El {
  type: unknown;
  props: Record<string, unknown>;
}

/** Depth-first search for an element by `data-testid` — no DOM required. */
function findElement(node: unknown, testid: string): El | null {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const child of node) {
      const hit = findElement(child, testid);
      if (hit) return hit;
    }
    return null;
  }
  const el = node as El;
  if (!el.props || typeof el.props !== 'object') return null;
  if (el.props['data-testid'] === testid) return el;
  return findElement(el.props.children, testid);
}

function renderStage(active: boolean, lang: Parameters<typeof starSceneCopy>[0] = 'en', onQuit?: () => void) {
  return StarStage({ active, lang, onQuit }) as unknown;
}

beforeEach(() => {
  setStarSceneActive(false);
  setMiniGameView(null);
});

describe('star screen is off by default', () => {
  it('renders nothing and leaves the scene flag false until the demo starts', () => {
    expect(isStarSceneActive()).toBe(false);
    expect(StarStage({ active: false, lang: 'en' })).toBeNull();
    const markup = renderToStaticMarkup(<StarStage active={false} lang="en" />);
    expect(markup).toBe('');
    expect(markup).not.toContain('starwatch-quit');
  });
});

describe('quit control exists and truly exits', () => {
  it('renders a labelled quit button on the stage', () => {
    const markup = renderToStaticMarkup(<StarStage active lang="en" />);
    expect(markup).toContain('data-testid="starwatch-stage"');
    expect(markup).toContain('data-testid="starwatch-quit"');
    // The control is named, not an unlabelled glyph.
    expect(markup).toContain(`aria-label="${uiCopy('en').back}"`);
  });

  it('invoking quit runs the exit path: flag cleared, exit event fired, page notified', () => {
    const exits = vi.fn();
    const unsub = subscribeStarSceneExit(exits);
    const onQuit = vi.fn();
    setStarSceneActive(true);

    const button = findElement(renderStage(true, 'en', onQuit), 'starwatch-quit');
    expect(button, 'quit control must be rendered while the stage is active').not.toBeNull();
    expect(button!.type).toBe('button');
    expect(button!.props.onClick).toBeTypeOf('function');

    (button!.props.onClick as () => void)();

    expect(onQuit).toHaveBeenCalledTimes(1);
    expect(exits).toHaveBeenCalledTimes(1);
    expect(isStarSceneActive()).toBe(false);
    unsub();
  });

  it('clears the star-scene flag so re-entering and quitting repeats cleanly', () => {
    const exits = vi.fn();
    const unsub = subscribeStarSceneExit(exits);

    for (let round = 0; round < 3; round++) {
      setStarSceneActive(true);
      expect(isStarSceneActive()).toBe(true);
      const button = findElement(renderStage(true), 'starwatch-quit');
      (button!.props.onClick as () => void)();
      expect(isStarSceneActive(), `round ${round} must leave the scene off`).toBe(false);
    }

    expect(exits).toHaveBeenCalledTimes(3);
    unsub();
  });

  it('quit is idempotent — a second exit cannot leave a half-torn-down scene', () => {
    const exits = vi.fn();
    const unsub = subscribeStarSceneExit(exits);
    setStarSceneActive(true);
    quitStarScene();
    quitStarScene();
    expect(isStarSceneActive()).toBe(false);
    expect(exits).toHaveBeenCalledTimes(2);
    unsub();
  });
});

describe('night sky stays a child with its existing contract', () => {
  it('mounts WatchingStarsBackdrop with active, inside the game stage', () => {
    const markup = renderToStaticMarkup(<StarStage active lang="en" />);
    expect(markup).toContain('data-testid="watching-stars-backdrop"');
    // Fullscreen game stage, same layer family as MiniGameOverlay.
    expect(markup).toContain('fixed inset-0 z-50');
    // Sky owns its own pointer handling; only the HUD opts back in.
    expect(markup).toContain('pointer-events-none');
  });

  it('keeps the sky UNDER her and only the HUD over her', () => {
    // Her stargazing close-up (r345) is the canvas at `z-[5]`, raised above the
    // backdrop only while `stargazing` is on. So the sky wash must stay at
    // `z-[4]`: an opaque z-50 wrapper around it buries the owner's "big head
    // side view, right next to you" shot behind a star gradient (r347 did).
    const markup = renderToStaticMarkup(<StarStage active lang="en" />);
    const sky = markup.slice(markup.indexOf('data-testid="starwatch-sky"'));
    const skyTag = sky.slice(0, sky.indexOf('>'));
    expect(skyTag).toContain('fixed inset-0 z-[4]');
    expect(skyTag).not.toContain('z-50');
    // …and the HUD is the only layer above everything.
    const stage = markup.slice(markup.indexOf('data-testid="starwatch-stage"'));
    expect(stage.slice(0, stage.indexOf('>'))).toContain('fixed inset-0 z-50');
    // The vignette/scrims ride with the sky so they can never darken her.
    expect(sky).toContain('radial-gradient');
    expect(stage).not.toContain('radial-gradient');
  });

  it('looks like a screen, not chat: no composer, no history, own HUD', () => {
    const markup = renderToStaticMarkup(<StarStage active lang="en" />);
    expect(markup).toContain('data-testid="starwatch-title"');
    expect(markup).toContain('data-testid="starwatch-hint"');
    expect(markup).not.toContain('placeholder=');
    expect(markup).not.toContain('chat-history-scrim');
  });
});

describe('copy is localised in all four shipped languages', () => {
  const ids = LANGS.map((l) => l.id);

  it('covers every language with a distinct title', () => {
    const titles = new Set<string>();
    for (const id of ids) {
      const copy = starSceneCopy(id);
      expect(copy.title.trim(), `${id} title`).not.toBe('');
      expect(copy.mode.trim(), `${id} mode`).not.toBe('');
      expect(copy.hint.trim(), `${id} hint`).not.toBe('');
      titles.add(copy.title);
    }
    expect(titles.size).toBe(new Set(ids).size);
  });

  it('the quit label follows the shared mini-game i18n, never hardcoded English', () => {
    for (const id of ids) {
      const markup = renderToStaticMarkup(<StarStage active lang={id} />);
      expect(markup).toContain(`aria-label="${uiCopy(id).back}"`);
    }
    // Non-English stages must not leak the English title or quit label.
    const en = uiCopy('en').back;
    for (const id of ids) {
      if (id === 'en') continue;
      expect(uiCopy(id).back).not.toBe(en);
    }
  });
});

describe('the page hides chat chrome with the scene flag and restores it on quit', () => {
  const page = readFileSync(join(__dirname, '../app/chat/page.tsx'), 'utf8');
  const panel = readFileSync(join(__dirname, '../components/ChatPanel.tsx'), 'utf8');

  it('one flag ORs into the existing mini-game chrome switch', () => {
    expect(page).toContain('const chromeHidden = gameChromeHidden || starScene;');
    // Top bar, settings sheet, dev panel, notice and the poke rails all ride it.
    expect(page).toContain('{!chromeHidden && (');
    expect(page).toContain('{notice && !chromeHidden &&');
    expect(page).toContain('{bootReady && !chromeHidden && !inStory && !leaving && (');
  });

  it('the chat panel renders no history/mic/composer while the stage owns the room', () => {
    expect(panel).toContain('if (starSceneActive) return null;');
    expect(page).toContain('starSceneActive={starScene}');
  });

  it('quitting tears the audio bed + body down before chrome comes back', () => {
    const idx = panel.indexOf('subscribeStarSceneExit(');
    expect(idx).toBeGreaterThan(-1);
    const slice = panel.slice(idx, idx + 600);
    expect(slice).toContain('stopSpeaking()');
    expect(slice).toContain('endPerformanceMusic()');
    expect(slice).toContain('showTrack(null)');
    expect(slice).toContain('clearMove()');
    expect(slice).toContain('clearPerfMotionProfile()');
  });

  it('Escape is a second quit path, captured above the chat controls', () => {
    expect(page).toContain("if (e.key !== 'Escape') return;");
    expect(page).toContain('quitStarScene()');
    expect(page).toContain("addEventListener('keydown', onKey, true)");
  });

  it('entering the scene sets the module flag both ways', () => {
    expect(page).toContain('setStarSceneActive(next);');
    expect(page).toContain('if (!next && wasActive) quitStarScene();');
  });
});

describe('the exit event is the single handshake', () => {
  it('notifies every subscriber exactly once per request', () => {
    const a = vi.fn();
    const b = vi.fn();
    const unsubA = subscribeStarSceneExit(a);
    const unsubB = subscribeStarSceneExit(b);
    requestStarSceneExit();
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
    unsubA();
    requestStarSceneExit();
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(2);
    unsubB();
  });
});

describe('quit hands the camera back through the shared override channel', () => {
  it('drops a stale game rig so the canvas cannot stay on a game frame', () => {
    // The star framing itself belongs to `lib/camera-frame.ts` + CompanionCanvas
    // (not this branch), so the only framing state this screen may own is the
    // shared `MiniGameView` override: a quit must clear it, never write numbers.
    setMiniGameView({ kind: 'tag', phase: 'playing' } as unknown as MiniGameView);
    expect(getMiniGameView()).not.toBeNull();

    setStarSceneActive(true);
    quitStarScene();

    expect(getMiniGameView()).toBeNull();
  });
});
