'use client';
/**
 * Renders the voice + microphone + location door INSTEAD of the chat room
 * until that door has been answered FOR THIS DOCUMENT LOAD.
 *
 * Why render-swap rather than a redirect: a redirect lets the room mount and
 * paint first, then bounce. The room loads the 3D model and plays a greeting,
 * so the user would hear/see the app before answering. Here the room never
 * mounts at all.
 *
 * Why per document and not per session: the browser's audio unlock is bound to
 * the document that received a user gesture. A reload / PWA relaunch keeps a
 * `sessionStorage` flag but loses the unlock — which is precisely how the old
 * pass-through produced "no voice and no sound at all". See
 * `lib/pre-chat-audio.ts`.
 *
 * It never hard-blocks: the gate's Enter is always enabled, and a gate that
 * fails to render falls through to the room with an honest "sound is off"
 * notice. Typing always works.
 */
import { Component, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import {
  chatAudioGateState,
  chatSoundNoticeArmed,
  markChatAudioReady,
  skipChatAudioForThisLoad,
  subscribeChatAudio,
  type ChatAudioGateState,
} from '../lib/pre-chat-audio';
import { primeAudioForChatEnter, setVoiceEnabled, voiceEnabled } from '../lib/voice';
import {
  audioAttentionHides,
  audioAttentionOwner,
  claimAudioAttention,
  releaseAudioAttention,
  subscribeAudioAttention,
} from '../lib/audio-attention';
import { isMasterMuted, setMasterMuted } from '../lib/master-mute';
import { loadPrefs, t, type Lang } from '../lib/prefs';
import PreChatAudioGate from './PreChatAudioGate';

/**
 * A gate that throws must not trap the owner out of his own room. Catching it
 * flips the state to 'off', which renders the room plus the sound-off notice.
 */
class AudioGateBoundary extends Component<
  { onFail: () => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFail();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Honest in-room notice: sound is off, with one tap to turn it on again. */
export function ChatSoundOffNotice() {
  // Render-only-on-client: this branch can only be reached after a gesture.
  const [lang] = useState<Lang>(() => {
    try {
      return loadPrefs().lang;
    } catch {
      return 'en';
    }
  });
  const [hidden, setHidden] = useState(false);
  // ONE AUDIO PROBLEM, ONE MESSAGE: the room's mic notice outranks this banner,
  // and both read the same store (`lib/audio-attention.ts`). Without it the
  // owner saw an amber "mic not working" at the top AND at the bottom.
  useSyncExternalStore(
    subscribeAudioAttention,
    audioAttentionOwner,
    () => 'none' as const,
  );
  const suppressed = audioAttentionHides('sound');

  useEffect(() => {
    claimAudioAttention('sound');
    return () => releaseAudioAttention('sound');
  }, []);

  /**
   * Turn sound on WITHOUT remounting the room (a remount would drop the
   * conversation). This tap is the user gesture the browser needs, so every
   * call here is synchronous — an `await` before them would lose the gesture
   * and reproduce the exact silence this notice is about.
   */
  const turnOn = () => {
    try { primeAudioForChatEnter(); } catch { /* ignore */ }
    try { if (isMasterMuted()) setMasterMuted(false); } catch { /* ignore */ }
    try { if (!voiceEnabled()) setVoiceEnabled(true); } catch { /* ignore */ }
    markChatAudioReady('yes');
    setHidden(true);
  };

  if (hidden || suppressed) return null;

  return (
    <div
      data-testid="chat-sound-off"
      role="status"
      aria-live="polite"
      className="relative z-20 flex w-full flex-wrap items-center gap-2 rounded-2xl border border-amber-300/35 bg-neutral-950/90 px-3 py-2 text-left text-xs leading-relaxed text-amber-50 shadow-lg backdrop-blur-md"
    >
      <p className="min-w-0 flex-1">
        <span className="font-semibold">🔇 {t(lang, 'chatSoundOffTitle')}</span>{' '}
        <span className="text-amber-50/85">{t(lang, 'chatSoundOffBody')}</span>
      </p>
      <button
        type="button"
        data-testid="chat-sound-off-retry"
        onClick={turnOn}
        className="ui-btn rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-black"
      >
        {t(lang, 'chatSoundOffFix')}
      </button>
      <button
        type="button"
        data-testid="chat-sound-off-dismiss"
        aria-label={t(lang, 'chatSoundOffDismiss')}
        onClick={() => setHidden(true)}
        className="ui-btn rounded-full border border-white/25 bg-white/10 px-2 py-1 text-[11px] font-semibold text-white"
      >
        ✕
      </button>
    </div>
  );
}

/**
 * The sound notice, rendered by the ROOM in its one attention slot (J-082).
 *
 * It used to be a `fixed inset-x-3 top-14 z-[9000]` overlay mounted OUTSIDE the
 * room, so on a phone it claimed the same screen coordinates as the top of the
 * side rails and could take their taps. In flow it cannot cover anything: the
 * slot pushes the composer down and the rails are measured above the dock.
 * Precedence is unchanged — the mic notice still outranks it.
 */
const subscribeAudioGate = (cb: () => void) => subscribeChatAudio(cb);

export function ChatSoundOffNoticeSlot() {
  // J-100: render on EVIDENCE, not on arrival. `chatSoundNoticeArmed()` is
  // false for a plain 'off' (the door could not confirm sound) and only turns
  // true after a line was really attempted and never sounded. That is what
  // stops the amber banner flashing at the top of the room and then retiring
  // itself once her greeting proves the sound was fine all along.
  const armed = useSyncExternalStore(
    subscribeAudioGate,
    chatSoundNoticeArmed,
    () => false,
  );
  return armed ? <ChatSoundOffNotice /> : null;
}

export default function RequireChatAudio({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [leavingForSelect, setLeavingForSelect] = useState(false);
  const state = useSyncExternalStore(
    (onStoreChange) => subscribeChatAudio(onStoreChange),
    chatAudioGateState,
    () => 'boot' as ChatAudioGateState,
  );

  // First paint: opaque blocker. Returning null here would let the room show
  // for a frame before the gate — the same reason RequireEntryGate blocks.
  if (state === 'boot' || leavingForSelect) {
    return (
      <div
        data-testid="chat-audio-gate-boot"
        className="fixed inset-0 z-[9000] bg-neutral-950"
        aria-busy="true"
        aria-hidden="true"
      />
    );
  }

  if (state === 'gate') {
    return (
      <AudioGateBoundary onFail={skipChatAudioForThisLoad}>
        {/* J-185: after mic / location / voice, go to character selection.
            Do not mount the room on this /chat visit — markChatAudioReady
            would otherwise paint chat before the route change. */}
        <PreChatAudioGate
          showBack={false}
          nextHref="/select"
          onDone={() => {
            setLeavingForSelect(true);
            router.replace('/select');
          }}
        />
      </AudioGateBoundary>
    );
  }

  // The room renders `ChatSoundOffNoticeSlot` in its own attention slot, so
  // nothing here is `fixed` over the rails. `children` is the room.
  return <>{children}</>;
}
