'use client';
// Master mute control -- silences all speaker output. Mic stays independent.
import { useSyncExternalStore } from 'react';
import { isMasterMuted, setMasterMuted, subscribeMasterMute } from '../lib/master-mute';
import { markMasterMuteChoiceThisSession } from '../lib/audio-state-repair';
import { t, type Lang } from '../lib/prefs';

export default function MuteButton({
  lang,
  className = '',
  compact = false,
}: {
  lang: Lang;
  className?: string;
  /** Smaller hit target for dense chrome */
  compact?: boolean;
}) {
  const muted = useSyncExternalStore(
    (onStoreChange) => subscribeMasterMute(() => onStoreChange()),
    isMasterMuted,
    () => null as boolean | null,
  );

  const ready = muted !== null;
  const mutedOn = muted === true;
  const label = mutedOn ? t(lang, 'unmuteAll') : t(lang, 'muteAll');
  const size = compact
    ? 'h-8 w-8 text-sm sm:h-9 sm:w-9'
    : 'h-10 w-10 text-base sm:h-11 sm:w-11';

  return (
    <button
      type="button"
      data-dev="M1"
      data-testid="master-mute"
      aria-pressed={ready ? mutedOn : undefined}
      aria-busy={!ready}
      aria-label={ready ? label : t(lang, 'muteAll')}
      title={ready ? label : t(lang, 'muteAll')}
      disabled={!ready}
      onClick={() => {
        const next = !mutedOn;
        // Silence is affirmative: remember THIS session's choice so the boot
        // repair keeps it, while a stale flag from an old build is dropped.
        markMasterMuteChoiceThisSession(next);
        setMasterMuted(next);
      }}
      className={`ui-btn pointer-events-auto relative flex ${size} items-center justify-center rounded-full border border-white/10 bg-black/30 text-white/90 shadow-sm backdrop-blur-md hover:bg-black/50 ${
        mutedOn ? 'ring-1 ring-amber-300/70' : ''
      } ${className}`}
    >
      {/* Reserve space; hide glyph until storage sync so mute-on never flashes speaker. */}
      <span aria-hidden className={ready ? undefined : 'opacity-0'}>
        {mutedOn ? '🔇' : '🔊'}
      </span>
    </button>
  );
}
