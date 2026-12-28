// J-227 — the music-rail notice must never linger over the chat box.
//
// Owner 2026-12-27, verbatim:
//   "Mixkit 封鎖咗原本嗰段 preview（403），改播內置嘅「Jay」。
//    This pop up won't disappear and continue Blocking the chat box and
//    cannot see the words."
//
// This suite pins the lifetime model and the wiring:
//   1. the notice auto-dismisses after a short lifetime;
//   2. it can be dismissed by tap (accessible close button);
//   3. it is rendered in flow below the rail, its container is
//      pointer-events-none, and only the close button is pointer-events-auto;
//   4. it is cleared when a bed plays/stops or a new tap lands;
//   5. a 403 fallback still tells the owner which bed took over (once, briefly).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ChatMusicRail from '../components/ChatMusicRail';
import {
  MUSIC_RAIL_FALLBACK_PENDING_MS,
  MUSIC_RAIL_NOTICE_MS,
  railFallbackStillPending,
  railNoticeRemainingMs,
  reduceMusicRailNotice,
  type MusicRailNoticeState,
} from '../lib/music-rail-notice';
import {
  railDanceNote,
  railFailedNote,
  railFallbackNote,
  railNoticeDismissAria,
} from '../lib/music-rail-text';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => fs.readFileSync(path.join(WEB, rel), 'utf8');

describe('music-rail notice lifetime (pure)', () => {
  it('expires after the short lifetime and never before it', () => {
    const shown = reduceMusicRailNotice(null, { type: 'show', text: 'hello', now: 1_000 });
    expect(shown).toEqual({ text: 'hello', seq: 1, shownAt: 1_000 });
    expect(MUSIC_RAIL_NOTICE_MS).toBeGreaterThanOrEqual(3_000);
    expect(MUSIC_RAIL_NOTICE_MS).toBeLessThanOrEqual(4_500);
    expect(reduceMusicRailNotice(shown, { type: 'expire', now: 1_000 + MUSIC_RAIL_NOTICE_MS - 1 })).toBe(shown);
    expect(reduceMusicRailNotice(shown, { type: 'expire', now: 1_000 + MUSIC_RAIL_NOTICE_MS })).toBeNull();
  });

  it('dismiss and clear remove the notice immediately', () => {
    const shown = reduceMusicRailNotice(null, { type: 'show', text: 'x', now: 5 });
    expect(reduceMusicRailNotice(shown, { type: 'dismiss' })).toBeNull();
    expect(reduceMusicRailNotice(shown, { type: 'clear' })).toBeNull();
    expect(reduceMusicRailNotice(null, { type: 'clear' })).toBeNull();
  });

  it('re-showing the same text restarts the timer instead of leaking state', () => {
    const first = reduceMusicRailNotice(null, { type: 'show', text: 'same', now: 100 })!;
    const second = reduceMusicRailNotice(first, { type: 'show', text: 'same', now: 2_000 })!;
    expect(second).not.toBe(first);
    expect(second.seq).toBe(2);
    expect(second.shownAt).toBe(2_000);
    expect(reduceMusicRailNotice(second, { type: 'expire', now: 2_000 + MUSIC_RAIL_NOTICE_MS - 1 })).toBe(second);
    expect(reduceMusicRailNotice(second, { type: 'expire', now: 2_000 + MUSIC_RAIL_NOTICE_MS })).toBeNull();
  });

  it('ignores blank text and never creates a hidden permanent state', () => {
    expect(reduceMusicRailNotice(null, { type: 'show', text: '   ', now: 1 })).toBeNull();
  });

  it('reports the remaining lifetime for the auto-dismiss timer', () => {
    const notice: MusicRailNoticeState = { text: 'x', seq: 1, shownAt: 1_000 };
    expect(railNoticeRemainingMs(null, 1_000)).toBe(0);
    expect(railNoticeRemainingMs(notice, 1_000)).toBe(MUSIC_RAIL_NOTICE_MS);
    expect(railNoticeRemainingMs(notice, 2_500)).toBe(MUSIC_RAIL_NOTICE_MS - 1_500);
    expect(railNoticeRemainingMs(notice, 99_000)).toBe(0);
  });

  it('drops a pending fallback report once its play window has passed', () => {
    expect(railFallbackStillPending(Date.now(), Date.now())).toBe(true);
    expect(railFallbackStillPending(Date.now() - MUSIC_RAIL_FALLBACK_PENDING_MS - 1, Date.now())).toBe(false);
    expect(railFallbackStillPending(null, Date.now())).toBe(false);
    expect(railFallbackStillPending(Date.now() + 50_000, Date.now())).toBe(false);
  });
});

describe('ChatMusicRail notice markup — in flow, non-blocking, dismissible', () => {
  const lang = 'yue';
  const notice = railFallbackNote(lang, 'Jay');
  const html = renderToStaticMarkup(
    createElement(ChatMusicRail, {
      lang,
      onPick: () => {},
      notice,
      onDismissNotice: () => {},
    }),
  );

  it('keeps the owner-visible fallback wording and shows a dismiss button', () => {
    expect(notice).toContain('Mixkit');
    expect(notice).toContain('403');
    expect(notice).toContain('Jay');
    expect(html).toContain('data-testid="music-rail-notice"');
    expect(html).toContain('role="status"');
    expect(html).toContain('data-testid="music-rail-notice-dismiss"');
    expect(html).toContain(`aria-label="${railNoticeDismissAria(lang)}"`);
    expect(html).toContain('type="button"');
  });

  it('is not an absolute overlay over the chat history', () => {
    const src = read('components/ChatMusicRail.tsx');
    // The old overlay floated above the rail over the chat box forever.
    expect(src).not.toContain('bottom-[calc(100%+4px)]');
    expect(src).not.toContain('absolute bottom-[calc(100%+4px)] right-0');
    // The notice wrapper is an in-flow pointer-events-none row; only the
    // close button opts back into pointer events.
    const noticeBlock = src.slice(src.indexOf('data-testid="music-rail-notice"'));
    expect(noticeBlock).toContain('pointer-events-none flex w-full justify-end');
    expect(noticeBlock).toContain('pointer-events-auto');
    const dismissBlock = src.slice(src.indexOf('data-testid="music-rail-notice-dismiss"'));
    expect(dismissBlock.slice(0, 400)).toContain('pointer-events-auto');
    // The rail itself gained a column layout so the notice sits BELOW the chips.
    expect(src).toContain('flex-col gap-1');
  });

  it('renders no notice node when notice is null', () => {
    const empty = renderToStaticMarkup(createElement(ChatMusicRail, { lang: 'yue', onPick: () => {} }));
    expect(empty).not.toContain('data-testid="music-rail-notice"');
  });

  it('has a localized accessible dismiss label in all four languages', () => {
    for (const l of ['en', 'yue', 'zh', 'ja'] as const) {
      expect(railNoticeDismissAria(l).length).toBeGreaterThan(0);
    }
    expect(railNoticeDismissAria('en')).toBe('Dismiss notice');
  });
});

describe('ChatPanel owns the notice lifetime (source contract)', () => {
  const panel = read('components/ChatPanel.tsx');
  const clipEffect = panel.slice(
    panel.indexOf("window.addEventListener('amoji:library-clip', onClip)") - 2_500,
    panel.indexOf("window.addEventListener('amoji:library-clip', onClip)"),
  );
  const bedAt = panel.indexOf('window.addEventListener(MUSIC_BED_UNAVAILABLE_EVENT');
  const bedEffect = panel.slice(Math.max(0, bedAt - 1_800), bedAt + 300);

  it('uses the pure reducer instead of a raw string state and has no stale setter', () => {
    expect(panel).toContain('const [musicRailNotice, dispatchMusicRailNotice] = useReducer(reduceMusicRailNotice, null)');
    expect(panel).not.toContain('setMusicRailNotice');
    expect(panel).toContain('railNoticeRemainingMs(musicRailNotice, Date.now())');
  });

  it('auto-dismisses on a timer and cleans the timer up on change/unmount', () => {
    expect(panel).toContain("dispatchMusicRailNotice({ type: 'expire', now: Date.now() })");
    expect(panel).toContain('return () => clearTimeout(timer);');
    expect(panel).toContain('}, [musicRailNotice]);');
  });

  it('wires the dismiss button and passes in-flow notice state to the rail', () => {
    expect(panel).toContain('onDismissNotice={() => dispatchMusicRailNotice({ type: \'dismiss\' })}');
    expect(panel).toContain('notice={musicRailNotice ? musicRailNotice.text : null}');
  });

  it('clears the notice when a bed plays or stops, and when a new music ask starts', () => {
    // Playing a real bed clears stale notes (or, for a fresh fallback, raises
    // the brief fallback note once the stand-in is audible).
    expect(clipEffect).toContain('dispatchMusicRailNotice({');
    expect(clipEffect).toContain("text: railFallbackNote(lang, pendingFallback.title)");
    expect(clipEffect).toContain("dispatchMusicRailNotice({ type: 'clear' })");
    // Stopped clears both the pending fallback and any visible note.
    const stopped = clipEffect.slice(clipEffect.indexOf("detail?.state === 'stopped'"));
    expect(stopped).toContain('pendingMusicFallbackRef.current = null');
    expect(stopped).toContain("dispatchMusicRailNotice({ type: 'clear' })");
    // A new rail tap / chat ask / demo chip clears the old note.
    expect(panel.match(/dispatchMusicRailNotice\(\{ type: 'clear' \}\)/g)?.length).toBeGreaterThanOrEqual(4);
  });

  it('keeps the fallback wording for a 403 fallback but does not show it as a failure', () => {
    expect(bedEffect).toContain('MUSIC_BED_UNAVAILABLE_EVENT');
    expect(bedEffect).toContain("detail.reason === 'src-error' && detail.fallbackTitle");
    expect(bedEffect).toContain('pendingMusicFallbackRef.current = { title: detail.fallbackTitle, at: Date.now() }');
    expect(bedEffect).toContain("text: railFailedNote(lang)");
    expect(panel).toContain('railFallbackNote');
  });

  it('music.ts names the stand-in bed in the fallback event', () => {
    const music = read('lib/music.ts');
    expect(music).toContain('fallbackTitle?: string');
    expect(music).toContain('fallbackTitle: real.labels?.en || real.id');
    expect(music).toContain("reason: 'exhausted'");
  });

  it('all notice copy still renders (dance / failed / fallback)', () => {
    expect(railDanceNote('yue')).toContain('跳舞');
    expect(railFailedNote('yue').length).toBeGreaterThan(0);
    expect(renderToStaticMarkup(
      createElement(ChatMusicRail, {
        lang: 'yue',
        onPick: () => {},
        notice: railDanceNote('yue'),
        onDismissNotice: () => {},
      }),
    )).toContain('data-testid="music-rail-notice-dismiss"');
  });
});
