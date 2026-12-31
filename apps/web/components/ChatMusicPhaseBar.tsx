'use client';
// J-022 — the owner's phase button for the two music routes.
//
// Owner decision (Pixel, Designer, 2026-12-31, verbatim):
//   "use both A and B, give me a phase button in the chat room and let me
//    select which one is better"
//
// One clearly labelled button flips Phase A (streaming handoff, no dance /
// lip-sync) and Phase B (CORS files, dance / lip-sync / sing). The choice is
// persisted through Prefs (see `lib/music-phase-prefs.ts`). In Phase A the
// panel below the button is the honest in-app streaming route: a search query
// plus plain `target="_blank"` links to YouTube / YouTube Music / Spotify —
// no fake iframe, no silent button, no claim that the page receives audio it
// cannot analyse.

import { streamingTargetsFor, type MusicPhase } from '../lib/music-phase';
import {
  railPhaseAria,
  railPhaseLabel,
  railPhaseStatus,
  railStreamInputAria,
  railStreamNoQuery,
  railStreamOpenAria,
  railStreamPanelNote,
  railStreamPanelTitle,
  railStreamPlaceholder,
  type MusicPhaseLang,
} from '../lib/music-phase-text';

export default function ChatMusicPhaseBar({
  lang,
  phase,
  streamQuery,
  onToggle,
  onStreamQueryChange,
}: {
  lang: MusicPhaseLang;
  phase: MusicPhase;
  /** Current search text for Phase A streaming handoff. */
  streamQuery: string;
  onToggle: () => void;
  onStreamQueryChange?: (query: string) => void;
}) {
  const label = railPhaseLabel(lang, phase);
  const aria = railPhaseAria(lang, phase);
  const status = railPhaseStatus(lang, phase);
  const targets = streamingTargetsFor(streamQuery);

  return (
    <div
      data-testid="music-phase-bar"
      data-music-phase={phase}
      className="relative z-20 flex w-full min-w-0 flex-col gap-1"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <button
          type="button"
          data-testid="music-phase-toggle"
          data-music-phase={phase}
          data-next-music-phase={phase === 'cors' ? 'stream' : 'cors'}
          aria-label={aria}
          title={aria}
          onClick={onToggle}
          className={`flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none shadow-[0_6px_18px_-10px_rgba(0,0,0,0.85)] transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
            phase === 'stream'
              ? 'border-violet-200/40 bg-black/75 text-violet-100'
              : 'border-emerald-200/40 bg-black/75 text-emerald-100'
          }`}
        >
          <span aria-hidden data-testid="music-phase-glyph">{phase === 'stream' ? '▶' : '♪'}</span>
          <span>{label}</span>
        </button>
        <p
          data-testid="music-phase-status"
          role="status"
          aria-live="polite"
          className="min-w-0 flex-1 text-[10px] leading-tight text-white/65"
        >
          {status}
        </p>
      </div>

      {phase === 'stream' && (
        <div
          data-testid="music-stream-panel"
          className="flex w-full min-w-0 flex-col gap-1 rounded-xl border border-violet-200/25 bg-black/75 p-2 shadow-lg backdrop-blur-sm"
        >
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-violet-100/75">
              {railStreamPanelTitle(lang)}
            </span>
            <input
              data-testid="music-stream-query"
              type="search"
              value={streamQuery}
              aria-label={railStreamInputAria(lang)}
              placeholder={railStreamPlaceholder(lang)}
              autoComplete="off"
              enterKeyHint="search"
              onChange={(e) => onStreamQueryChange?.(e.target.value)}
              className="w-full min-w-0 rounded-lg border border-white/20 bg-black/60 px-2 py-1.5 text-xs text-white placeholder:text-white/35 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white"
            />
          </label>
          {targets.length > 0 ? (
            <div data-testid="music-stream-targets" className="flex flex-wrap gap-1.5">
              {targets.map((target) => (
                <a
                  key={target.id}
                  data-testid={`music-stream-open-${target.id}`}
                  href={target.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={railStreamOpenAria(lang, target.label, streamQuery)}
                  className="rounded-full border border-white/25 bg-white/10 px-2.5 py-1 text-[11px] font-medium leading-none text-white/90 transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {target.label}
                </a>
              ))}
            </div>
          ) : (
            <p data-testid="music-stream-no-query" className="text-[10px] leading-tight text-white/55">
              {railStreamNoQuery(lang)}
            </p>
          )}
          <p data-testid="music-stream-honesty" className="text-[10px] leading-tight text-white/55">
            {railStreamPanelNote(lang)}
          </p>
        </div>
      )}
    </div>
  );
}
