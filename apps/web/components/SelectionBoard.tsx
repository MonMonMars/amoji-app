'use client';
// Shared selection board for /select and /change.
// Character picks are the large 2D bighead fan (local stills when packed,
// otherwise the release poster). Scene cards stay the scene size. Language
// uses that same portrait card, shrunk so it is the smallest row. A last row
// of small TTS buttons persists the Edge voice pin. START / Change writes
// prefs, then /chat loads the chosen character. This page does not stream a model.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import ArcFan from './ArcFan';
import SceneBackdrop from './SceneBackdrop';
import ModelThumb from './ModelThumb';
import EmotionClipRow from './EmotionClipRow';
import MuteButton from './MuteButton';
import ImportantButton from './ImportantButton';
import EarlyAudioWarm from './EarlyAudioWarm';
import EarlyAudioUnlock from './EarlyAudioUnlock';
import TtsVoiceRow from './TtsVoiceRow';
import SelectTopBars, { type BoardMode, type CastGenderFilter } from './SelectTopBars';
import StorySetupPanel from './StorySetupPanel';
import { LangCardFace } from './selectors';
import { assetUrl, modelUrl } from '../lib/asset';
import {
  cancelModelPrefetch,
  prefetchModel,
  runWhenIdle,
  scheduleDwellPrefetch,
} from '../lib/model-prefetch';
import { bigheadPath } from '../lib/bighead';
import { playVoiceGreeting } from '../lib/voice';
import { openChatAudio, silenceAllAudio } from '../lib/audio-silence';
import { beginMicPreflightFromGesture, primeChatStartGesture } from '../lib/chat-start-gesture';
import { primeLocationForChatEnter } from '../lib/live-tools';
import { activeVoiceChoice } from '../lib/voice-picks';
import { VOICE_RAIL_GUTTER } from '../lib/voice-rail';
import {
  ALL_CHARACTERS, BACKGROUNDS, LANGS,
  backgroundById, backgroundLetter, characterById, loadPrefs, savePrefs, t, usePrefs,
  type Prefs,
} from '../lib/prefs';
import { selectionBadge, selectionCast, selectPortraitPosition } from '../lib/cast-adjust';
// J-110: display names only. `character.name` / `c.name` is the archived
// asset-pack name and must never be printed (see lib/cast-japanese-names.ts).
import { displayNameFor, taglineFor } from '../lib/cast-japanese-names';
import { profileBoardLine } from '../lib/character-profiles';
import { clearStorySession } from '../lib/story-session';
import { absorbSelectReturnFromSearch, resolveSelectReturnPath } from '../lib/select-return';

export default function SelectionBoard({ mode }: { mode: 'start' | 'change' }) {
  const router = useRouter();
  const [prefs, setPrefs, prefsReady] = usePrefs();
  const [draft, setDraft] = useState<Partial<Prefs> | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [boardMode, setBoardMode] = useState<BoardMode>(() => {
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('amoji.selectMode') === 'story') {
        sessionStorage.removeItem('amoji.selectMode');
        return 'story';
      }
    } catch { /* ignore */ }
    return 'chat';
  });
  const [castGender, setCastGender] = useState<CastGenderFilter>('all');
  const live: Prefs = mode === 'change' ? { ...prefs, ...draft } : prefs;

  useEffect(() => {
    if (mode !== 'start' || typeof window === 'undefined') return;
    absorbSelectReturnFromSearch(window.location.search);
  }, [mode]);

  // Arrival-side guarantee (owner report 2026-12-01): the board is NEVER
  // allowed to have chat audio bleeding underneath it. The chat room cuts
  // everything on unmount; this covers the paths where that cleanup is not the
  // one that ran (deep link into /select, history back, bfcache restore, a
  // client that was already mounted when the fix shipped). Mount stays SILENT
  // — nothing here speaks or greets; a greeting is still tap-only below.
  //
  // Leaving the board re-opens speech (lib/audio-silence.ts openChatAudio):
  // otherwise the gate the chat room closed on its way out would keep every
  // OTHER speaking surface silent for the rest of the session. This never
  // resumes a cut line — it only allows the next deliberate one.
  useEffect(() => {
    silenceAllAudio('left-chat');
    return () => openChatAudio();
  }, []);

  // r2026-11-08 (ADULT ONLY): this board no longer filters the cast by the
  // kid-safe flag. The cast and every scene are always fully available; the
  // wholesome-only subset existed solely for Kid Mode, which is now
  // unreachable. `kidMode` still exists on `live` (pinned false by loadPrefs)
  // so the shape of the prefs object is unchanged for anything reading it.

  const character = characterById(live.character);

  // ── Model prefetch (J-090) ────────────────────────────────────────────────
  // Opening the chat room cold spends most of its wait downloading one VRM
  // (11–25 MB). Warming those bytes while he is still on this board turns the
  // chat room's own load into a cache read. Nothing here parses a model; the
  // budget/gate policy lives in `lib/model-prefetch.ts`.
  //
  // Three triggers, one shared budget:
  //   1. mount — the initial selection (the welcoming default on a fresh
  //      device) is warmed on the first idle after paint;
  //   2. a tap — that character starts immediately, before /chat navigates;
  //   3. a dwell — 500 ms of pointer/focus, or of the card being the selected
  //      one on touch, then that model starts; leaving early cancels.
  const dwellCancel = useRef<null | (() => void)>(null);
  const idleCancel = useRef<null | (() => void)>(null);
  // The ONE speculative URL this board is currently paying for. A newer
  // selection cancels it, so a swipe through 84 cards cannot queue a download
  // per card (the engine is serial; an obsolete 20 MB pull would block the
  // card he actually chose).
  const warmStarted = useRef('');
  // Read by the mount-idle callback so it warms whatever is selected THEN.
  const selectedModel = useRef<string | undefined>(undefined);
  selectedModel.current = character.model;

  const cancelDwell = () => {
    dwellCancel.current?.();
    dwellCancel.current = null;
  };

  /** Start this character's model now (tap / START). Swallows every failure. */
  const warmModel = (model?: string) => {
    const url = modelUrl(model);
    if (!url) return;
    const result = prefetchModel(url);
    if (result.accepted) warmStarted.current = url;
  };

  /** Arm the dwell timer for one card; cancelled by the next arm/leave. */
  const armDwell = (model?: string) => {
    cancelDwell();
    dwellCancel.current = scheduleDwellPrefetch({
      url: modelUrl(model),
      onFire: (url) => {
        const result = prefetchModel(url);
        if (result.accepted) warmStarted.current = url;
      },
    });
  };

  // (a) Mount: after the first paint, warm the card he would start with. The
  // "most welcoming" character is the stored default (`a01-shino` on a fresh
  // device); it is also the initial selection. Never in front of the paint.
  useEffect(() => {
    if (!prefsReady) return undefined;
    idleCancel.current = runWhenIdle(() => {
      const url = modelUrl(selectedModel.current);
      // If a hover already started a different card's download, do not spend a
      // second model's data on the old selection as well.
      if (!url || (warmStarted.current && warmStarted.current !== url)) return;
      warmModel(selectedModel.current);
    });
    return () => {
      idleCancel.current?.();
      idleCancel.current = null;
    };
    // Deliberately once per mount. Later selections are the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefsReady]);

  // (b/c) Selection changes: cancel the model we were paying for if the card
  // changed, then arm the dwell for the new one. On touch (no hover) this is
  // what makes "stay on a card" warm it. On unmount the timer is cleared but a
  // download already running is NOT aborted — it is the one /chat will ask for.
  useEffect(() => {
    if (!prefsReady) return undefined;
    const next = character.model;
    const nextUrl = modelUrl(next);
    if (warmStarted.current && warmStarted.current !== nextUrl) {
      cancelModelPrefetch(warmStarted.current);
      warmStarted.current = '';
    }
    armDwell(next);
    return cancelDwell;
    // `character.id` is the stable identity; the row object is registry data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefsReady, character.id]);

  /** Hover/focus intent from the fan: arm the dwell, restore the selected card
   *  on leave. Only the character fan passes this — scenes/languages do not. */
  const onCardHover = (id: string | null) => {
    if (!id) {
      armDwell(character.model);
      return;
    }
    const hovered = ALL_CHARACTERS.find((c) => c.id === id);
    armDwell(hovered?.model);
  };

  const background = backgroundById(live.background);
  const lang = live.lang;
  const dirty = draft !== null;


  const roster = selectionCast(ALL_CHARACTERS);
  const cast = roster.filter((c) => {
    if (castGender !== 'all' && c.gender !== castGender) return false;
    return true;
  });
  // Every scene, in the fixed daytime → nighttime order (letters stay stable).
  const scenes = BACKGROUNDS;

  const pick = (patch: Partial<Prefs>) => {
    if (mode === 'start') setPrefs(patch);
    else setDraft((d) => ({ ...d, ...patch }));
  };


  /** Merge the visible board into localStorage before /chat (start or change). */
  const flushLivePrefs = (): Prefs => {
    const base = loadPrefs();
    const next: Prefs =
      mode === 'change'
        ? { ...base, ...prefs, ...(draft ?? {}) }
        : { ...base, ...prefs };
    savePrefs(next);
    return next;
  };

  const applyCastGender = (next: CastGenderFilter) => {
    setCastGender(next);
    const nextCast = roster.filter((c) => {
      if (next !== 'all' && c.gender !== next) return false;
      return true;
    });
    if (nextCast.length && !nextCast.some((c) => c.id === live.character)) {
      pick({ character: nextCast[0]!.id });
    }
  };

  /** Narrow an ArcFan id to one of the four shipped language cards. */
  const isLang = (id: string): id is Prefs['lang'] =>
    id === 'en' || id === 'yue' || id === 'zh' || id === 'ja';

  /** Select a language card. Returns false for a card outside the shipped set. */
  const chooseLang = (id: string): boolean => {
    if (!isLang(id)) return false;
    pick({ lang: id });
    return true;
  };

  const confirm = () => {
    if (leaving) return;
    // t767/t777: one Start gesture unlocks AudioContext + asks location for weather/news.
    // Mute All stays intact; geo deny still enters chat (ask city later if needed).
    // t786: unlock audio FIRST; defer geo so iOS silent-<audio> prime is not raced by the
    // permission dialog (which can drop the gesture unlock on iPhone).
    primeChatStartGesture();
    // Same Start gesture: re-probe mic so chat can default-open (iOS needs this).
    try { beginMicPreflightFromGesture(); } catch { /* ignore */ }
    window.setTimeout(() => { try { primeLocationForChatEnter({ fromGesture: true }); } catch { /* ignore */ } }, 120);
    // Audio soft-gate already ran after rules; select goes straight to chat.
    const go = () => {
      clearStorySession();
      const next = flushLivePrefs();
      setPrefs(next);
      // (b) The card he confirmed starts downloading before /chat's own loader
      // asks for it. A tap already warmed it from onConfirm; this covers a
      // plain START after a gender change that reselected the first female.
      warmModel(characterById(next.character).model);
      router.push('/chat');
    };
    // Fade + slight scale, then navigate. Reduced motion skips the wait.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      go();
      return;
    }
    setLeaving(true);
    window.setTimeout(go, 340);
  };

  return (
    <main
      className={`${leaving ? 'fx-select-out' : 'fx-select-in'} fx-select relative flex h-dvh w-screen flex-col overflow-hidden text-white`}
      style={{ background: prefsReady ? background.css : '#0a0a0f' }}
      aria-labelledby="amoji-selection-title"
      aria-busy={!prefsReady}
    >
      <h1 id="amoji-selection-title" className="sr-only">
        {mode === 'start' ? t(lang, 'selectTitle') : t(lang, 'changeCta')}
      </h1>
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-0 z-30 ${leaving ? 'fx-route-veil-out' : 'fx-route-veil-in'}`}
      />
      <EarlyAudioWarm />
      <EarlyAudioUnlock />
      {prefsReady && (
        <ImportantButton
          type="button"
          data-testid="select-back"
          aria-label={t(lang, 'back')}
          title={t(lang, 'back')}
          onClick={() => router.push(mode === 'change' ? '/chat' : resolveSelectReturnPath())}
          icon="back"
          variant="back"
          size="sm"
          className="pointer-events-auto absolute left-3 top-3 z-40 safe-t"
        />
      )}
      {/* Chat select keeps the full scene hero; Story Mode uses its own cast-led card. */}
      {prefsReady && boardMode !== 'story' && (
        <div data-testid="selection-hero" className="pointer-events-none absolute inset-0">
          <SceneBackdrop background={background} />
        </div>
      )}
      {prefsReady && boardMode === 'story' && (
        <div
          data-testid="selection-hero-story"
          className="pointer-events-none absolute inset-0 bg-neutral-950"
          aria-hidden
        />
      )}

      {/* Master mute - top-right. Hold until prefsReady so aria/title lang is not DEFAULT_PREFS. */}
      {prefsReady && (
        <div
          data-testid="selection-mute"
          className="pointer-events-none absolute right-3 top-3 z-40 pt-[env(safe-area-inset-top)]"
        >
          <MuteButton lang={lang} className="pointer-events-auto" />
        </div>
      )}

      <div
        data-testid="selection-thumbs"
        className="relative z-20 flex min-h-0 flex-1 flex-col items-center"
      >
        <SelectTopBars
          lang={lang}
          accent={character.accent}
          boardMode={boardMode}
          onBoardMode={setBoardMode}
          castGender={castGender}
          onCastGender={applyCastGender}
        />
        {boardMode === 'story' ? (
          <StorySetupPanel />
        ) : (
        /* One scroller for the whole board (Mon): cast, scenes, languages,
           voices, reactions and START stack in this single column and share
           this one vertical scrollbar. No row owns its own. */
        <div
          data-testid="select-scroll"
          // Right gutter = the unboxed voice rail (`components/TtsVoiceRow.tsx`,
          // owner 2026-12-08). It is a fixed 44–52 px column so it is always
          // reachable while the board scrolls; reserving its width here is what
          // keeps it off the character card (and off the right end of the
          // reaction strip) instead of covering her.
          style={{ paddingRight: VOICE_RAIL_GUTTER }}
          className={`flex min-h-0 w-full flex-1 flex-col items-center overflow-x-hidden overflow-y-auto overscroll-contain bg-gradient-to-t from-black/60 via-black/25 to-transparent px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-6 ${
            prefsReady ? '' : 'pointer-events-none opacity-0'
          }`}
        >
          <div className="mx-auto flex w-full min-w-0 max-w-7xl flex-col items-center gap-2">
            <section className="pointer-events-auto w-full min-w-0">
              <div className="w-full shrink-0 px-1 text-center">
                <p className="truncate text-lg font-bold drop-shadow-[0_1px_6px_rgba(0,0,0,0.8)] sm:text-xl">
                  {displayNameFor(character)}
                  <span className="ml-1.5 text-sm font-normal text-white/75">{character.gender === 'female' ? '♀' : '♂'}</span>
                </p>
                <p className="truncate text-xs text-white/80 drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)] sm:text-sm">
                  {taglineFor(character, lang)}
                </p>
                {(() => {
                  const flagshipIntro = profileBoardLine(character.id, lang);
                  return flagshipIntro ? (
                    <p
                      data-testid="flagship-profile-intro"
                      className="mx-auto mt-0.5 max-w-xl text-balance px-2 text-[11px] leading-snug text-white/70 drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)] sm:text-xs"
                    >
                      {flagshipIntro}
                    </p>
                  ) : null;
                })()}
                {mode === 'change' && (
                  <p className="mt-0.5 text-[10px] uppercase tracking-widest text-white/60">
                    {dirty ? t(lang, 'previewNew') : t(lang, 'previewCurrent')}
                  </p>
                )}
                <h2 className="mb-1 mt-2 text-center text-[11px] font-medium uppercase tracking-[0.18em] text-white/60">
                  {t(lang, 'chooseCharacter')}
                </h2>
              </div>

              {/* Definite stage height: a flex-1 child has nothing to resolve
                  against inside the page scroller, and the fan measures this box
                  to size its cards. */}
              <div className="relative mx-auto mt-1 h-[clamp(12rem,46dvh,34rem)] w-full">
                <ArcFan
                  ariaLabel={t(lang, 'chooseCharacter')}
                  size="portrait"
                  items={cast}
                  selectedId={prefsReady ? live.character : ''}
                  // Selection only. Wheel, drag, arrow keys, Home/End and the
                  // chevrons all land here — and none of them may speak.
                  onSelect={(id) => pick({ character: id })}
                  // Hover/focus intent only arms the dwell timer (J-090); it
                  // never selects or speaks.
                  onHoverChange={onCardHover}
                  // TAP ONLY (owner 2026-11-25): the greeting belongs to a real
                  // tap / Enter / Space on the card, never to scrolling.
                  onConfirm={(id) => {
                    pick({ character: id });
                    const chosen = cast.find((item) => item.id === id);
                    if (!chosen) return;
                    // (b) The model starts now, not after /chat mounts.
                    warmModel(chosen.model);
                    // Short rotating greet in this character's pitch + the
                    // language's real speaker. Sync inside the tap gesture
                    // (iOS drops a deferred play()); the voice layer keeps it
                    // single-flight and cancels any greeting already speaking.
                    playVoiceGreeting(
                      chosen.id,
                      lang,
                      activeVoiceChoice(lang, chosen.gender).id,
                    );
                  }}
                  label={(c) => displayNameFor(c)}
                >
                  {(c, active) => {
                    const num = selectionBadge(c.id);
                    return (
                      <>
                        <span
                          className="absolute right-2.5 top-2.5 z-20 flex h-8 min-w-8 items-center justify-center rounded-full border-2 border-neutral-950 px-1.5 text-xs font-extrabold text-neutral-950 shadow-[0_2px_8px_rgba(0,0,0,0.6)]"
                          style={{ background: c.accent }}
                          title={`#${num}`}
                        >
                          {num}
                        </span>
                        <ModelThumb accent={c.accent} name={displayNameFor(c)} image={c.image} bighead={bigheadPath(c.id)} crop="face" portraitPosition={selectPortraitPosition(c.id)} faceStyle={c.faceStyle} />
                        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-3 pb-3 pt-12 text-center">
                          <span className="block whitespace-normal break-words text-base font-semibold leading-tight sm:text-lg">{displayNameFor(c)}</span>
                          <span className="text-xs leading-none text-white/75 sm:text-sm">{c.gender === 'female' ? '♀' : '♂'}</span>
                        </span>
                        {active && (
                          <span
                            className="pointer-events-none absolute inset-0 rounded-2xl"
                            style={{ boxShadow: `inset 0 0 0 2px ${c.accent}` }}
                          />
                        )}
                      </>
                    );
                  }}
                </ArcFan>
              </div>
            </section>

            <section className="pointer-events-auto w-full min-w-0" style={{ '--d': '70ms' } as CSSProperties}>
              <h2 className="mb-1 text-center text-[11px] font-medium uppercase tracking-[0.18em] text-white/60">
                {t(lang, 'chooseBackground')}
              </h2>
              <ArcFan
                ariaLabel={t(lang, 'chooseBackground')}
                size="scene"
                items={scenes}
                selectedId={live.background}
                onSelect={(id) => pick({ background: id })}
                label={(b) => `${backgroundLetter(b.id)} ${t(lang, b.nameKey as never)}`}
              >
                {(b, active) => {
                  const letter = backgroundLetter(b.id);
                  return (
                    <>
                      <span
                        data-testid="bg-letter"
                        className="absolute right-1.5 top-1.5 z-20 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-neutral-950 px-1 text-[9px] font-extrabold text-neutral-950 shadow-[0_2px_8px_rgba(0,0,0,0.6)]"
                        style={{ background: active ? '#ffffff' : '#e7e5e4' }}
                        title={letter}
                      >
                        {letter}
                      </span>
                      <span className="absolute inset-0" style={{ background: b.css }}>
                        {b.image && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={assetUrl(b.image)}
                            alt={t(lang, b.nameKey as never)}
                            draggable={false}
                            className="absolute inset-0 h-full w-full object-cover"
                          />
                        )}
                      </span>
                      <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/80 to-transparent px-1.5 pb-1 pt-4 text-center text-[10px] font-medium text-white/90">
                        {t(lang, b.nameKey as never)}
                      </span>
                    </>
                  );
                }}
              </ArcFan>
            </section>

            <section className="pointer-events-auto w-full min-w-0">
              <h2 className="mb-1 text-center text-[11px] font-medium uppercase tracking-[0.18em] text-white/60">
                {t(lang, 'chooseLanguage')}
              </h2>
              <ArcFan
                ariaLabel={t(lang, 'chooseLanguage')}
                size="compact"
                items={LANGS}
                selectedId={live.lang}
                onSelect={(id) => { chooseLang(id); }}
                onConfirm={(id) => {
                  // Tap only: a language card auditions the speaker chat will
                  // use. Swiping the row stays silent.
                  if (!isLang(id)) return;
                  chooseLang(id);
                  playVoiceGreeting(
                    character.id,
                    id,
                    activeVoiceChoice(id, character.gender).id,
                  );
                }}
                label={(l) => l.native}
              >
                {(l, active) => (
                  <span className="relative block h-full w-full" data-dev={`L${LANGS.findIndex((x) => x.id === l.id) + 1}`}>
                    <LangCardFace lang={l} active={active} compact />
                  </span>
                )}
              </ArcFan>
            </section>

            <TtsVoiceRow
              lang={lang}
              characterId={character.id}
              companionGender={character.gender}
              accent={character.accent}
              onLang={(next) => pick({ lang: next })}
            />

            <EmotionClipRow lang={lang} gender={character.gender} accent={character.accent} characterId={character.id} />
          </div>
        </div>
        )}
        {/* START / Change stays visible while prefs sync — only the grid above fades. */}
        <div
          data-testid="selection-confirm"
          className="pointer-events-auto z-30 flex w-full shrink-0 justify-center bg-gradient-to-t from-black/85 via-black/60 to-transparent px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
        >
          <ImportantButton
            type="button"
            onClick={confirm}
            disabled={!prefsReady || leaving}
            data-dev="T1"
            data-testid="selection-confirm-cta"
            aria-label={mode === 'start' ? t(lang, 'confirmCta') : t(lang, 'changeCta')}
            aria-busy={!prefsReady}
            icon="confirm"
            accent={character.accent}
            size="lg"
            className={`fx-press relative shrink-0 disabled:opacity-60 ${
              mode === 'start' ? 'min-w-40 tracking-[0.28em]' : 'min-w-32'
            }`}
          >
            {mode === 'start' ? t(lang, 'confirmCta') : t(lang, 'changeCta')}
          </ImportantButton>
        </div>
      </div>
    </main>
  );
}
