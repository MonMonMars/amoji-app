'use client';
// The chat room — full-screen 3D companion, status plate (top left),
// settings gear (top right), boxless fading chat history + mic orb (bottom).
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import ChatPanel from '../../components/ChatPanel';
import { resolveChatAutoIdle } from '../../lib/chat-auto-idle';
import { clearIdlePick, idlePickFor, saveIdlePick } from '../../lib/idle-pick';
import { applyIdleNormalDefaultMove } from '../../lib/idle-normal-default';
import { isDrawableIdlePin } from '../../lib/idle-chat-picker';
import { idleRailPoseFor } from '../../lib/idle-rail-poses';
import { firstKeptIdleClipId, isDeletedIdleRailClip } from '../../lib/idle-rail-prune';
import ChatIdlePokeRails from '../../components/ChatIdlePokeRails';
import ChatRailDenseColumns from '../../components/ChatRailDenseColumns';
import PokeVoicePicker from '../../components/PokeVoicePicker';
import { POKE_VOICE_IN_CHAT_ENABLED } from '../../lib/poke-voice-picker';
import PosePicker from '../../components/PosePicker';
import { playPokeBurst } from '../../lib/voice';
import { shouldSpeakPokeResponse } from '../../lib/poke-response-cadence';
import { deferChatBookkeeping, liveIphonePokeSpeed } from '../../lib/iphone-poke-speed';
import { notifyPokeBookkeeping } from '../../lib/poke-fast-path';
import { playPokeRailSfx, warmPokeRailSfx } from '../../lib/poke-rail-sfx';
import { clearPosePreview, posePreviewFor, savePosePreview } from '../../lib/pose-picker';
import { rosterGender } from '../../lib/cast-adjust';
import MiniGamePicker, { MiniGameMenuButton } from '../../components/MiniGamePicker';
import DevPanel from '../../components/DevPanel';
import FallbackNotice from '../../components/FallbackNotice';
import SceneBackdrop from '../../components/SceneBackdrop';
import UnderwaterScene from '../../components/UnderwaterScene';
import StarStage from '../../components/StarStage';
import { isStarSceneActive, quitStarScene, setStarSceneActive } from '../../lib/star-scene';
import SettingsSheet from '../../components/SettingsSheet';
import MuteButton from '../../components/MuteButton';
import StatusPlate from '../../components/StatusPlate';
import { bigheadPath } from '../../lib/bighead';
import RequireEntryGate from '../../components/RequireEntryGate';
import RequireChatAudio from '../../components/RequireChatAudio';
import { restorePriorMasterMuteAfterChat } from '../../lib/pre-chat-audio';
import WardrobeSwap from '../../components/WardrobeSwap';
import { requestOpenMiniGame, subscribeMiniGameChrome } from '../../lib/minigames';
import { activeWardrobe } from '../../lib/modular/catalog';
import { useModularSelection } from '../../lib/modular/storage';
import { resolveMiniGameCompanion } from '../../lib/minigames/companion';
import type { ActionGame } from '../../lib/minigames/types';
import { usePrefs, characterById, backgroundById, KID_PERSONA_GUARD, t } from '../../lib/prefs';
// J-110: the roster `name` is an archived asset-pack name. Every user-facing
// surface (title, status plate, chat author, aria) goes through the accessor.
import { displayNameFor, personaFor, speechNameFor } from '../../lib/cast-japanese-names';
import { characterRender } from '../../lib/robot-character';
import { activeStoryScene, storyPersonaSuffix } from '../../lib/story-session';
import { resolveStorySceneGlb } from '../../lib/stories';
import { clearMemory, loadMemory, memorySummaryCount } from '../../lib/memory';
import { clearCompanionDiary } from '../../lib/companion-diary';
import type { ChatStatus } from '../../lib/status';

const CompanionCanvas = dynamic(() => import('../../components/CompanionCanvas'), { ssr: false });
const FaceCompanion = dynamic(() => import('../../components/FaceCompanion'), { ssr: false });

export default function Chat() {
  // r2026-11-08: the 18+ / audio gate renders INSTEAD of the room until it is
  // answered, so no model load, greeting voice or poke SFX can happen for a
  // user who has not confirmed they are an adult and can hear her. This is a
  // render-swap rather than a redirect because a redirect would let the room
  // mount and paint first.
  return (
    <RequireEntryGate>
      <RequireChatAudio>
        <ChatRoom />
      </RequireChatAudio>
    </RequireEntryGate>
  );
}

function ChatRoom() {
  const [prefs, setPrefs, prefsReady] = usePrefs();
  const router = useRouter();
  const [notice, setNotice] = useState<{ reason: 'webgl' | 'asset' } | null>(null);
  const [dev, setDev] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pokeCount, setPokeCount] = useState(0);
  const [pokeZone, setPokeZone] = useState('');
  const [pokeDirection, setPokeDirection] = useState('front');
  const [pokeSectionId, setPokeSectionId] = useState('');
  const [handHold, setHandHold] = useState(0);
  const [handDrag, setHandDrag] = useState(0);
  const [status, setStatus] = useState<ChatStatus>('idle');
  const [memCount, setMemCount] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [gameChromeHidden, setGameChromeHidden] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [idleClip, setIdleClip] = useState<string | null>(null);
  // r282 — owner pinned one idle from the in-chat picker. A pin beats the
  // content-driven rotation until she taps "Auto rotation".
  const [pinnedIdle, setPinnedIdle] = useState<string | null>(null);
  const pinnedIdleRef = useRef<string | null>(null);
  // J-025 — pose preview: apply any playable clip to the character on stage
  // WITHOUT deciding a rail. Separate persisted pin (`amoji.posePreview.v1`);
  // it wins over the rail pin until the owner picks an idle chip or Auto.
  const [previewPose, setPreviewPose] = useState<string | null>(null);
  const previewPoseRef = useRef<string | null>(null);
  // J-209: monotonic ms of the latest canvas pointer/wheel/poke interaction.
  // ChatPanel reads it via a ref getter (no re-render per drag frame) so its
  // quiet NPC pose rotation waits a full 10 s after the last interaction.
  const canvasActivityAtRef = useRef(0);
  const [watchingStars, setWatchingStars] = useState(false);

  // ---- star-watching screen mode ------------------------------------------
  // One explicit flag for "the star scene owns the room". It hides the same
  // chrome the mini-game platform hides, through the same `gameChromeHidden`
  // render switch below — but it does NOT touch the canvas character swap,
  // because stargazing keeps the user's own companion on screen.
  const starScene = watchingStars;
  const chromeHidden = gameChromeHidden || starScene;

  /** Enter/leave the scene. Both the demo chip and a typed turn go through here. */
  const onWatchingStarsActive = (next: boolean) => {
    const wasActive = isStarSceneActive();
    setStarSceneActive(next);
    setWatchingStars(next);
    // A typed turn during stargazing is an exit too: run the same teardown so
    // the bed-observing-star audio does not outlive the scene.
    if (!next && wasActive) quitStarScene();
  };

  // Hold chrome/canvas until amoji.prefs.v1 sync — same gate as /select prefsReady.
  const bootReady = prefsReady;

  useEffect(() => subscribeMiniGameChrome(setGameChromeHidden), []);
  useEffect(() => () => { restorePriorMasterMuteAfterChat(); }, []);

  /**
   * Leave for the character-selection board (`/change`): fade the room out, then
   * route. J-130 — this deliberately does NOT hand the body a new idle stance.
   *
   * Owner, 2026-12-13, verbatim: 「something funny, when I press the top left
   * button, enter the character selection page. the character will suddenly
   * blended to her left side, a sudden big body blend」
   *
   * WHAT WAS WRONG (not layout, not camera): leaving used to run
   * `setIdleClip(resolveChatAutoIdle({ sessionFarewell: true }))`, which returns
   * `HelloWave`. That clip is farewell-ONLY, so the canvas's
   * `resolveIdleClipForPlay()` remaps it to `IdleQuaterniusHuman` — a different
   * author rig from the stance she was holding (rail 10 `IdleRpmFStanding001` by
   * default). Two different families may not crossfade long, so the mixer used
   * `IDLE_INCOMPAT_CROSSFADE_S` (0.32 s, `lib/idle-clip-family.ts`): a
   * rig-sized whole-body swing started on the same frame as the route fade.
   * That 0.32 s cut is the "sudden big body blend".
   *
   * WHY REMOVING IT IS THE FIX, NOT ANIMATING IT: the board renders 2D bigheads
   * only — there is no second stage to hand her over to — and the room fades out
   * over 0.32 s and routes at 340 ms, so a farewell stance could never finish.
   * The correct transition is to hold the stance already on stage: no stance
   * request, no crossfade, no lateral movement at all. A real goodbye line still
   * waves through the one-shot performance path (`MOVE_CLIP.goodbye`).
   */
  const openSelect = () => {
    if (leaving) return;
    const go = () => router.push('/change');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      go();
      return;
    }
    setLeaving(true);
    window.setTimeout(go, 340);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '`') setDev((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Escape quits the star screen, in the capture phase so it cannot leak to the
  // chat controls underneath (MiniGameOverlay / MiniGamePicker parity).
  useEffect(() => {
    if (!starScene) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      quitStarScene();
      setWatchingStars(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [starScene]);

  useEffect(() => {
    setMemCount(memorySummaryCount(loadMemory()));
  }, []);

  const character = characterById(prefs.character);
  // Display name for every screen/aria label; kana/romaji for the speech
  // paths only (the startup line says "I'm {name}" out loud).
  const shownName = displayNameFor(character);
  const speechName = speechNameFor(character, prefs.lang);
  // Owner 2026-12-06: "The poke voice 2. Now is a bit delayed according to the
  // poke move." The recording is not late (chip 2 female answers 10 ms after
  // its first byte); the tap-time fetch of an unloaded MP3 was. Silent preload
  // of the on-stage gender's rail takes on mount and on every character change,
  // so the first tap plays from memory. Warming never calls `play()`.
  useEffect(() => {
    if (!bootReady) return;
    warmPokeRailSfx(rosterGender(character.id));
  }, [bootReady, character.id]);
  useEffect(() => {
    // J-095 (2026-12-10): the owner moved the normal idle to rail 10. A device
    // that still holds the OLD default (rail 26) as a pin or preview would keep
    // showing it and never pick up the change. Drop only that old default, once.
    applyIdleNormalDefaultMove();
    // A saved pin (idle picker) survives reload and wins over the greet pick;
    // otherwise fall back to the normal content-driven opening idle.
    //
    // 2026-12-01: the rail shrank from 13 poses to 10 (distinct situations), so
    // a pin saved in `amoji.idlePick.v6` can point at a clip that no longer has
    // a chip. That must degrade to Auto rotation — not a stuck pose with no
    // selected chip. The pin is dropped so the next visit starts clean.
    //
    // J-131 (2026-12-13): the rail is now his five keeps. A device that held a
    // pin on any of the 22 deleted poses (8/9 included) must NOT resurrect that
    // row: `isDrawableIdlePin` fails, the stored pin is cleared, and the opening
    // idle falls back to a kept pose (never a deleted one).
    const saved = idlePickFor(character.id);
    const pin = saved && isDrawableIdlePin(saved) ? saved : null;
    if (saved && !pin) clearIdlePick(character.id);
    // J-025 — a stored pose preview is the owner's last look at a clip and
    // outranks the rail pin on reload. It is NOT a rail decision: picking an
    // idle chip or Auto clears it (pickIdle / resumeAutoIdle / resumePose).
    // A preview pointing at a deleted pose is scrubbed by `posePreviewFor`.
    const preview = posePreviewFor(character.id);
    previewPoseRef.current = preview;
    setPreviewPose(preview);
    pinnedIdleRef.current = pin;
    setPinnedIdle(pin);
    const autoIdle = resolveChatAutoIdle({
      assistantText: '',
      openGreet: true,
      characterId: character.id,
    });
    // Never open on a pose he deleted: if the content-driven pick lands on one,
    // use a kept pose instead of starting the room with a pruned animation.
    setIdleClip(preview ?? pin ?? (isDeletedIdleRailClip(autoIdle) ? firstKeptIdleClipId() : autoIdle));
  }, [character.id]);

  /** Pin one idle from the picker — live swap now, persisted for reload. */
  const pickIdle = (clipId: string) => {
    const saved = saveIdlePick(character.id, clipId);
    if (!saved) return;
    // An idle choice ends the pose preview: the rail owns the body again.
    clearPosePreview(character.id);
    previewPoseRef.current = null;
    setPreviewPose(null);
    pinnedIdleRef.current = saved;
    setPinnedIdle(saved);
    setIdleClip(saved);
  };

  /** Clear the pin and hand the body back to normal rotation/chat motion. */
  const resumeAutoIdle = () => {
    clearIdlePick(character.id);
    clearPosePreview(character.id);
    previewPoseRef.current = null;
    setPreviewPose(null);
    pinnedIdleRef.current = null;
    setPinnedIdle(null);
    setIdleClip(null);
  };

  /**
   * J-025 — preview one pose on the character already on stage. This is the
   * SAME `idleClip` path the idle rail uses (CompanionCanvas → playNamedIdle →
   * playClipAsIdle), so plant-feet's freed/planted decision is unchanged. The
   * preview pin is separate from `amoji.idlePick.v6`; no rail membership,
   * order or curation changes here.
   */
  const pickPose = (clipId: string) => {
    const saved = savePosePreview(character.id, clipId);
    if (!saved) return;
    previewPoseRef.current = saved;
    setPreviewPose(saved);
    setIdleClip(saved);
  };

  /** Leave preview: restore the rail pin if one exists, else auto rotation. */
  const resumePose = () => {
    clearPosePreview(character.id);
    previewPoseRef.current = null;
    setPreviewPose(null);
    setIdleClip(pinnedIdleRef.current ?? null);
  };

  const background = backgroundById(prefs.background);
  const storyScene = activeStoryScene();
  const inStory = !!storyScene;
  const sceneGlbUrl = storyScene ? resolveStorySceneGlb(storyScene) : undefined;
  const storedWardrobe = useModularSelection();
  const wardrobe = activeWardrobe(character.id, storedWardrobe);
  const gameCompanion = resolveMiniGameCompanion(prefs.character, prefs.lastFemale);
  const canvasCharacter = gameChromeHidden ? gameCompanion : character;
  const canvasWardrobe = gameChromeHidden ? null : wardrobe;
  // Render discriminator — checked BEFORE any VRM mount. A face2d character
  // (the 2D robot face) has no model, so the WebGL canvas must never see it.
  const faceOnly = !gameChromeHidden && characterRender(canvasCharacter) === 'face2d';
  // A pinned pose also drives the 2D face's expression (Pixel / Mira have no
  // body): each rail row carries the attitude for its situation, so an idle
  // chip is never a dead button on a face-only companion.
  const pinnedPoseFace = idleRailPoseFor(pinnedIdle)?.face;
  const pokeCountRef = useRef(0);
  const handlePoke = useCallback((zone: string, direction?: string, sectionId?: string) => {
    // J-187: answer in the tap turn. React state is only for ChatPanel
    // bookkeeping — the SFX must not wait for that render.
    const nextCount = pokeCountRef.current + 1;
    pokeCountRef.current = nextCount;
    const speaks = zone !== 'hand' && shouldSpeakPokeResponse(Date.now());
    playPokeBurst(character.id, prefs.lang, zone || 'torso', nextCount, {
      allowSpeech: speaks,
    });
    // Recoil is already armed on the canvas. Paint that frame before
    // ChatPanel bookkeeping reconciles the huge panel on iPhone.
    deferChatBookkeeping(() => {
      // J-194: on iPhone the tap has already answered (provisional recoil +
      // decoded SFX). Four setStates here reconcile the entire chat room for
      // values only ChatPanel's idle clock reads, so ping that clock directly
      // instead. PC keeps the original state path byte-identical.
      if (liveIphonePokeSpeed().fastPokeTap) {
        notifyPokeBookkeeping();
        return;
      }
      setPokeCount(nextCount);
      setPokeZone(zone);
      setPokeDirection(direction || 'front');
      setPokeSectionId(sectionId || '');
    });
  }, [character.id, prefs.lang]);
  const handleHandHold = useCallback(() => {
    playPokeBurst(character.id, prefs.lang, 'hand', 0, { allowSpeech: false });
    deferChatBookkeeping(() => {
      setHandHold((c) => c + 1);
    });
  }, [character.id, prefs.lang]);
  const handleHandDrag = useCallback(() => {
    setHandDrag((c) => c + 1);
  }, []);
  const startFromMenu = (kind: ActionGame) => {
    setPickerOpen(false);
    requestOpenMiniGame(kind);
  };
  const storyTitle = storyScene
    ? (storyScene.title[prefs.lang] || storyScene.title.en)
    : '';

  return (
    <main
      data-testid={inStory ? 'story-mode-room' : 'chat-mode-room'}
      data-story-mode={inStory ? '1' : '0'}
      className={`${leaving ? 'fx-select-out' : 'fx-select-in'} relative h-dvh w-screen overflow-hidden text-white`}
      style={{ background: bootReady ? background.css : '#0a0a0f' }}
      aria-busy={!bootReady}
      aria-labelledby="amoji-chat-title"
    >
      <h1 id="amoji-chat-title" className="sr-only">
        {inStory ? `${storyTitle} — ${shownName}` : shownName}
      </h1>
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-0 z-30 ${leaving ? 'fx-route-veil-out' : 'fx-route-veil-in'}`}
      />
      {bootReady && <SceneBackdrop background={background} />}
      {/* J-131 (owner 2026-12-13): the two swimming idle poses get a procedural
          water scene — rising bubbles, drifting fish, light shafts — drawn in
          code behind her (`lib/underwater.ts`, no image assets, no WebGL). It
          only paints for rail 1 / rail 2, fades in and out, and its rAF loop
          stops completely for every other pose. Visual only: it never touches
          the rig, the pose or the camera. */}
      {bootReady && <UnderwaterScene clipId={idleClip} />}
      {bootReady && (
        <StarStage
          active={starScene}
          lang={prefs.lang}
          onQuit={() => setWatchingStars(false)}
        />
      )}
      {bootReady && (faceOnly ? (
        <FaceCompanion
          accent={canvasCharacter.accent}
          seedKey={canvasCharacter.id}
          status={status}
          poseExpression={gameChromeHidden ? undefined : pinnedPoseFace}
          onPoke={handlePoke}
        />
      ) : (
        <CompanionCanvas
          accent={canvasCharacter.accent}
          sceneGlbUrl={sceneGlbUrl}
          seedKey={canvasCharacter.id}
          libraryOnly={gameChromeHidden}
          wardrobeHeadId={canvasWardrobe?.headId}
          wardrobeBodyId={canvasWardrobe?.bodyId}
          lighting={background.setting === 'indoor' ? 'indoor' : 'outdoor'}
          onNotice={setNotice}
          idleClip={gameChromeHidden ? null : idleClip}
          stargazing={watchingStars}
          onPoke={handlePoke}
          onHandHold={handleHandHold}
          onHandDrag={handleHandDrag}
          onUserActivity={() => { canvasActivityAtRef.current = Date.now(); }}
        />
      ))}
      {/* top bar: status plate (left) + mini-games, wardrobe, settings (right).
          Hidden for the whole title → play session so the HUD does not overlap it. */}
      {!chromeHidden && (
        <div className={`pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 p-3 ${bootReady ? '' : 'opacity-0'}`}>
          <div className="pointer-events-auto min-w-0 space-y-2">
            <StatusPlate
              name={shownName}
              accent={character.accent}
              characterId={character.id}
              /* J-144: the same resolver the selection board's card uses
                 (ModelThumb `bighead={bigheadPath(c.id)}`), so tapping a card
                 cannot show a different face in the chat corner. The CDN
                 release still is only the fallback when no bighead exists. */
              portrait={bigheadPath(character.id) ?? character.image}
              lang={prefs.lang}
              status={status}
              memCount={memCount}
              onOpenSelect={openSelect}
            />
            {inStory && (
              <div
                data-testid="story-mode-badge"
                role="status"
                aria-label={
                  prefs.lang === 'yue' ? `故事：${storyTitle}`
                    : prefs.lang === 'zh' ? `故事：${storyTitle}`
                      : prefs.lang === 'ja' ? `ストーリー：${storyTitle}`
                        : `Story: ${storyTitle}`
                }
                className="max-w-[min(100%,18rem)] rounded-2xl border border-amber-300/35 bg-black/55 px-3.5 py-2 shadow-sm backdrop-blur-md"
              >
                <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-amber-100/85">
                  {prefs.lang === 'yue' ? '故事進行中' : prefs.lang === 'zh' ? '故事進行中' : prefs.lang === 'ja' ? '物語進行中' : 'In story'}
                </p>
                <p className="mt-0.5 text-sm font-semibold leading-snug text-white">
                  {storyTitle}
                </p>
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {/* Hold until bootReady so MuteButton aria/title lang is not DEFAULT_PREFS (select prefsReady parity). */}
            {bootReady && <MuteButton lang={prefs.lang} compact />}
            {!inStory && !faceOnly && (
              <WardrobeSwap
                lang={prefs.lang}
                characterId={character.id}
                onCharacter={(id) => setPrefs({ character: id })}
              />
            )}
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              title={t(prefs.lang, 'settings')}
              aria-label={t(prefs.lang, 'settings')}
              data-dev="S1"
              className="ui-btn pointer-events-auto relative flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-black/30 text-base text-white/90 shadow-sm backdrop-blur-md hover:bg-black/50 sm:h-10 sm:w-10"
            >
              ⚙️
            </button>
            {!inStory && (
              <MiniGameMenuButton lang={prefs.lang} onClick={() => setPickerOpen(true)} />
            )}
          </div>
        </div>
      )}

      {notice && !chromeHidden && <FallbackNotice reason={notice.reason} lang={prefs.lang} />}
      {dev && !chromeHidden && <DevPanel />}
      {!chromeHidden && (
        <SettingsSheet
          open={sheetOpen}
          prefs={prefs}
          onChange={setPrefs}
          onClose={() => setSheetOpen(false)}
          memCount={memCount}
          onForget={() => {
            clearMemory();
            clearCompanionDiary(character.id);
            setMemCount(0);
          }}
        />
      )}

      {/* Empty margins pass through to the canvas. Only the chat controls take hits. */}
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 z-10 ${bootReady ? '' : 'opacity-0'}`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        {bootReady && <ChatPanel
          key={`${character.id}:${prefs.lang}`}
          characterName={shownName}
          characterSpeechName={speechName}
          characterId={character.id}
          lang={prefs.lang}
          accent={character.accent}
          persona={(() => {
            const story = storyPersonaSuffix(prefs.lang);
            // r2026-11-08: `prefs.kidMode` is pinned false by loadPrefs/savePrefs
            // (adult-only product), so the KID_PERSONA_GUARD branch is now
            // unreachable. It is kept so the persisted field keeps a meaning
            // rather than being a dangling key in old records.
            const base = prefs.kidMode ? `${personaFor(character)}\n\n${KID_PERSONA_GUARD}` : personaFor(character);
            return story ? `${base}\n\n${story}` : base;
          })()}
          backgroundId={background.id}
          characterGender={character.gender}
          kidMode={prefs.kidMode}
          pokeCount={pokeCount}
          pokeZone={pokeZone}
          pokeDirection={pokeDirection}
          pokeSectionId={pokeSectionId}
          handHoldCount={handHold}
          handDragCount={handDrag}
          onStatus={setStatus}
          onMemCount={setMemCount}
          externalActivityAt={() => canvasActivityAtRef.current}
          onAutoIdle={(clip) => {
            // A pinned picker idle is authoritative; chat motion only drives
            // the body while no pin is set.
            if (pinnedIdleRef.current) return;
            // A pose preview also owns the body (J-025) until Auto is tapped.
            if (previewPoseRef.current) return;
            setIdleClip(clip);
          }}
          onWatchingStarsActive={onWatchingStarsActive}
          starSceneActive={starScene}
        />}
      </div>
      {/* r2026-11-30 — two in-room trigger rails. No sheet, no scrim: the left
          column lists the owner-selected idle chips (9–12), the right column
          lists the 7 distinct poke reaction SFX. Both live in the side margin
          (see lib/chat-rails-geometry.ts), so the character stays fully visible
          while a chip is tapped and while the one-shot plays.
          2026-12-01: no `faceOnly` exclusion — the owner asked for the rails on
          Pixel and Mira too. The 2D face box now leaves a 48 px gutter each
          side (faceColumnRect) so the chips cannot overlap it; a pinned pose
          drives the face expression instead of a body pose. */}
      {bootReady && !chromeHidden && !inStory && !leaving && (
        <ChatIdlePokeRails
          lang={prefs.lang}
          gender={rosterGender(character.id)}
          pinnedClipId={pinnedIdle}
          onPick={pickIdle}
          onAuto={resumeAutoIdle}
          // Right rail = one-shot reaction SFX. The character's gender decides
          // which take plays; a family with no take for that gender is silent
          // by the owner's 2026-12-05 decision (never the other gender's clip).
          // Body-hit pokes still go through playPokeBurst (spoken line + zone
          // SFX) in ChatPanel.
          onPokeVoice={(variant) => playPokeRailSfx(variant, rosterGender(character.id))}
        />
      )}
      {/* Owner 2026-12-05 (J-035): "move in new poke voice for me to select."
          One more small chip in the right margin (below the seven preview chips,
          above the composer clear zone) opens the pin list. The pick persists in
          `amoji.pokeVoice.v3` and recordedPokeClip reads it on the next body tap;
          Auto hands the call back to rail chip #1 (`oh`). Nothing here is a sheet:
          no scrim, no full-screen panel, and the character stays visible.
          J-029's quarantine is superseded in J-035 — the owner asked to select. */}
      {bootReady && !chromeHidden && !inStory && !leaving && POKE_VOICE_IN_CHAT_ENABLED && (
        <PokeVoicePicker
          lang={prefs.lang}
          gender={character.gender === 'male' ? 'male' : 'female'}
        />
      )}
      {/* Owner 2026-12-08 03:10: "Keep them but show all the buttons outside on
          the chat room. And show them with number. So I can select which one to
          stay." The `姿` / `声` triggers above stay; their whole contents are now
          ALSO laid out as two dense numbered strips (`P1…` pose library,
          `V1…` voice library) inboard of the two rails, so no clip is reachable
          only through a popup. A strip needs air between the rail and her body,
          and a 2D face card leaves only a 48 px gutter — so they are not mounted
          on a face-only companion, exactly like `PosePicker` (no body to pose).
          Numbers and the removal rule: lib/rail-numbering.ts +
          docs/RAIL_NUMBERS.md. */}
      {bootReady && !chromeHidden && !inStory && !leaving && !faceOnly && (
        <ChatRailDenseColumns
          lang={prefs.lang}
          gender={character.gender === 'male' ? 'male' : 'female'}
          selectedPose={previewPose}
          onPickPose={pickPose}
        />
      )}
      {/* Owner 2026-12-05 (J-025): "Put pose button at the chat room and let
          me see how the work in my model first." One small chip at the bottom
          of the LEFT pose column (left = poses, right = voice) opens the pose
          preview list. A pick is applied through the existing `idleClip` path
          and persisted in `amoji.posePreview.v1`; it never touches the curated
          rail, so no pose is promoted by previewing it. Hidden on a 2D face
          companion, which has no body to pose. */}
      {bootReady && !chromeHidden && !inStory && !leaving && !faceOnly && (
        <PosePicker
          lang={prefs.lang}
          selected={previewPose}
          onPick={pickPose}
          onAuto={resumePose}
        />
      )}
      {pickerOpen && (
        <MiniGamePicker
          lang={prefs.lang}
          onClose={() => setPickerOpen(false)}
          onPick={startFromMenu}
        />
      )}
    </main>
  );
}
