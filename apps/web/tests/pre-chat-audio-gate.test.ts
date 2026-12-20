import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LANGS, t, type StrKey } from '../lib/prefs';

const read = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8');

describe('pre-chat audio gate', () => {
  it('soft-gates audio after rules; select goes straight to chat', () => {
    expect(read('app/chat/page.tsx')).toContain('RequireChatAudio');
    expect(read('lib/pre-chat-audio.ts')).toContain('CHAT_AUDIO_READY_KEY');
    expect(read('components/SelectionBoard.tsx')).toContain("router.push('/chat')");
    expect(read('components/SelectionBoard.tsx')).not.toContain("'/gate/audio?next=/chat'");
    expect(read('components/PreChatAudioGate.tsx')).toContain("data-testid=\"pre-chat-enter-chat\"");
    expect(read('components/PreChatAudioGate.tsx')).not.toContain('disabled={!canEnter}');
    expect(read('components/QuickSetup.tsx')).toContain('/gate/audio?next=');
  });

  it('shows LangChips so the long sample matches the chosen locale', () => {
    const gate = read('components/PreChatAudioGate.tsx');
    expect(gate).toContain('data-testid="pre-chat-lang-chips"');
    expect(gate).toContain('LangChips');
    expect(gate).toContain('savePrefs');
    expect(gate).toContain('GATE_TEST_LINES');
  });

  it('asks I can hear / I cannot hear after the sound test, with troubleshooting', () => {
    const gate = read('components/PreChatAudioGate.tsx');
    expect(gate).toContain('data-testid="pre-chat-test-sound"');
    expect(gate).toContain('data-testid="pre-chat-hear-ask"');
    expect(gate).toContain('data-testid="pre-chat-hear-yes"');
    expect(gate).toContain('data-testid="pre-chat-hear-no"');
    expect(gate).toContain('data-testid="pre-chat-hear-ok"');
    expect(gate).toContain('data-testid="pre-chat-hear-help"');
    expect(gate).toContain('data-testid="pre-chat-hear-retry"');
    expect(gate).toContain("t(lang, 'gateAudioQuestion')");
    expect(gate).toContain("t(lang, 'gateAudioYes')");
    expect(gate).toContain("t(lang, 'gateAudioNo')");
    expect(gate).toContain("t(lang, 'preChatHeardOk')");
    expect(gate).toContain("t(lang, 'gateHelpTitle')");
    expect(gate).toContain("t(lang, 'gateHelpSwitch')");
    expect(gate).toContain("t(lang, 'gateHelpVolume')");
    expect(gate).toContain("t(lang, 'gateHelpBluetooth')");
    expect(gate).toContain("t(lang, 'gateHelpTabMuted')");
    expect(gate).toContain("t(lang, 'gateHelpRetry')");
    // Re-click of Test my sound resets the hear choice.
    expect(gate).toContain("setSoundUi('asked')");
    expect(gate).toContain('setHeard(null)');
  });

  it('keeps gate layout stable while Test my sound plays (no word flip)', () => {
    const gate = read('components/PreChatAudioGate.tsx');
    // Button keeps gateAudioTest label — never swaps to gateAudioPlaying text.
    const testBtn = gate.slice(
      gate.indexOf('data-testid="pre-chat-test-sound"'),
      gate.indexOf('data-testid="pre-chat-hear-ask"'),
    );
    expect(testBtn).toContain("t(lang, 'gateAudioTest')");
    expect(testBtn).not.toContain('gateAudioPlaying');
    // Hear yes/no stay mounted; feedback uses a reserved min-height slot.
    expect(gate).toContain('min-h-[9.5rem]');
    expect(gate).toContain("data-testid=\"pre-chat-hear-ask\"");
    // Same tap pre-opens speakers + mic + location (iOS gesture).
    expect(gate).toContain('primeAudioForChatEnter');
    expect(gate).toContain('preOpenExtras');
    expect(gate).toContain('allowMic');
    expect(gate).toContain('allowLocation');
  });

  it('keeps mic allow simple and re-clickable without a typing field', () => {
    const gate = read('components/PreChatAudioGate.tsx');
    expect(gate).toContain('data-testid="pre-chat-mic-section"');
    expect(gate).toContain('data-testid="pre-chat-mic-allow"');
    expect(gate).toContain('requestMic');
    expect(gate).toContain("t(lang, 'gateMicAllow')");
    // Do not force a useless text box for this permission step.
    expect(gate).not.toMatch(/<textarea\b/);
    expect(gate).not.toMatch(/<input\b[^>]*type=["']text["']/);
    expect(gate).not.toMatch(/contentEditable/);
    const micSection = gate.slice(
      gate.indexOf('data-testid="pre-chat-mic-section"'),
      gate.indexOf('data-testid="pre-chat-location-section"'),
    );
    expect(micSection).not.toMatch(/<textarea\b|<input\b/);
    expect(micSection).toContain('role="status"');
    // Allow stays available after grant so re-click re-triggers the popup.
    expect(gate).toContain("mic !== 'unsupported'");
    expect(gate).not.toContain("mic !== 'granted' && mic !== 'unsupported'");
  });

  it('asks location on the same gate page and primes before chat Start', () => {
    const gate = read('components/PreChatAudioGate.tsx');
    expect(gate).toContain('data-testid="pre-chat-location-section"');
    expect(gate).toContain('data-testid="pre-chat-location-allow"');
    expect(gate).toContain('primeLocationForChatEnter');
    expect(gate).toContain("t(lang, 'gateLocationAllow')");
    expect(gate).toContain("t(lang, 'gateLocationTitle')");
    // Enter gesture also primes so Start does not surprise-ask.
    const enterIdx = gate.indexOf('const enter = useCallback');
    const enterBlock = gate.slice(enterIdx, gate.indexOf('}, [heard, mic, nextHref'));
    expect(enterBlock).toContain('primeLocationForChatEnter');
    const tools = read('lib/live-tools.ts');
    expect(tools).toContain('locationPermissionSettled');
    expect(tools).toContain('amoji.geo.primed');
  });

  it('NEXT / enter stays always clickable', () => {
    const gate = read('components/PreChatAudioGate.tsx');
    expect(gate).toContain('data-testid="pre-chat-enter-chat"');
    expect(gate).not.toMatch(/pre-chat-enter-chat[\s\S]{0,120}disabled/);
    expect(gate).not.toContain('disabled={!canEnter}');
    expect(gate).not.toContain('disabled={!speakerOk');
  });

  it('i18n for pre-chat strings', () => {
    const keys: StrKey[] = [
      'preChatGateTitle',
      'preChatGateLead',
      'preChatEnterChat',
      'preChatUnmuteHint',
      'preChatHeardOk',
      'gateAudioQuestion',
      'gateAudioYes',
      'gateAudioNo',
      'gateHelpTitle',
      'gateHelpRetry',
      'gateMicAllow',
      'gateLocationTitle',
      'gateLocationBody',
      'gateLocationAllow',
      'gateLocationReady',
      'gateLocationDenied',
      'gateLocationUnsupported',
    ];
    for (const key of keys) {
      for (const { id } of LANGS) {
        expect(t(id, key)).toBeTruthy();
      }
    }
  });

  it('Grok-style audio focus lifecycle', () => {
    expect(read('lib/voice-chat-focus.ts')).toContain('bindVoiceChatFocusLifecycle');
    expect(read('components/ChatPanel.tsx')).toContain('bindVoiceChatFocusLifecycle');
  });

  it('the in-room sound-off notice speaks all four languages', () => {
    const keys: StrKey[] = [
      'chatSoundOffTitle',
      'chatSoundOffBody',
      'chatSoundOffFix',
      'chatSoundOffDismiss',
    ];
    for (const key of keys) {
      for (const { id } of LANGS) expect(t(id, key).trim(), `${key}.${id}`).toBeTruthy();
      for (const lang of ['yue', 'zh', 'ja'] as const) {
        expect(t(lang, key), `${key}.${lang}`).not.toBe(t('en', key));
      }
    }
  });
});

/**
 * The old guard was a pass-through: on mount it called markChatAudioReady()
 * with no user gesture and never rendered the gate. That declared the browser
 * "unlocked" when it was not, so her voice, the music and every one-shot were
 * refused silently; voice/master-mute were never turned on; and the mic was
 * never requested. `expect(RequireChatAudio).toContain('markChatAudioReady')`
 * encoded that bug as the contract. These tests pin the real contract.
 */
describe('RequireChatAudio renders the door instead of pretending', () => {
  const guard = () => read('components/RequireChatAudio.tsx');

  it('renders PreChatAudioGate IN PLACE when this load has not answered', () => {
    expect(guard()).toContain('PreChatAudioGate');
    expect(guard()).toMatch(/state === 'gate'[\s\S]*?<PreChatAudioGate/);
    // Room must never mount before the door is answered. After the door,
    // J-185 sends the owner to character selection instead of the room.
    expect(guard()).toContain("router.replace('/select')");
    expect(guard()).toContain('leavingForSelect');
  });

  it('never marks audio ready on mount — that was the bug', () => {
    // The old code was `useEffect(() => { if (!hasChatAudioReady())
    // markChatAudioReady(); }, [])`. No mount path may declare audio unlocked.
    expect(guard()).not.toMatch(/useEffect\(\(\) => \{\s*markChatAudioReady/);
    expect(guard()).not.toMatch(/if \(!hasChatAudioReady\(\)\) markChatAudioReady/);
    expect(guard()).not.toContain('hasChatAudioReady()');
  });

  it('blocks the first paint with an opaque panel before it knows', () => {
    expect(guard()).toContain('useSyncExternalStore');
    expect(guard()).toContain('chat-audio-gate-boot');
    expect(guard()).toMatch(/state === 'boot'[\s\S]*?fixed inset-0/);
  });

  it('never hard-blocks: a crashed gate falls through to an honest room', () => {
    expect(guard()).toContain('AudioGateBoundary');
    expect(guard()).toContain('componentDidCatch');
    expect(guard()).toContain('skipChatAudioForThisLoad');
    expect(guard()).toContain('chat-sound-off');
  });

  it('the in-room notice turns sound on inside the tap (no remount, no await)', () => {
    const src = guard();
    const turn = src.slice(src.indexOf('const turnOn = () =>'), src.indexOf('if (hidden) return null'));
    expect(turn).toContain('primeAudioForChatEnter()');
    expect(turn).toContain('setMasterMuted(false)');
    expect(turn).toContain('setVoiceEnabled(true)');
    expect(turn).toContain("markChatAudioReady('yes')");
    // An await before the primes would drop the gesture and stay silent.
    expect(turn).not.toMatch(/\bawait\b/);
  });

  it('the gate hands its honest answer to the guard', () => {
    // 'no' must not mean silent: the room shows the sound-off notice.
    expect(read('components/PreChatAudioGate.tsx')).toContain('markChatAudioReady(audioHeard)');
  });
});

/** Minimal browser for the readiness unit tests (node has no window). */
function fakeBrowser(seed: Record<string, string> = {}) {
  const g = globalThis as unknown as {
    window?: unknown;
    sessionStorage?: unknown;
    localStorage?: unknown;
  };
  const prev = { window: g.window, sessionStorage: g.sessionStorage, localStorage: g.localStorage };
  const map = new Map<string, string>(Object.entries(seed));
  const storage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
    clear: () => map.clear(),
    key: (i: number) => [...map.keys()][i] ?? null,
    get length() { return map.size; },
  } as unknown as Storage;
  const handlers = new Map<string, Set<() => void>>();
  const win = {
    sessionStorage: storage,
    localStorage: storage,
    location: { search: '' },
    addEventListener: (type: string, cb: () => void) => {
      const set = handlers.get(type) ?? new Set<() => void>();
      set.add(cb);
      handlers.set(type, set);
    },
    removeEventListener: (type: string, cb: () => void) => {
      handlers.get(type)?.delete(cb);
    },
    dispatchEvent: () => true,
  };
  g.window = win;
  g.sessionStorage = storage;
  g.localStorage = storage;
  return {
    map,
    fire: (type: string) => {
      for (const cb of [...(handlers.get(type) ?? [])]) cb();
    },
    restore: () => {
      if (prev.window === undefined) delete g.window;
      else g.window = prev.window;
      if (prev.sessionStorage === undefined) delete g.sessionStorage;
      else g.sessionStorage = prev.sessionStorage;
      if (prev.localStorage === undefined) delete g.localStorage;
      else g.localStorage = prev.localStorage;
    },
  };
}

const READY_KEY = 'amoji.chatAudio.ready.v1';
/** Fresh module registry = a fresh DOCUMENT (module state starts empty). */
async function freshGuard() {
  vi.resetModules();
  return import('../lib/pre-chat-audio');
}

describe('chat audio readiness is per document load', () => {
  afterEach(() => {
    vi.resetModules();
  });

  it('a sessionStorage "ready" from an earlier load does NOT unlock the room', async () => {
    const env = fakeBrowser({ [READY_KEY]: '1' });
    try {
      const m = await freshGuard();
      // The audio unlock died with the old document, so the flag must be
      // ignored — this is exactly the reload that went silent for the owner.
      expect(m.chatAudioGateState()).toBe('gate');
      expect(m.hasChatAudioReady()).toBe(false);
    } finally {
      env.restore();
    }
  });

  it('a fresh document load re-shows the gate even after it was answered', async () => {
    const env = fakeBrowser();
    try {
      const first = await freshGuard();
      expect(first.chatAudioGateState()).toBe('gate');
      first.markChatAudioReady('yes');
      expect(first.chatAudioGateState()).toBe('ready');

      // Reload: same tab storage, brand-new document/module.
      const second = await freshGuard();
      expect(second.chatAudioGateState()).toBe('gate');
    } finally {
      env.restore();
    }
  });

  it('pagehide re-arms the gate (bfcache restore) and tells the guard', async () => {
    const env = fakeBrowser();
    try {
      const m = await freshGuard();
      const onChange = vi.fn();
      const unsub = m.subscribeChatAudio(onChange);
      m.markChatAudioReady('yes');
      expect(m.chatAudioGateState()).toBe('ready');

      env.fire('pagehide');
      expect(m.chatAudioGateState()).toBe('gate');
      expect(onChange).toHaveBeenCalled();
      unsub();
    } finally {
      env.restore();
    }
  });

  it('"no sound" and skip let the room through but report sound off', async () => {
    const env = fakeBrowser();
    try {
      const m = await freshGuard();
      m.markChatAudioReady('no');
      expect(m.chatAudioGateState()).toBe('off');
      expect(m.hasChatAudioReady()).toBe(true); // never trapped out of the room

      m.resetChatAudioGateForThisLoad();
      expect(m.chatAudioGateState()).toBe('gate');

      m.skipChatAudioForThisLoad();
      expect(m.chatAudioGateState()).toBe('off');
      expect(m.hasChatAudioReady()).toBe(true);
    } finally {
      env.restore();
    }
  });
});

/**
 * J-092 — `'off'` is a NOTE ("we did not confirm sound"), not a verdict. Once a
 * tier genuinely starts audible output, that note is disproven and the banner
 * must retire. Promotion must be driven ONLY by a real audio-start callback,
 * never by mount, and must never open the door for a document that has not
 * answered it.
 */
describe('J-092 — an observed sound start retires the "not confirmed" notice', () => {
  afterEach(() => {
    vi.resetModules();
  });

  it('answered "no" means off, and the room still mounts (never trapped)', async () => {
    const env = fakeBrowser();
    try {
      const m = await freshGuard();
      m.markChatAudioReady('no');
      expect(m.chatAudioGateState()).toBe('off');
      expect(m.hasChatAudioReady()).toBe(true);
    } finally {
      env.restore();
    }
  });

  it('a real playback start promotes off → ready and notifies subscribers', async () => {
    const env = fakeBrowser();
    try {
      const m = await freshGuard();
      const onChange = vi.fn();
      const unsub = m.subscribeChatAudio(onChange);
      m.markChatAudioReady('no');
      expect(m.chatAudioGateState()).toBe('off');

      onChange.mockClear();
      m.noteSoundObserved();
      expect(m.chatAudioGateState()).toBe('ready');
      expect(onChange).toHaveBeenCalledTimes(1);
      unsub();
    } finally {
      env.restore();
    }
  });

  it('a skipped door is promoted too — observed sound disproves the note', async () => {
    const env = fakeBrowser();
    try {
      const m = await freshGuard();
      m.skipChatAudioForThisLoad();
      expect(m.chatAudioGateState()).toBe('off');
      m.noteSoundObserved();
      expect(m.chatAudioGateState()).toBe('ready');
    } finally {
      env.restore();
    }
  });

  it('never rescues a document that has not answered (gate)', async () => {
    const env = fakeBrowser();
    try {
      const m = await freshGuard();
      const onChange = vi.fn();
      const unsub = m.subscribeChatAudio(onChange);
      // The gate's OWN test line is audible while the store is still 'gate'.
      expect(m.chatAudioGateState()).toBe('gate');
      m.noteSoundObserved();
      expect(m.chatAudioGateState()).toBe('gate');
      expect(onChange).not.toHaveBeenCalled();
      unsub();
    } finally {
      env.restore();
    }
  });

  it('never rescues boot (server / first paint, no window)', async () => {
    const env = fakeBrowser();
    try {
      const m = await freshGuard();
      delete (globalThis as unknown as { window?: unknown }).window;
      delete (globalThis as unknown as { sessionStorage?: unknown }).sessionStorage;
      expect(m.chatAudioGateState()).toBe('boot');
      m.noteSoundObserved();
      expect(m.chatAudioGateState()).toBe('boot');
    } finally {
      env.restore();
    }
  });

  it('is a no-op once ready — a later line must not re-render the room', async () => {
    const env = fakeBrowser();
    try {
      const m = await freshGuard();
      const onChange = vi.fn();
      const unsub = m.subscribeChatAudio(onChange);
      m.markChatAudioReady('yes');
      expect(m.chatAudioGateState()).toBe('ready');

      onChange.mockClear();
      m.noteSoundObserved();
      expect(m.chatAudioGateState()).toBe('ready');
      expect(onChange).not.toHaveBeenCalled();
      unsub();
    } finally {
      env.restore();
    }
  });

  it('pagehide still re-arms the door after a promotion (unlock dies with the doc)', async () => {
    const env = fakeBrowser();
    try {
      const m = await freshGuard();
      const unsub = m.subscribeChatAudio(() => undefined); // arms pagehide
      m.markChatAudioReady('no');
      m.noteSoundObserved();
      expect(m.chatAudioGateState()).toBe('ready');

      env.fire('pagehide');
      expect(m.chatAudioGateState()).toBe('gate');
      unsub();
    } finally {
      env.restore();
    }
  });

  it('promotion is wired to the audio-START choke point, never to a mount', () => {
    const voice = read('lib/voice.ts');
    const start = voice.indexOf('function markVoiceStarted()');
    const end = voice.indexOf('export function voiceStartedSince');
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    // Every tier's real onPlaying/onstart lands in markVoiceStarted().
    expect(voice.slice(start, end)).toContain('noteSoundObserved()');
    // The in-room guard renders the store; it must not promote by itself.
    expect(read('components/RequireChatAudio.tsx')).not.toContain('noteSoundObserved');
  });

  /**
   * J-100 (2026-12-12): the amber notice used to paint the moment the room
   * mounted with 'off' and then retire itself when the greeting proved sound.
   * "These two pop up still pop up at the beginning and disappear itself soon."
   * The notice must now wait for a real silent line.
   */
  it('an unanswered sound door does NOT paint the alarm before evidence', async () => {
    const env = fakeBrowser();
    try {
      const m = await freshGuard();
      m.markChatAudioReady('no');
      expect(m.chatAudioGateState()).toBe('off');
      // 'off' alone is a note about the door — not proof the room is silent.
      expect(m.chatSoundNoticeArmed()).toBe(false);
    } finally {
      env.restore();
    }
  });

  it('a line that never sounded arms the alarm; hearing her retires it', async () => {
    const env = fakeBrowser();
    try {
      const m = await freshGuard();
      const onChange = vi.fn();
      const unsub = m.subscribeChatAudio(onChange);
      m.markChatAudioReady('no');
      onChange.mockClear();

      m.noteSilenceProven();
      expect(m.chatSoundNoticeArmed()).toBe(true);
      expect(onChange).toHaveBeenCalledTimes(1);

      // Evidence is idempotent — a second silent line must not re-render.
      onChange.mockClear();
      m.noteSilenceProven();
      expect(onChange).not.toHaveBeenCalled();

      // Her voice actually starts: the alarm was disproven and retires.
      m.noteSoundObserved();
      expect(m.chatAudioGateState()).toBe('ready');
      expect(m.chatSoundNoticeArmed()).toBe(false);
      unsub();
    } finally {
      env.restore();
    }
  });

  it('silence evidence never arms a ready room nor a door not yet answered', async () => {
    const env = fakeBrowser();
    try {
      const m = await freshGuard();
      // 'gate': the gate's OWN test line can fail while the door is open.
      m.noteSilenceProven();
      expect(m.chatAudioGateState()).toBe('gate');
      expect(m.chatSoundNoticeArmed()).toBe(false);

      // 'ready': a room that already heard her must never grow an alarm.
      m.markChatAudioReady('yes');
      m.noteSilenceProven();
      expect(m.chatAudioGateState()).toBe('ready');
      expect(m.chatSoundNoticeArmed()).toBe(false);
    } finally {
      env.restore();
    }
  });

  it('the room paints the alarm only from the no-audio watchdog, not on mount', () => {
    const guard = read('components/RequireChatAudio.tsx');
    // Slot reads the evidence store, never the bare gate state.
    expect(guard).toContain('chatSoundNoticeArmed');
    expect(guard).not.toMatch(/state === 'off' \? <ChatSoundOffNotice/);
    // The proof is raised where a line was attempted and nothing sounded.
    const voice = read('lib/voice.ts');
    const start = voice.indexOf('function armNoAudioWatchdog');
    const end = voice.indexOf('export function dismissReplayHint');
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const block = voice.slice(start, end);
    expect(block).toContain('noteSilenceProven()');
    // ...and only after the audio-start check has passed (no false alarm).
    expect(block.indexOf('voiceStartedSince')).toBeLessThan(block.indexOf('noteSilenceProven'));
  });

  it('the copy names no browser-mute cause in any of the four locales', () => {
    const keys: StrKey[] = ['chatSoundOffTitle', 'chatSoundOffBody', 'chatSoundOffFix'];
    for (const { id } of LANGS) {
      for (const key of keys) {
        const s = t(id, key);
        expect(s, `${key}.${id}`).not.toMatch(/browser|瀏覽器|浏览器|ブラウザ/i);
        expect(s, `${key}.${id}`).not.toMatch(/muted|鎖住|静音|ミュート/i);
      }
    }
    // The old verdicts are gone, not merely reworded elsewhere.
    expect(t('yue', 'chatSoundOffBody')).not.toContain('瀏覽器');
    expect(t('en', 'chatSoundOffBody')).not.toContain('browser keeps');
    expect(t('yue', 'chatSoundOffTitle')).not.toContain('冇聲');
  });
});
