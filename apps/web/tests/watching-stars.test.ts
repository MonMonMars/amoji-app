import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import WatchingStarsBackdrop from '../components/WatchingStarsBackdrop';
import { DEMO_PHASE_BUTTONS, demoPhaseLabel, demoPhasePrimaryPrompt } from '../lib/demo-phase';
import {
  WATCHING_STARS_BED_CLIP_ID,
  WATCHING_STARS_DEMO_ID,
  isWatchingStarsAsk,
  watchingStarsIntroLine,
} from '../lib/watching-stars';
import { PERFORMANCE_CLIPS } from '../lib/performance-clips';
import { DEMO_PHASE_TO_REPLY_MODE } from '../lib/reply-mode';
import { starSceneCopy } from '../lib/star-scene';
import { LANGS } from '../lib/prefs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PANEL = fs.readFileSync(path.join(ROOT, 'components/ChatPanel.tsx'), 'utf8');
const CHAT_PAGE = fs.readFileSync(path.join(ROOT, 'app/chat/page.tsx'), 'utf8');

describe('watching stars demo chip', () => {
  it('registers chip id and yue label', () => {
    const btn = DEMO_PHASE_BUTTONS.find((b) => b.id === WATCHING_STARS_DEMO_ID);
    expect(btn).toBeDefined();
    expect(demoPhaseLabel(WATCHING_STARS_DEMO_ID, 'yue')).toBe('睇星星');
    expect(demoPhasePrimaryPrompt(btn!, 'yue')).toBe('一齊睇星星');
  });

  it('binds the owner Observing the Star bed clip', () => {
    const clip = PERFORMANCE_CLIPS.find((c) => c.id === WATCHING_STARS_BED_CLIP_ID);
    expect(clip?.file).toContain('bed-observing-star.mp3');
    expect(WATCHING_STARS_BED_CLIP_ID).toBe('bed-observing-star');
  });

  it('maps demo chip to music reply mode (short talk + long listen)', () => {
    expect(DEMO_PHASE_TO_REPLY_MODE[WATCHING_STARS_DEMO_ID]).toBe('music');
  });

  it('detects stargaze prompts for routing tests', () => {
    expect(isWatchingStarsAsk('一齊睇星星')).toBe(true);
    expect(isWatchingStarsAsk('watch the stars with me')).toBe(true);
    expect(isWatchingStarsAsk('今日天氣點呀？')).toBe(false);
  });

  it('ChatPanel fast-path wires bed + overlay without LLM placeholder', () => {
    expect(PANEL).toContain("id === WATCHING_STARS_DEMO_ID");
    expect(PANEL).toContain('WATCHING_STARS_BED_CLIP_ID');
    expect(PANEL).toContain('watchingStarsIntroLine');
    expect(PANEL).toContain('onWatchingStarsActive?.(false)');
    expect(PANEL).not.toMatch(/watchingStars[\s\S]{0,80}setThinkingPose\(true\)/);
  });

  // r2026-12-01.342 — the scene is a SCREEN now (components/StarStage.tsx), not
  // a passive backdrop, so the night sky has one owner and a quit that works.
  it('the chat page mounts StarStage and the scene flag, not a bare backdrop', () => {
    expect(CHAT_PAGE).toContain("import StarStage from '../../components/StarStage'");
    expect(CHAT_PAGE).toContain('<StarStage');
    expect(CHAT_PAGE).toContain('active={starScene}');
    expect(CHAT_PAGE).toContain('onWatchingStarsActive={onWatchingStarsActive}');
    // Two owners of the sky would double-paint it.
    expect(CHAT_PAGE).not.toContain('<WatchingStarsBackdrop');
  });

  it('the stage is the only place WatchingStarsBackdrop is mounted', () => {
    const STAGE = fs.readFileSync(path.join(ROOT, 'components/StarStage.tsx'), 'utf8');
    expect(STAGE).toContain('<WatchingStarsBackdrop active />');
  });

  it('enter/leave keeps the module flag and React state in step', () => {
    expect(CHAT_PAGE).toContain('setStarSceneActive(next);');
    expect(CHAT_PAGE).toContain('setWatchingStars(next);');
    expect(CHAT_PAGE).toContain('if (!next && wasActive) quitStarScene();');
  });

  // r2026-12-01.348 — the camera hand-back is the PROP, and it must be driven
  // by the same state the quit clears. `stargazing` (r345) eases the close-up
  // in and back out to `chatHome`; if quit cleared a different flag she would
  // stay in the star close-up forever with the chat chrome back.
  it('quitting flips the same state that drives the stargazing close-up', () => {
    expect(CHAT_PAGE).toContain('stargazing={watchingStars}');
    expect(CHAT_PAGE).toContain('onQuit={() => setWatchingStars(false)}');
    expect(CHAT_PAGE).toContain('setWatchingStars(false);');
  });

  it('the scene label still matches the demo chip label in every language', () => {
    for (const { id } of LANGS) {
      expect(starSceneCopy(id).title).toBe(demoPhaseLabel(WATCHING_STARS_DEMO_ID, id));
    }
  });

  it('yue intro is companion tone, not a lecture', () => {
    const line = watchingStarsIntroLine('yue');
    expect(line).toMatch(/一齊|陪/);
    expect(line).not.toMatch(/天文課|科普|星座名|lecture about/i);
  });
});

// The sky itself: real catalogue, real projection, real gestures. Behaviour is
// covered by sky-projection/sky-catalogue/sky-view/sky-orientation tests; here
// we pin the wiring and the pointer-events contract.
describe('watching stars sky', () => {
  const BACKDROP = fs.readFileSync(path.join(ROOT, 'components/WatchingStarsBackdrop.tsx'), 'utf8');

  it('renders nothing while the scene is inactive, so it can never eat a chat tap', () => {
    expect(renderToStaticMarkup(createElement(WatchingStarsBackdrop, { active: false }))).toBe('');
    expect(BACKDROP).toContain('if (!active) return null');
  });

  it('renders the sky canvas while active', () => {
    const html = renderToStaticMarkup(createElement(WatchingStarsBackdrop, { active: true }));
    expect(html).toContain('data-testid="watching-stars-backdrop"');
    expect(html).toContain('watching-stars-canvas');
  });

  it('keeps the root click-through and opts only the canvas into pointer events', () => {
    const html = renderToStaticMarkup(createElement(WatchingStarsBackdrop, { active: true }));
    expect(html).toMatch(/pointer-events-none fixed inset-0/);
    expect(html).toContain('pointer-events-auto');
    expect(html).toContain('touch-none');
  });

  it('adds no z-index, so the stage HUD and its quit stay painted on top', () => {
    // Since #654 the sky is a CHILD of the z-50 StarStage. A z-[4] here would
    // lift the (opaque) sky above the HUD and bury the quit button.
    const html = renderToStaticMarkup(createElement(WatchingStarsBackdrop, { active: true }));
    expect(html).not.toMatch(/\bz-\[/);
    expect(html).not.toMatch(/\bz-\d+\b/);
  });

  it('draws the real catalogue instead of the old random particle field', () => {
    expect(BACKDROP).not.toContain('SceneFX');
    expect(BACKDROP).not.toContain('fx="stars"');
    expect(BACKDROP).toContain('visibleShippedSky');
    expect(BACKDROP).toContain('resolveSkyObserver');
  });

  it('pans on drag and zooms on wheel through the clamped helpers', () => {
    expect(BACKDROP).toContain('dragView(');
    expect(BACKDROP).toContain('zoomView(');
    expect(BACKDROP).toContain("addEventListener('wheel', onWheel, { passive: false })");
    // At a FOV limit the wheel must fall through to the page.
    expect(BACKDROP).toContain('if (!changed) return;');
  });

  it('leaves the PC middle-drag camera gesture alone', () => {
    expect(BACKDROP).toMatch(/e\.pointerType === 'mouse' && e\.button !== 0/);
  });

  it('publishes the view to the shared orientation store the camera reads', () => {
    expect(BACKDROP).toContain("from '../lib/sky-orientation'");
    expect(BACKDROP).toContain('setSkyOrientation(');
    expect(BACKDROP).toContain('getSkyOrientation()');
  });

  it('never adds a second dependency manifest', () => {
    expect(fs.existsSync(path.join(ROOT, 'package-lock.json'))).toBe(false);
    expect(fs.existsSync(path.join(ROOT, '../../package-lock.json'))).toBe(false);
    expect(fs.existsSync(path.join(ROOT, '../../apps/web/package-lock.json'))).toBe(false);
  });
});