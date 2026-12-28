/**
 * J-227 — the music-rail notice must never block the chat box or linger.
 *
 * Owner report (Pixel, Designer, 2026-12-27, verbatim):
 *   "Mixkit 封鎖咗原本嗰段 preview（403），改播內置嘅「Jay」。
 *    This pop up won’t disappear and continue Blocking the chat box and
 *    cannot see the words."
 *
 * Contract under test:
 *   1. the notice has one explicit lifetime (auto-dismiss ~4 s, fresh clock
 *      on a newer notice, never infinite);
 *   2. it renders in flow (never as a floating overlay above the chat
 *      history), pointer-events-none container with pointer-events-auto only
 *      on an accessible dismiss button;
 *   3. ChatPanel wires the timer, tap-dismiss, one-failure-per-tap guard and
 *      clears the notice when the requested bed plays / stops;
 *   4. the legacy persistent "Jay" fallback sentence is still available as
 *      copy but is no longer wired as a sticky rail notice.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ChatMusicRail from '../components/ChatMusicRail';
import {
  MUSIC_RAIL_NOTICE_MS,
  musicRailNoticeExpired,
  musicRailNoticeRemainingMs,
  noticeClearsOnClipPlaying,
  showMusicRailNotice,
} from '../lib/music-rail-notice';
import { railDanceNote, railFailedNote, railFallbackNote } from '../lib/music-rail-text';
import { t } from '../lib/prefs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('J-227 music rail notice lifetime (pure)', () => {
  it('auto-dismisses after 3–4 seconds, not forever', () => {
    expect(MUSIC_RAIL_NOTICE_MS).toBeGreaterThanOrEqual(3_000);
    expect(MUSIC_RAIL_NOTICE_MS).toBeLessThanOrEqual(4_000);

    const first = showMusicRailNotice(null, railFailedNote('yue'), 1_000);
    expect(first.text).toBe(railFailedNote('yue'));
    expect(first.seq).toBe(1);
    expect(first.shownAt).toBe(1_000);

    expect(musicRailNoticeRemainingMs(first, 1_000)).toBe(MUSIC_RAIL_NOTICE_MS);
    expect(musicRailNoticeExpired(first, 1_000 + MUSIC_RAIL_NOTICE_MS - 1)).toBe(false);
    expect(musicRailNoticeRemainingMs(first, 1_000 + MUSIC_RAIL_NOTICE_MS - 1)).toBe(1);
    expect(musicRailNoticeExpired(first, 1_000 + MUSIC_RAIL_NOTICE_MS)).toBe(true);
    expect(musicRailNoticeRemainingMs(first, 99_999)).toBe(0);
    expect(musicRailNoticeExpired(null, 1_000)).toBe(true);
    expect(musicRailNoticeRemainingMs(null, 1_000)).toBe(0);
  });

  it('a newer notice replaces the old one and restarts the clock', () => {
    const first = showMusicRailNotice(null, railDanceNote('yue'), 1_000);
    const second = showMusicRailNotice(first, railFailedNote('yue'), 3_500);
    expect(second.seq).toBe(2);
    expect(second.text).toBe(railFailedNote('yue'));
    expect(second.shownAt).toBe(3_500);
    // The old timer would have expired at 5 000 ms; the new clock runs to 7 500 ms.
    expect(musicRailNoticeExpired(second, 5_000)).toBe(false);
    expect(musicRailNoticeExpired(second, 3_500 + MUSIC_RAIL_NOTICE_MS)).toBe(true);
  });

  it('clears only when the requested bed actually plays (not a fallback clip)', () => {
    const notice = showMusicRailNotice(null, railFailedNote('yue'), 1_000);
    expect(noticeClearsOnClipPlaying(notice, 'stream:MV069', 'stream:MV069')).toBe(true);
    expect(noticeClearsOnClipPlaying(notice, 'stream:MV069', 'bed-jay-pop')).toBe(false);
    expect(noticeClearsOnClipPlaying(notice, null, 'stream:MV069')).toBe(false);
    expect(noticeClearsOnClipPlaying(notice, 'stream:MV069', null)).toBe(false);
    expect(noticeClearsOnClipPlaying(null, 'stream:MV069', 'stream:MV069')).toBe(false);
  });
});

describe('J-227 ChatMusicRail notice markup is in-flow and dismissible', () => {
  const markup = (notice: string | null, dismiss = true) => renderToStaticMarkup(
    createElement(ChatMusicRail, {
      lang: 'yue',
      onPick: () => {},
      notice,
      onDismissNotice: dismiss ? () => {} : undefined,
    }),
  );

  it('renders the notice below the rail, not as an absolute overlay', () => {
    const html = markup(railFailedNote('yue'));
    const railAt = html.indexOf('data-testid="chat-music-rail"');
    const noticeAt = html.indexOf('data-testid="music-rail-notice"');
    expect(railAt).toBeGreaterThanOrEqual(0);
    expect(noticeAt).toBeGreaterThan(railAt);
    const noticeSlice = html.slice(noticeAt);
    expect(noticeSlice).toContain('role="status"');
    expect(noticeSlice).toContain('aria-live="polite"');
    expect(noticeSlice).toContain(railFailedNote('yue'));
    // The old notice was `absolute bottom-[calc(100%+4px)] right-0 z-30`, which
    // painted over the chat history/words above the rail.
    expect(noticeSlice).not.toContain('absolute');
    expect(noticeSlice).not.toContain('bottom-[calc(100%');
    expect(noticeSlice).not.toContain('z-30');
  });

  it('keeps the container pointer-events-none with only the close button tappable', () => {
    const html = markup(railFailedNote('yue'));
    const noticeSlice = html.slice(html.indexOf('data-testid="music-rail-notice"'));
    // The status wrapper (where the notice lives) does not swallow taps meant
    // for the chat history/words underneath.
    expect(noticeSlice).toContain('pointer-events-none');
    const buttonAt = noticeSlice.indexOf('data-testid="music-rail-notice-dismiss"');
    expect(buttonAt).toBeGreaterThan(0);
    const button = noticeSlice.slice(
      noticeSlice.lastIndexOf('<button', buttonAt),
      noticeSlice.indexOf('>', buttonAt),
    );
    expect(button).toContain('type="button"');
    expect(button).toContain('pointer-events-auto');
    expect(button).toContain(`aria-label="${t('yue', 'musicRailDismissNotice')}"`);
  });

  it('offers no dead close button when dismissal is not wired', () => {
    const html = markup(railDanceNote('yue'), false);
    expect(html).toContain('data-testid="music-rail-notice"');
    expect(html).toContain(railDanceNote('yue'));
    expect(html).not.toContain('data-testid="music-rail-notice-dismiss"');
  });
});

describe('J-227 ChatPanel wiring (source contract)', () => {
  const panel = read('components/ChatPanel.tsx');
  const rail = read('components/ChatMusicRail.tsx');

  it('auto-dismisses with a cleared timeout', () => {
    expect(panel).toContain('MUSIC_RAIL_NOTICE_MS');
    expect(panel).toContain('setTimeout(() => setMusicRailNotice(null), MUSIC_RAIL_NOTICE_MS)');
    expect(panel).toContain('clearTimeout(timer)');
    expect(panel).not.toContain('const [musicRailNotice, setMusicRailNotice] = useState<string | null>');
  });

  it('shows one failure notice per tap through the explicit helper', () => {
    expect(panel).toContain('setMusicRailNotice((prev) => showMusicRailNotice(prev, railFailedNote(lang)))');
    expect(panel).toContain('setMusicRailNotice((prev) => showMusicRailNotice(prev, railDanceNote(lang)))');
    const listener = panel.slice(
      panel.indexOf('const onBedUnavailable'),
      panel.indexOf("window.addEventListener(MUSIC_BED_UNAVAILABLE_EVENT"),
    );
    expect(listener).toContain('musicRailTapAtRef.current = 0');
    expect(listener).toContain('musicRailRequestedIdRef.current = null');
  });

  it('clears when the requested bed plays or stops', () => {
    const onClip = panel.slice(panel.indexOf('const onClip'), panel.indexOf("window.addEventListener('amoji:library-clip'"));
    expect(onClip).toContain('noticeClearsOnClipPlaying(prev, requestedId, detail.id) ? null : prev');
    expect(onClip).toContain('musicRailTapAtRef.current = 0');
    expect(onClip).toContain("setMusicRailNotice(null)");
    expect(panel).toContain('musicRailRequestedIdRef.current =');
    expect(panel).toContain('`stream:${playback.streamId}`');
  });

  it('passes the text and dismiss handler to the rail', () => {
    expect(panel).toContain('notice={musicRailNotice?.text ?? null}');
    expect(panel).toContain('onDismissNotice={() => setMusicRailNotice(null)}');
    expect(rail).toContain('onDismissNotice');
    expect(rail).toContain("t(lang, 'musicRailDismissNotice')");
  });
});

describe('J-227 legacy Mixkit 403 fallback message', () => {
  it('keeps the exact owner-observed copy available, but not as a sticky ChatPanel notice', () => {
    expect(railFallbackNote('yue', 'Jay')).toBe('Mixkit 封鎖咗原本嗰段 preview（403），改播內置嘅「Jay」。');
    const panel = read('components/ChatPanel.tsx');
    expect(panel).not.toContain('railFallbackNote');
  });
});
