'use client';
// Chat room panel — boxless fading history, hero mic with the emotion orb.
// r2026-10-03.13: ChatGPT-style voice mode (mic stays open, real-speech
// barge-in, typing still live), a clean white mic icon when idle, and
// giggle + whole-body laugh reactions whenever something's funny.
// r2026-10-03.17: the daily check-in wears the mood of whatever she recalls —
// a happy "a week ago today…" lands on a smiling face, a sad one softens it.
// r2026-10-03.18: mid-conversation she reacts to how the USER feels the
// instant they say it — "I'm so tired" softens her face and orb before her
// reply is even generated; the felt mood stays as a floor under the LLM's
// reply hints (typed path and voice path both funnel through send()).
// r2026-10-03.20: amplified feelings land harder — 超開心 / 勁? / very tired
// / ???嬉?? scale the reaction strength; plain moods stay gentle.
// r2026-10-03.21: amplified feelings now lift her VOICE too — 超開心 rings
// brighter and quicker, 勁? slower and softer; plain moods unchanged.
// r2026-10-03.24: the felt mood now tints her VOICE while she waits — the
// first "hmm…", every thinking-out-loud phase, and idle chatter all wear the
// user's last felt mood (sad → softer 嗯……我?度諗, happy → livelier,
// angry → de-escalating); the face/orb already wore it — now the waiting does.
// r2026-10-03.25: her LAUGH wears it too — a joke after "I'm so tired" gets
// a soft slow chuckle and a gentle joy, not a full burst; an angry mood gets
// a wry chuckle that defuses, a sad one a warm "thanks, I needed that".
// r2026-10-03.26: her POKE reaction wears it too — poking her while you're
// sad gets a gentle apologetic gasp and a low-surprise flinch (not
// a full startle); a tired one a soft "oh…"; an angry one a wry "hey—";
// no felt mood keeps the classic personality cry and the old voice numbers.
// r2026-10-03.27: if her LLM brain runs out of credit mid-session, client-chat
// parks it and fires 'amoji:brain-degraded' — we surface one small note in
// the history so the switch to the free lane is explained, not mysterious.
// r2026-10-03.29: the hero mic is now ONLY a circle — no hard border, no
// square edge. Soft circular glow (inset rings follow the border-radius),
// bigger 80px button, 72px orb drawn inside its own safe margin.
// r2026-10-03.30: long-term memory v4 — every completed turn is stored as
// the conversation thread (last user words + her reply), so the next session
// opens with "last time we were talking about…" and her prompt always
// carries the open topic.
// r2026-10-03.38: staged idle — when the USER goes quiet, body keeps moving
// (passive idle / stretch) and soft topic offers may fire; never blame silence
// ("you've gone quiet" / "are you still there" / "did you walk away"). Any real
// user action (message, poke, spoken word, even tapping the mic off) resets.
// r2026-10-03.39: activity dialogue sets her body off — "sing for me",
// "跳一下", "kung fu!", "太極", "play the piano", "跑步" each trigger a
// choreographed movement-library performance while her reply plays.
// r2026-10-03.40: she actually SINGS — a sing trigger now rides a real
// melodic contour (one note per clause): she sings the lyric-like reply
// itself, or a little ditty from the per-language song bank, while the r.39
// sing performance plays on for the whole song.
// r2026-10-04.42: together-modes — she plays mini-games (RPS / guess-the-
// number / dice, LLM-free so they're instant and fair), sings a call-and-
// response DUET with you (you take a line, she takes a line, last line
// together), and shares a MEAL (your "eat with me" gets a toast as the vocal
// lead of her reply). "Quit" ends a running game or duet gracefully.
// r2026-10-04.45: trainer lessons (Wii Fit-style, researched from the 2007
// original) — "做瑜伽" / "打太極" / "教我功夫" / "熱身" start a step-by-step
// follow-along routine: she demos each move from the movement library and
// cues breathing/counts, one step per message, LLM-free even when the brain
// is slow; "quit" bows out gracefully with a per-routine farewell.
// r2026-10-04.47: warm-up dialogue — while her reply generates, ONE transient
// placeholder bubble carries the wait: preloaded warm lines (praise, curiosity,
// encouragement, in her own language, mood-tinted) play in it every few
// seconds and are spoken aloud, so the load time reads as her reacting to
// you, not a pause; the first stream token takes the bubble over and the real
// reply commits in its place. Replaces the old thinking-out-loud interval.
// r2026-10-04.48: performance theatre — (a) every few turns, a slow brain
// becomes a SHOW: she dances to an original WebAudio theme composed for her
// personality while the reply generates; (b) in quiet moments she offers
// a private performance ("I just learned a new dance — want to see?") and
// remembers the offer until you answer — YES starts the show instantly
// (her signature song sung live, or a full dance number); (c) every few idle
// lines she teaches you something she can do (games, lessons, duets, meals,
// voice mode, memory). Generic BGM stops the moment her real reply lands (no fade).
// r2026-10-04.61: the history fade is POSITION-based, not age-based (Master
// Simon: scrolled-up old lines must stay readable). Every message renders
// fully opaque; a mask on the panel fades by on-screen HEIGHT only — the
// bottom line is 100%, each line higher a step dimmer, the top melts away.
// Scrolling an old message down into the bright zone makes it crisp again.
// r2026-10-04.84: the mic frost went SQUARE on iOS — WebKit renders
// backdrop-filter over the FULL rectangular border-box no matter the
// border-radius (r62's overflow:hidden cured some iOS versions, not all).
// The blur is gone from the button entirely: a slightly deeper solid
// bg-black/55 keeps the same readability with zero backdrop-filter, so
// there is physically no rectangle left to see.
// r2026-10-04.70: ADAPTIVE DIALOGUE — her words now fit the world: (a) idle
// chatter first tries a line belonging to the current backdrop (new lib/
// adaptive.ts), so sitting under the aurora sounds different from a rainy
// night; (b) her system prompt gains a block naming the scene + calibrating
// warmth from the pairing — opposite-sex gets gentle affection, same-gender
// gets best-mate banter, kid mode stays friendship-only, and "secret" (the
// default) adds nothing at all, so users who never pick keep the old voice.
// r2026-10-04.70b: typecheck fix — userGender state admits `undefined`
// (loadProfile().gender is optional; never-set profiles stay 'secret'-free).
// r2026-10-04.81: voice mode speaks onto the screen — the half-heard words
// stream into a live italic user bubble the moment they're recognized, and
// the utterance auto-sends ~1.1s after you stop talking (endpointing lives
// in lib/listen.ts), exactly like ChatGPT/Grok voice mode.
// r2026-10-04.82: the world gains a voice — the ambient bed for the current
// backdrop (rain + distant thunder, campfire crackle, wind + birdsong…)
// runs for as long as the chat lives (lib/sfx.ts), and poking her now lands
// with a soft boing alongside the ouch.
// r2026-10-04.86: her performances now carry real music to the END — the
// sung reply, the call-and-response duet and the piano move run on the
// performance layer (startPerformanceMusic), whose preserve flag keeps the
// chat pipeline's generic stopMusic() cleanup from cutting her song dead
// the moment the reply commits (the long-standing gap: MOVE_SFX_SKIP said
// "the music engine carries sing", but no engine was ever started). The
// piano trigger starts the Karplus-Strong piano arrangement — the theme's
// melody in her right hand over rolling broken chords in her left — while
// her body plays the seated keys choreography and the piano prop stands in.
// r2026-10-04.87: a real Silero VAD rode the mic (lib/vad.ts) — raw audio
// frames, so it knew REAL speech from background noise the instant your voice
// started, and flushed pending words ~0.7s after you stopped. It opened a
// SECOND capture stream beside the recognizer, which is exactly what dies on a
// phone's single audio session, so r2026-12-08 removed it from voice mode: the
// recognizer is now the one capture client (lib/voice-session.ts) and its own
// onSpeechStart / ~1.1s endpoint do barge-in and end-of-utterance.
// r2026-10-04.87b: (historical) the VAD handle was stored as {stop()}, not a
// bare function — TS2322/TS2349 broke the CI+Pages build.
// r2026-10-05.97: streamed replies speak the FIRST complete sentence live —
// she starts talking the moment a sentence closes in the stream instead of
// waiting for the whole reply (voice starts seconds earlier on long replies);
// if the finished reply is exactly that sentence, the final speak pass no
// longer repeats it.
// r2026-10-05.100: completion-gated speak guarantee — the r97 skip checked
// "did we TRY to speak the streamed first sentence", not "did sound actually
// START". On Simon's iPhone every tier could silently fail mid-stream and
// the final pass still skipped the re-speak: a perfect voice chain still
// produces total silence when nothing is allowed to call it. The skip now
// requires voiceStartedSince() — a stamp written ONLY inside a tier's
// audio-start callback — so a silently-failed streaming attempt falls
// through to the guaranteed full-reply speak. A rare double-speak beats
// permanent silence.
// r2026-10-06.136: ROOT CAUSE of the dead mic/textbox — the r120 lower-third
// scroll pad is `absolute inset-x-0 bottom-0 z-0` INSIDE this panel and
// renders AFTER the input row; at the same stacking level later DOM wins,
// so the pad painted over and hit-tested AHEAD of the hero mic and the text
// field ("can't click the text box and the mic button"). The input row now
// carries z-10 so it takes its clicks back.
import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { feedUtterance, applyContentMood, setThinkingPose, triggerLaugh, triggerMove, holdMove, clearMove, setPerfMotionProfile, clearPerfMotionProfile } from '../lib/companion';
import { martialFlowDemoTurn, type MartialFlowKind } from '../lib/martial-speak-guard';
import { detectMove } from '../lib/moves';
import { restoreHistoryForCharacter, saveHistory } from '../lib/companion-store';
import { appendUserTurn, hasPendingUserTurn, isLoadingCaptionLine, newMessageId, type ChatTurn } from '../lib/chat-turn-log';
import { commitHeardCaption } from '../lib/caption-commit';
import { routeHeardTurn } from '../lib/heard-turn-route';
import { notifySpeaking, isSpeaking, speechAudioStartSeq } from '../lib/speech';
import { pickLine } from '../lib/chatter';
import { pickIdleLine } from '../lib/persona-chatter';
import { pickIdleCompanionLine } from '../lib/idle-talk';
import { buildSessionBridgeLine, saveSessionAnchor, takeSessionAnchor } from '../lib/session-anchor';
import { noteCompanionDiaryTurn } from '../lib/companion-diary';
import { pickMoodIdleLine } from '../lib/mood-chatter';
import { gateSpokenLine, safeIdleFallback, scrubCompanionSpoken, scrubHistoryResumeAsks, scrubTopicMenuAsks } from '../lib/spoken-line-sanity';
import { guardCommercialSongReply, isCommercialSongOffer } from '../lib/music-copyright';
import { isSpeakableText, scrubLiveFactsSpoken } from '../lib/speak-text';
import { newsSummaryFailedLine } from '../lib/web-summary';
import { personalityProfile, personalityPrompt } from '../lib/personality';
import { voiceOpening, type VoiceId } from '../lib/personality-voice';
import { laughStyleFor, LAUGH_RE } from '../lib/laugh';
import { assetUrl } from '../lib/asset';
import { clientChat, markNoApiRoute, shouldSkipApiProbeNow, warmLane } from '../lib/client-chat';
import { roleReplyDuplicate, type ReplyRoleId, type ReplyRoleStage } from '../lib/reply-roles';
import { prepareTtsOrigin } from '../lib/gtts';
import { loadStorySession, storyOpeningLine } from '../lib/story-session';
import { guardCompanionTurn, type HelplineRegion } from '../lib/crisis';
import { readHelplineLocationHints } from '../lib/crisis-location';
import {
  consumeChatTurn,
  quotaExceededCopy,
} from '../lib/daily-quota';
import { planStatus } from '../lib/billing';
import {
  browserGeolocationPermission,
  clientLiveContext,
  isLiveFactsOnlyTurn,
  markTimeLocationAsked,
  newsSpokenHonestTell,
  planNeedsLiveContext,
  planTools,
  probeLocationForLocalTime,
  timeLocationGate,
} from '../lib/live-tools';
import { isSearchOnlyWorld } from '../lib/llm-web-search';
import { spokenWorldClock } from '../lib/world-clock';
import {
  OPEN_CHEER_MS,
  buildOpenCheerLine,
  isFreshOpenPhase,
  markChatRoomClosed,
  markChatRoomOpened,
  markOpenIdleBriefDone,
  openIdleBriefAlreadyDone,
  markOpenCheerDone,
  openCheerAlreadyDone,
} from '../lib/open-phase';
import {
  undecidedTopicReply,
  userUndecided,
} from '../lib/topic-suggestions';
import { speak, stopSpeaking, stopSpeakingForInterrupt, pauseSpeechForOverlay, sing, playLaughBurst, voiceStartedSince, speechPending, speechStillQueued, speechLeadDiverged, speechRemainder, speechTailAfterLead, whenSpeechIdle, resumeVoiceEngines, primeAudioForChatEnter, beginSpeechUtterance, captureSpeechUtterancePin, withUtterance, startWaitingPhase, endWaitingPhase, armReplayForGesture, interruptedSpeechSnapshot, dropSpeechHold, dismissReplayHint, type SpeechUtterance } from '../lib/voice';
import { resetPokeResponseCadence } from '../lib/poke-response-cadence';
import { advanceShyHandDrag, shyHandDragLine, SHY_HAND_MOOD, type ShyHandDragState } from '../lib/shy-hand-drag';
import { isAppleTouchDevice } from '../lib/apple-touch';
import {
  iphonePartialSchedule,
  iphoneStatusTickMs,
  liveIphonePokeSpeed,
} from '../lib/iphone-poke-speed';
import { subscribePokeBookkeeping } from '../lib/poke-fast-path';
import { readDeviceProfile } from '../lib/render-budget';
import {
  CHAT_DOCK_CLEAR_VAR,
  chatDockClearancePx,
  railHitPx,
} from '../lib/chat-rails-geometry';
import { cantHearReply, isCantHearComplaint } from '../lib/cant-hear';
import { isCompanionEcho } from '../lib/companion-echo';
import { assessPartialTranscript, assessTranscript, rememberTranscript, type SttRejectionReason } from '../lib/stt-guard';
import { MIC_MISS_HINT_VISIBLE_MS, micMissHint, nextMicMissAttempt, shouldPaintMicMissHint } from '../lib/mic-miss-hint';
import { productionChat } from '../lib/backend-client';
import { stopThinkingSound } from '../lib/thinking-sound';
import { pickDuet } from '../lib/songs';
import { stopMusic, startPerformanceMusic, endPerformanceMusic, startLibraryPerformance, resolveLibraryPerformance, resolveFreshLibraryPerformance, detectMusicStyle, activeLibraryClipId, isLibraryClipAudible, musicPlaying, snapshotPlayingBed, resumeLibraryBedAt, resolveResumableBed, MUSIC_BED_UNAVAILABLE_EVENT, type MusicBedUnavailableDetail, type BedResumePoint } from '../lib/music';
import {
  answerRemainder,
  clearInterruptedTurn,
  loadInterruptedTurn,
  noteUnrelatedTurn,
  recordInterruptedAnswer,
  recordInterruptedSong,
  resumeContextFragment,
  resumeTargetOf,
  takeInterruptedTurn,
  type InterruptedAnswerTurn,
} from '../lib/interrupted-turn';
import { clipTitle, performanceIntroLine } from '../lib/performance-intro';
import {
  activePerformanceClip,
  beginPerformanceSession,
  clearPerformanceBodyArm,
  endPerformanceSession,
  getPerformanceSession,
  isListenOnlyPerformance,
  performanceClipForPlaying,
  shouldDeferClearOnBedStop,
  syncPerformanceBed,
  takePendingBodyForPlaying,
} from '../lib/performance-session';
import { isMasterMuted } from '../lib/master-mute';
import {
  listMusicPickOptions,
  musicAskCannotPlayLine,
  musicAskListenOnly,
  musicAskShowKind,
  musicAskStyleWithContext,
  musicSelectOfferLine,
  nextMusicAskSeed,
  nextSingDitty,
  nextSongPick,
  randomMusicSeed,
  resolveMusicAsk,
  songRotationExhausted,
  type MusicPickOption,
} from '../lib/music-ask';
import { beginSearch, searchGateConfigured } from '../lib/search-gate';
import {
  IDLE_TALK_POLL_MS,
  createIdleCadence,
  deferIdleLine,
  hasOpenModal,
  idleLineDue,
  idleTalkSuppressed,
  noteIdleInteraction,
  noteIdleSpoken,
  type IdleCadenceState,
} from '../lib/idle-cadence';
import {
  bodyMotionSuppressed,
  createIdleMotionCadence,
  idleMotionDue,
  nextQuietMotionClip,
  noteIdleMotionBeat,
  resetIdleMotion,
  type IdleMotionState,
} from '../lib/idle-motion-cadence';
import { idleClipPinsCanvas } from '../lib/idle-v2-visible';
import { listEnabledIdleClipIds } from '../lib/idle-enabled';
import { PASSIVE_IDLE_LOOP_TEMPLATE, resolvePassiveBodyIdleClip } from '../lib/idle-passive-loop';
import { moodHintsFromText, resolveContentMotion } from '../lib/content-motion';
import { clipLabel, PERFORMANCE_CLIPS, type PerformanceClip } from '../lib/performance-clips';
import { resolvePerfMotion } from '../lib/performance-motion';
import {
  danceIntroLine,
  danceReplyLine,
  isIdleWaitReply,
  musicMotionClipIds,
  musicRailEntries,
  musicRailEntryForId,
  musicRailPlaybackFor,
  musicRailTitleForId,
  type MusicMotion,
  type MusicRailEntry,
} from '../lib/music-rail-catalog';
import { railDanceNote, railFailedNote, railFallbackNote } from '../lib/music-rail-text';
import {
  normalizeMusicPhase,
  planMusicPhase,
  streamQueryFromAsk,
  primaryStreamingTarget,
  type MusicPhase,
  type MusicRequestKind,
} from '../lib/music-phase';
import { loadMusicPhasePref, saveMusicPhasePref } from '../lib/music-phase-prefs';
import {
  railStreamBlockedDanceNote,
  railStreamNote,
  railStreamPopupBlockedNote,
} from '../lib/music-phase-text';
import {
  railFallbackStillPending,
  railNoticeRemainingMs,
  reduceMusicRailNotice,
} from '../lib/music-rail-notice';
import { setKnownTempo } from '../lib/live-beat';
import {
  SHOWCASE_START,
  SHOWCASE_YES_RE,
  nextSkillOffer,
  pickShowcaseOffer,
  type ShowcaseKind,
} from '../lib/showcase';
import { formatTaleForSpeech } from '../lib/classic-fairy-tales';
import { pickClassicFairyTaleForIntent } from '../lib/story-catalog';
import { serveLocalLibraryTurn } from '../lib/companion-reply';
import { adultProfilePrompt, serveAdultProfileTurn } from '../lib/adult-character-profiles';
import { serveBookRecommendationTurn } from '../lib/book-recommendations';
import { fitAssistantReply, isTypedGreeting, keepSelectedCharacterName, typedGreetingReply } from '../lib/spoken-lang';
import { preferSelectedScript } from '../lib/cjk-script';
import {
  resolvedClassicFairyTales,
  warmClassicFairyTaleCache,
} from '../lib/classic-fairy-tales-warm';
import {
  STORY_SPEECH_HINTS,
  STORY_SPEECH_RATE_BIAS,
  wantsStoryTurn,
} from '../lib/story-reply';
import { NEWS_SPEECH_RATE_BIAS } from '../lib/news-speech-pace';
import {
  isTopicalContentTurn,
  shouldSuppressSkillOffer,
  stripOfftopicAbilityTack,
} from '../lib/skill-offer-guard';
import {
  contentStopAck,
  extractContentTopic,
  resolveContentContinuationOnSend,
} from '../lib/content-continuation';
import { resolveChatInterruptOnSend } from '../lib/chat-interrupt';
import { continueLaterLine } from '../lib/barge-continue-later';
import {
  clearContentContinuationSession,
  loadContentContinuationSession,
  saveContentContinuationSession,
} from '../lib/content-continuation-session';
import { recentUserMood } from '../lib/talk-history';
import { detectGame, startGame, playTurn, gameFarewellLine, type GameState } from '../lib/games';
import { actionGameStartLine, detectActionGame, setMiniGameChromeHidden, subscribeMiniGameOpen, type ActionGame } from '../lib/minigames';
import MiniGameOverlay from './MiniGameOverlay';
import ChatHistoryRows from './ChatHistoryRows';
import ChatWaitStatus from './ChatWaitStatus';
import CrisisHelplineDialog from './CrisisHelplineDialog';
import { DUET_TRIGGER, QUIT_RE, MEAL_TOGETHER_TRIGGER, duetInviteLine, duetGoodbyeLine, pickMealToast } from '../lib/activities';
import { detectExercise, startExercise, advanceExercise, exerciseFarewellLine, isExerciseContinueCue, isDuetContinueCue, type ExerciseState } from '../lib/exercises';
import {
  buildDailyGreeting, buildEnterNameGreeting, buildMemoryBlock, ensureUserNameFromProfile, feltMood,
  greetingHints, memorySummaryCount, moodToHints, recordVisit, rememberExchange,
  rememberTurn,
} from '../lib/memory';
import { listenSupported } from '../lib/listen';
import { detectAudioCapability, type AudioCapability } from '../lib/audio-capability';
import {
  audioUnlockState,
  subscribeAudioUnlock,
  type UnlockState,
} from '../lib/audio-unlock';
import {
  type RecorderPhase,
  type RecordingHandle,
} from '../lib/mic-recorder';
import {
  formatMicDetail,
  startMicSession,
  startRecorderTurn,
} from '../lib/mic-engine';
import { MIC_TURN_MS } from '../lib/mic-state';
import { requestAlwaysOnStream, tryBeginCapture, type CaptureLease } from '../lib/voice-session';
import {
  MIC_HIDDEN_GRACE_MS,
  createMicLifecycleWatch,
  type MicLifecycleWatch,
} from '../lib/mic-lifecycle';
import { settleCaptureAfterPlayback } from '../lib/audio-settle';
import { holdCaptureAudioSession, releaseCaptureAudioSession } from '../lib/audio-session';
import { createAlwaysOnCapture, type AlwaysOnCapture } from '../lib/mic-always-on';
import {
  alwaysOnSegmentMayUpload,
  alwaysOnSessionMayClose,
  decideAlwaysOnTap,
} from '../lib/mic-always-on-close';
import { companionOutputActive, createVoiceIoSession } from '../lib/voice-io-session';
import { decideCaptureRecovery } from '../lib/mic-capture-recovery';
import {
  coalesceQueued,
  decideInterruption,
  isNewsReadLine,
  playingClassOf,
  type PendingAnswer,
  type PlayingClass,
} from '../lib/mic-interruption';
import { audioAttentionAllows, audioAttentionOwner, claimAudioAttention, releaseAudioAttention, subscribeAudioAttention } from '../lib/audio-attention';
import { transcribeAudio, type SttResult } from '../lib/speech-to-text';
import {
  createMicTrace,
  createMicTraceHistory,
  publishMicTrace,
  type MicTrace,
} from '../lib/mic-diag';
import {
  createCloseTimeline,
  formatCloseTail,
  markCloseClosed,
  markCloseCut,
  markCloseResolved,
  markCloseSpeech,
  markCloseTap,
  planFinalUpload,
} from '../lib/mic-close';
import { getEntryGateRecord, micPreflightGrantedThisSession } from '../lib/entry-gate';
import { reacquireMicForVoiceMode } from '../lib/mic-preflight';
import { micIssueCopy, micEnvIssue, micIssueFromRecognitionError, type MicIssue } from '../lib/mic-recovery';
import {
  MIC_OFF,
  isMicFailed,
  isMicLive,
  isMicRequesting,
  micFailedIssue,
  micOccupiesAudio,
  transitionMic,
  type MicEvent,
  type MicState,
} from '../lib/mic-machine';
import { micNoticeWanted } from '../lib/mic-notice-policy';
import {
  MIC_OPEN_TIMEOUT_MS,
  MIC_TURN_TIMEOUT_MS,
  micTurnOverrun,
  planMicTap,
  type MicTurnWatchdog,
} from '../lib/mic-tap';
import {
  bindVoiceChatFocusLifecycle,
  duckExternalAudioForCompanion,
  enterVoiceChatAudioSession,
  leaveVoiceChatAudioSession,
} from '../lib/voice-chat-focus';
import { waitForVadRelease } from '../lib/vad';
import { ambientStart, ambientStop } from '../lib/sfx';
import { isBackgroundSoundMuted } from '../lib/background-sound';
import { serveCompanionLocalTurn } from '../lib/companion-local-asks';
import { characterLookPrompt } from '../lib/character-look';
import { preloadWaitingClips } from '../lib/waiting-clips';
import { openChatAudio, silenceAllAudio } from '../lib/audio-silence';
import { t, backgroundById, type Lang, type StrKey } from '../lib/prefs';
import { adaptiveBlock, pickSceneLine } from '../lib/adaptive';
import { claimFactLineOnce, factTurnQuietActive } from '../lib/fact-turn-quiet';
import {
  SPEECH_CAPTION_EVENT,
  appendCaptionSeal,
  captionRepeatsTail,
  clearSpeechCaption,
  commitCaptionLines,
  openingCaptionClause,
  rollingCaptionFromText,
  stepCaptionLadder,
  takeCaptionSeal,
} from '../lib/speech-caption';
import { waitingPhaseLabel } from '../lib/waiting-phase';
import { REPLY_TIMEOUT_MS, replyTimeoutLine } from '../lib/reply-timeout';
import { appendSpokenClause } from '../lib/reply-display';
import {
  scheduleChatScrollToLatest,
  shouldFollowLiveChat,
} from '../lib/chat-scroll-follow';
import { loadProfile, type Gender } from '../lib/profile';
import type { ChatStatus } from '../lib/status';
import EmotionOrb from './EmotionOrb';
import DemoPhaseRail from './DemoPhaseRail';
import ChatMusicRail from './ChatMusicRail';
import ChatMusicPhaseBar from './ChatMusicPhaseBar';
import { ChatSoundOffNoticeSlot } from './RequireChatAudio';
import LiveRevisionBadge from './LiveRevisionBadge';
import { demoPhaseFacetIndex, newDemoPhaseOrderSeed } from '../lib/demo-phase';
import {
  WATCHING_STARS_BED_CLIP_ID,
  WATCHING_STARS_DEMO_ID,
  watchingStarsIntroLine,
} from '../lib/watching-stars';
import { subscribeStarSceneExit } from '../lib/star-scene';

interface Msg extends ChatTurn {
  role: 'user' | 'assistant';
  content: string;
  /** Sealed spoken clauses — prefer over replaying full `content` in the UI. */
  captionLines?: string[];
}

export interface ChatPanelProps {
  characterName?: string;
  /**
   * J-110: the name a speech path says out loud. Japanese uses the exact kana
   * reading, English the romaji; the visible `characterName` stays kanji.
   */
  characterSpeechName?: string;
  characterId?: string;
  lang?: Lang;
  accent?: string;
  persona?: string;
  /** current backdrop id — idle lines + prompt name this scene (r70) */
  backgroundId?: string;
  /** the companion's own gender — drives warm-vs-mate tone (r70) */
  characterGender?: 'female' | 'male';
  /** kid mode keeps every exchange friendship-only (r70) */
  kidMode?: boolean;
  /** increments when the user pokes the character — triggers a poke reply */
  pokeCount?: number;
  /** where the latest poke landed */
  pokeZone?: string;
  /** front | back | left | right — the side the punch came from */
  pokeDirection?: string;
  /** `poke:${tier}:${angle}` — 24-slot voice key from canvas hit test */
  pokeSectionId?: string;
  /** increments when the user holds a hand */
  handHoldCount?: number;
  /** increments when a hand hold becomes a deliberate drag (shy reaction) */
  handDragCount?: number;
  onStatus?: (s: ChatStatus) => void;
  onMemCount?: (n: number) => number | void;
  /** Content-driven idle clip for CompanionCanvas (replaces manual rail pins). */
  onAutoIdle?: (clipId: string | null) => void;
  /** J-209: latest canvas interaction timestamp (ms) — resets the quiet gate. */
  externalActivityAt?: () => number;
  /** Night overlay while the stargazing demo chip is active — cleared on new send. */
  onWatchingStarsActive?: (active: boolean) => void;
  /**
   * True while `components/StarStage.tsx` owns the room. The chat UI is not
   * rendered at all (same rule as an action mini-game) but this component
   * stays mounted so its audio/body teardown effects can run on quit.
   */
  starSceneActive?: boolean;
}

// ── Idle cadence (owner 2026-11-30: fewer, later unprompted lines) ─────────
// Speech intervals live in lib/idle-cadence.ts (floor 3 min / ceiling 5 min,
// full jitter, backoff to a 9 min cap). These two thresholds only decide
// *which kind* of late line she says; both sit above the floor so no stage can
// fire earlier than the floor.
/** user silence beyond this switches idle chatter to a direct re-engagement */
const IDLE_REENGAGE_AFTER_MS = 6 * 60_000;
/** user silence beyond this gets the soft closer — once, then she waits */
const IDLE_CLOSER_AFTER_MS = 12 * 60_000;

export default function ChatPanel({
  characterName = 'Jun',
  characterSpeechName,
  characterId = 'jun',
  lang = 'yue',
  accent = '#f9a8d4',
  persona,
  backgroundId = 'void',
  characterGender = 'female',
  kidMode = false,
  pokeCount = 0,
  pokeZone = '',
  // Kept for canvas wiring / future per-section copy; clip owns voice today.
  pokeDirection: _pokeDirection = 'front',
  pokeSectionId: _pokeSectionId = '',
  handHoldCount = 0,
  handDragCount = 0,
  onStatus,
  onMemCount,
  onAutoIdle,
  externalActivityAt,
  onWatchingStarsActive,
  starSceneActive = false,
}: ChatPanelProps) {
  /** Reshuffle demo-phase chips on each chat-room entry (ChatPanel mount). */
  const demoPhaseOrderSeed = useMemo(() => newDemoPhaseOrderSeed(), []);
  /**
   * THE BOTTOM DOCK'S OWN HEIGHT (owner 2026-12-09, J-082).
   *
   * 「And all the buttons are over lapping each other.」 The panel is rendered
   * in an `absolute inset-x-0 bottom-0` band and is CONTENT-sized: history +
   * music rail + demo chips + mic row, plus (since `.393`, Apple touch only)
   * one trace line and one attention notice. It grows upward with no height
   * budget, so the fixed `bottomClearPx = 136` the side rails kept was false
   * the moment a rail/trigger could share its band — measured at 428×781 the
   * dock's top edge is 552 px at rest and 408 px with the mic notice, against a
   * rail band that ended at 645.
   *
   * So the room measures itself and publishes ONE number, which every rail
   * surface reads (`CHAT_RAIL_BAND_BOTTOM_CSS`). A resize observer (not a
   * one-shot read) keeps it true while banners appear, the address bar
   * collapses or the soft keyboard opens. On a desktop the dock is centred and
   * never reaches a rail column, so the published value is removed and the
   * shipped constant stays in force — PC is untouched.
   */
  const [dockEl, setDockEl] = useState<HTMLDivElement | null>(null);
  const dockRef = useCallback((el: HTMLDivElement | null) => setDockEl(el), []);
  useLayoutEffect(() => {
    if (!dockEl || typeof window === 'undefined') return;
    const root = document.documentElement;
    const publish = () => {
      const rect = dockEl.getBoundingClientRect();
      const out = chatDockClearancePx({
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        dockTopPx: rect.top,
        dockLeftPx: rect.left,
        dockRightPx: rect.right,
        railHitPx: railHitPx(window.innerWidth),
      });
      if (out.overlapsDock) root.style.setProperty(CHAT_DOCK_CLEAR_VAR, `${out.px}px`);
      else root.style.removeProperty(CHAT_DOCK_CLEAR_VAR);
    };
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(publish) : null;
    observer?.observe(dockEl);
    window.addEventListener('resize', publish);
    window.addEventListener('orientationchange', publish);
    publish();
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', publish);
      window.removeEventListener('orientationchange', publish);
      root.style.removeProperty(CHAT_DOCK_CLEAR_VAR);
    };
  }, [dockEl]);
  const [history, setHistory] = useState<Msg[]>([]);
  const historyHydratedRef = useRef(false);
  const historyRef = useRef<Msg[]>([]);
  const lastSpokenRef = useRef('');
  const speechCaptionRef = useRef('');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  /**
   * The microphone lifecycle is ONE state machine (lib/mic-machine.ts):
   * off | requesting | armed | listening | failed(reason).
   *
   * `listening`, `micIssue` and `micDismissed` below are DERIVED from this —
   * they are no longer independent booleans. The orb therefore cannot glow
   * while inert (`listening` is only true for armed/listening), and a failure
   * is a separate branch of the union, so it cannot coexist with a live
   * session. `micStateRef` mirrors the state for the synchronous recognizer /
   * VAD callbacks, where React state would be one tick stale.
   */
  const [micState, setMicState] = useState<MicState>(MIC_OFF);
  const micStateRef = useRef<MicState>(MIC_OFF);
  /**
   * J-102 — EVIDENCE FOR THE MIC NOTICE. A failure is only worth a panel when
   * the owner caused it (`micUserAttemptRef`) or it is an environment fact
   * (`micEnvFactRef`). `micFailStreakRef` counts consecutive failures since the
   * last successful open, so a transient issue can be told apart from a real one.
   */
  const micUserAttemptRef = useRef(false);
  const micEnvFactRef = useRef(false);
  const micFailStreakRef = useRef(0);
  const dispatchMic = useCallback((event: MicEvent) => {
    const prev = micStateRef.current;
    const next = transitionMic(prev, event);
    if (next === prev) return;
    micStateRef.current = next;
    // One attempt, one strike. Reset on ANY non-failed state: a capture that
    // opened (or an explicit off) ends the streak, so the next single blip is
    // not "the second failure".
    if (isMicFailed(next) && !isMicFailed(prev)) micFailStreakRef.current += 1;
    else if (!isMicFailed(next)) micFailStreakRef.current = 0;
    if (isMicLive(next)) micUserAttemptRef.current = false;
    setMicState(next);
  }, []);
  /** A session is genuinely on — the only thing that may light the orb. */
  const listening = isMicLive(micState);
  /**
   * The tap has been accepted and the capture is opening. It must be VISIBLE
   * (ring + spinner + `aria-busy`): a tap that shows nothing for a second is
   * what the owner reported as 「按鈕完全是死」, and it made him press again —
   * the very press that used to wedge the recorder handle for good.
   */
  const micOpening = isMicRequesting(micState);
  /** Why the last attempt failed, or null. Drives the visible recovery notice. */
  const micIssue = micFailedIssue(micState);
  /**
   * The engine's RAW failure detail — `recorder-plain · OverconstrainedError`.
   * PERMANENT instrumentation, not a debug flag: it names the layer that
   * failed so the owner's next report is evidence. Rendered in tiny dim text
   * inside the failure notice, and absent whenever the mic works.
   */
  const [micDetail, setMicDetail] = useState<string | null>(null);
  /**
   * The input route the last turn really recorded from (`iPhone咪高風`,
   * `OHR687 Acer Rose Gold Ear Ring`). The silent-route copy names it, so the
   * owner reads "this phone is listening through …" instead of a generic
   * "mic not working" — the fact that was missing from nine reports.
   */
  const [micRoute, setMicRoute] = useState<string | null>(null);
  /**
   * ALWAYS-ON CAPTURE (owner 2026-12-09: 「the mic can always working whatever
   * the character is talking or not」). Created on the first mic tap — a real
   * gesture, so WebKit's capture grant is legitimate — and then held for the
   * rest of the room's life. Segments are cut locally by `lib/voice-activity.ts`
   * and only speech is uploaded. Null on desktop and whenever the platform
   * cannot hold a session (`alwaysOnSupported()`), which keeps the existing
   * tap-per-turn path exactly as shipped.
   */
  const alwaysOnRef = useRef<AlwaysOnCapture | null>(null);
  /**
   * A start that is still waiting for the model (or for `getUserMedia`) must be
   * cancellable: a second tap means OFF, and the late continuation must not arm
   * a capture the owner just turned off.
   */
  const alwaysOnGenRef = useRef(0);
  /** The one capture lease the held stream owns, so no second capture can open. */
  const alwaysOnLeaseRef = useRef<CaptureLease | null>(null);
  /**
   * J-101: a held stream that ENDED (older iOS ends the track when playback
   * starts) must not be retried forever. Once this is set, taps use the
   * per-turn recorder path instead of a capture that would hear nothing.
   *
   * J-138: this is now the LAST resort, not the first answer. A platform
   * hiccup is restarted without a tap (`decideCaptureRecovery`) up to
   * `MAX_CAPTURE_RESTARTS` times; the latch is only set once that budget is
   * spent, and every tap clears it.
   */
  const alwaysOnBrokenRef = useRef(false);
  /** J-138: restart budget spent since the owner's last real attempt. */
  const alwaysOnLossesRef = useRef(0);
  /**
   * J-174 — one voice I/O session: STT queue, segment gen, barge class snapshots.
   */
  const voiceIoRef = useRef(createVoiceIoSession());
  /** She was cut for a possible backchannel: the hold lets her continue. */
  const speechHoldTokenRef = useRef<number | null>(null);
  /** PC recognizer cut her mid-reply — speak continue-later before his turn (J-175). */
  const conversationBargePendingRef = useRef(false);
  /**
   * The long live-facts read she last spoke. `news` is decided by asking the
   * SPEECH QUEUE whether that line is still being spoken (`speechStillQueued`),
   * not by a wall-clock window: a window can close while she is still reading
   * (his question would cut her) and stay open after she finished (his line
   * would be queued behind nothing).
   */
  const newsReadLineRef = useRef('');
  /** ONE pending answer while a story/news read runs. Latest wins. */
  const pendingAnswerRef = useRef<PendingAnswer | null>(null);
  /**
   * ACCEPTED transcripts, oldest → newest (J-080). Whisper in silence can emit
   * the same invented line every few seconds; a repeat of what was just
   * accepted is a loop, not a new utterance. Only accepted lines are
   * remembered — remembering a ghost would make the next honest line look
   * like its repeat.
   */
  const sttRecentRef = useRef<string[]>([]);
  /**
   * THE PHONE-READABLE ENDING LINE (`lib/mic-diag.ts`). One line, newest turn
   * only: `mic#3 · tap→close 1180ms · rule:lifecycle-hidden · hidden:1240ms`.
   * It exists because nine reports said "it turns off" without saying WHICH
   * rule did it; this is what answers the next one.
   */
  const [micTraceLine, setMicTraceLine] = useState<string | null>(null);
  const micTraceRef = useRef<MicTrace | null>(null);
  const micTraceHistoryRef = useRef(createMicTraceHistory());
  const micTurnSeqRef = useRef(0);
  const micClock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  /** J-225: the one close timeline that accounts for tap→close (lib/mic-close.ts). */
  const closeTimelineRef = useRef(createCloseTimeline());
  const micTrace = (): MicTrace => {
    if (!micTraceRef.current) micTraceRef.current = createMicTrace();
    return micTraceRef.current;
  };
  const markMicTrace = (tag: string, note?: string) => {
    micTraceRef.current?.mark(micClock(), tag, note);
  };
  const startMicTrace = (kind: string, route?: string) => {
    micTurnSeqRef.current += 1;
    const now = micClock();
    micTrace().start(micTurnSeqRef.current, now, route);
    closeTimelineRef.current = createCloseTimeline();
    markCloseTap(closeTimelineRef.current, now);
    // One line = the LAST COMPLETED turn. A new tap retires the old ending so
    // the owner never reads a stale rule over a turn that is still opening.
    setMicTraceLine(null);
    markMicTrace(kind);
  };
  /** Close the open turn with the rule that ended it, and show the line. */
  const recordMicTrace = (rule: string, note?: string) => {
    const trace = micTraceRef.current;
    if (!trace || !trace.isOpen()) return;
    const line = trace.close(micClock(), rule, note);
    if (!line) return;
    const lines = micTraceHistoryRef.current.record(line);
    const snap = trace.snapshot();
    publishMicTrace({ line, lines, events: snap.events, turn: snap.turn });
    setMicTraceLine(line);
  };
  /**
   * A rejected transcript, recorded honestly (J-080): `stt:rejected-hallucination
   * · text:字幕志愿者李宗盛`. The always-on room keeps ONE trace open across
   * many segments, and the first segment's outcome closes it — so a rejection
   * is recorded as its own line rather than being silently lost behind a
   * `close()` that already happened.
   */
  const sttRejectedTrace = (reason: SttRejectionReason, detail: string) => {
    const tag = `stt:rejected-${reason}`;
    markMicTrace(tag, detail);
    if (micTraceRef.current?.isOpen()) {
      recordMicTrace(tag, detail);
      return;
    }
    // The always-on room keeps ONE trace across many segments and the first
    // one closes it, so a later rejection must publish its own line or the
    // phone would show the first segment's outcome and nothing about this one.
    const line = `${tag}${detail ? ` · ${detail}` : ''}`;
    const lines = micTraceHistoryRef.current.record(line);
    const snap = micTraceRef.current?.snapshot();
    publishMicTrace({ line, lines, events: snap?.events ?? [], turn: snap?.turn ?? 0 });
    setMicTraceLine(line);
  };
  /**
   * Does a capture own this instant? The idle-talk gate is the one place this
   * matters, and the answer is NOT "the button is on":
   *
   *   - always-on armed: only while a speech segment is OPEN. The room holds
   *     `play-and-record` for its life, so her voice may coexist with the
   *     stream between his utterances; but she must never begin an unprompted
   *     line over the moment he is actually speaking.
   *   - fallback (per-turn) path: for the whole requesting/recording life,
   *     because that capture is exclusive on iOS.
   */
  const micOwnsSessionNow = (): boolean => {
    const engine = alwaysOnRef.current;
    if (engine?.phase() === 'armed') return engine.inSpeech();
    return micOccupiesAudio(micStateRef.current, Boolean(recorderRef.current));
  };
  /**
   * What THIS browser can really do (lib/audio-capability.ts), read once per
   * mount from live feature detection. `capture` decides which microphone path
   * the hero button is allowed to run: the recogniser on PC Chrome (unchanged),
   * the MediaRecorder → /stt path on iPhone Safari, or none (button says so).
   */
  const [audioCap] = useState<AudioCapability>(() => detectAudioCapability());
  /**
   * The shared ONE audio-problem slot (lib/audio-attention.ts). Reading the
   * owner here is what re-renders the dock when the slot changes hands, so the
   * speaker gate can never sit beside a higher-ranked notice (J-093). Every
   * visible surface below renders through `audioAttentionAllows`; none may
   * bypass this store (M-5).
   */
  const audioAttention = useSyncExternalStore(
    subscribeAudioAttention,
    audioAttentionOwner,
    () => 'none' as const,
  );
  const micPath = audioCap.capture;
  /** The live recording, if any — one at a time. */
  const recorderRef = useRef<RecordingHandle | null>(null);
  const recorderPhaseRef = useRef<RecorderPhase>('idle');
  /**
   * ONE timer bounding the current recorder turn (lib/mic-tap.ts owns the
   * budgets). It exists because a turn that never reports back used to leave
   * `micState` at `requesting` for ever — no glow, no notice, nothing to look
   * at: the owner's 「按鈕完全是死」. Cleared by the turn's own terminal result.
   */
  const turnBoundsRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const turnStartedAtRef = useRef(0);
  /** Voice mode is off (either never opened this mount or turned off). */
  const micDismissed = micState.phase === 'off';
  const [speakingNow, setSpeakingNow] = useState(false);
  /** Clause synced to active TTS (movie subtitle) — front row only. */
  const [speechCaption, setSpeechCaption] = useState('');
  /** Finished captions promoted above the live front row (no overlap). */
  const [captionLadder, setCaptionLadder] = useState<string[]>([]);
  const captionLadderRef = useRef<string[]>([]);
  /**
   * Accumulates sealed clauses across lead→remainder TTS jobs. Each job calls
   * clearSpeechCaption when it settles; sealing into history only on the first
   * clear locked a partial line and hid the rest of the reply (#393 gap).
   */
  const captionSealAccRef = useRef<string[]>([]);
  /**
   * J-111 — the seal is attempted from outside the caption effect too: a
   * streamed first sentence can finish before the reply row exists, so the
   * commit has to retry once that row is on screen. The effect assigns the
   * real closure here (it owns the history/caption refs).
   */
  const flushCaptionSealRef = useRef<() => void>(() => undefined);
  /**
   * Every clause she has actually said in this reply, in order. The display
   * ladder is capped so the phone never shows a paragraph of history, but the
   * SEAL needs the complete list: with only the ladder's last few lines the
   * sealed body could never cover a long news/story reply, and a shorter one
   * used to replace the message with a fragment (owner 2026-12-11: "no chat
   * history showing … after talking").
   */
  const captionHistoryRef = useRef<string[]>([]);
  /**
   * Text the speech queue is currently responsible for. voice.ts paints the
   * opening clause by event, but if a turn queues behind another line (or a
   * tier starts late) the front row would be empty while the history bubble is
   * hidden — so the first clause is also rendered from this source until a
   * real caption arrives.
   */
  const [speechSource, setSpeechSource] = useState('');
  const speechSourceRef = useRef('');
  /** Streamed reply draft — not painted full-width in history while speaking. */
  const [streamDraft, setStreamDraft] = useState('');
  /** J-228: coalesce streamDraft renders (~8/s) — every token used to re-render
   * the whole panel and compete with the 100 ms mic VAD tick on a phone. */
  const streamPaintAtRef = useRef(0);
  /**
   * J-099: the ONE on-screen wait phase line ('' = bar only). Set from the
   * per-turn clock and the same banks the spoken phases use, so the room shows
   * a loading bar first and a single short line only when the wait runs long —
   * never a stream of words that later disappear.
   */
  const [waitPhaseLabel, setWaitPhaseLabel] = useState('');
  /** Clock + bank for the wait phase. Reset on every send. */
  const waitSinceRef = useRef(0);
  const waitActionRef = useRef<'search' | 'think'>('think');
  const waitSeqRef = useRef(0);
  /**
   * J-211 — voice-synced reply display + one stable wait bar.
   *
   * `voicedRowId` names the ONE committed reply row whose speech owns the
   * speaker; only clauses announced for it (`spokenClauses`) paint in that row
   * until speech settles. `waitBarVisible` stays true from the wait start
   * until the first real voiced clause (or the speech settling), so the bar is
   * one persistent element and never flashes off/on between caption gaps.
   */
  const [voicedRowId, setVoicedRowId] = useState<string | null>(null);
  const voicedRowIdRef = useRef<string | null>(null);
  // J-222: a timeout/failure row must be readable the instant it commits, even
  // while TTS is still fetching (or stalled). It keeps voice sync for captions
  // but never withholds its full body behind the spoken-clause ladder.
  const [instantFullRowId, setInstantFullRowId] = useState<string | null>(null);
  const [spokenClauses, setSpokenClauses] = useState<string[]>([]);
  const spokenClausesRef = useRef<string[]>([]);
  const [waitBarVisible, setWaitBarVisible] = useState(false);
  const waitBarVisibleRef = useRef(false);
  const showWaitBar = () => {
    if (waitBarVisibleRef.current) return;
    waitBarVisibleRef.current = true;
    setWaitBarVisible(true);
  };
  const hideWaitBar = () => {
    if (!waitBarVisibleRef.current) return;
    waitBarVisibleRef.current = false;
    setWaitBarVisible(false);
  };
  const beginVoiceSync = (rowId: string, instantFull = false) => {
    voicedRowIdRef.current = rowId;
    setVoicedRowId(rowId);
    setInstantFullRowId(instantFull ? rowId : null);
    spokenClausesRef.current = [];
    setSpokenClauses([]);
  };
  const finishVoiceSync = (rowId?: string) => {
    const current = voicedRowIdRef.current;
    if (!current || (rowId && current !== rowId)) return;
    voicedRowIdRef.current = null;
    setVoicedRowId(null);
    setInstantFullRowId((prev) => (prev === current ? null : prev));
    hideWaitBar();
  };
  const clearVoiceSync = () => {
    voicedRowIdRef.current = null;
    setVoicedRowId(null);
    setInstantFullRowId(null);
    if (spokenClausesRef.current.length) {
      spokenClausesRef.current = [];
      setSpokenClauses([]);
    }
    hideWaitBar();
  };
  const [pinnedBottom, setPinnedBottom] = useState(true);
  // r81 — the half-heard words of the current voice burst, painted live in
  // an italic user bubble; cleared the moment the utterance finalizes and
  // the committed message takes its place in the history
  const [liveText, setLiveText] = useState('');
  /**
   * J-145 — calm inline miss, never a fabricated Whisper line. Shown when
   * `/stt` returns empty / filtered silence boilerplate so he knows the turn
   * was refused, not that the room ignored him. Cleared on the next speech
   * start or a real transcript.
   */
  const [missHint, setMissHint] = useState<string | null>(null);
  /** J-154 — escalation counter for miss hints; resets on a heard turn. */
  const missAttemptRef = useRef(0);
  const paintMissHint = () => {
    const next = nextMicMissAttempt(missAttemptRef.current);
    missAttemptRef.current = next;
    setMissHint(micMissHint(lang, next));
  };
  const clearMissHint = () => {
    missAttemptRef.current = 0;
    setMissHint(null);
  };
  // J-197: a miss hint is for one failed turn only — auto-clear it briefly so a
  // refused transcript (e.g. degenerate-repetition) can never stick under the
  // mic across later turns, character switches, or a fresh tap.
  useEffect(() => {
    if (!missHint) return undefined;
    const timer = setTimeout(() => {
      missAttemptRef.current = 0;
      setMissHint(null);
    }, MIC_MISS_HINT_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [missHint]);
  // r87 — the VAD currently hears YOU talking: the mic orb swells white-hot
  // so the button shows who holds the floor (and barge-in fires earlier)
  const [userSpeaking, setUserSpeaking] = useState(false);
  // r119 — the no-audio watchdog armed a replay: show the tap-to-replay chip
  const [replayHint, setReplayHint] = useState(false);
  // J-114 — the room has exactly ONE audio-off control, the top-right master
  // MuteButton (app/chat/page.tsx). J-103's second bottom-right switch was the
  // same Saved switch as Settings → Voice replies; the owner asked for the
  // top-right one only, and Mute All already silences her voice.
  // premade sing/dance clip currently on stage — the name is the visible pick
  const [nowPlaying, setNowPlaying] = useState<string | null>(null);
  /** Numbered music-rail row currently chosen (owner 2026-12-07). */
  const [activeMusicRailId, setActiveMusicRailId] = useState<string | null>(null);
  /**
   * Why the last rail tap made no sound / played a stand-in. Owner
   * 2026-12-08: a music button that makes no sound and no explanation is the
   * defect — so every silent or substituted tap writes a visible note here.
   *
   * J-227: owner 2026-12-27 — "This pop up won't disappear and continue
   * Blocking the chat box and cannot see the words." The note is now one
   * explicit reducer state with a short lifetime: it auto-dismisses, has a
   * tap-to-dismiss close button, sits in flow below the rail (never over the
   * chat history) and is cleared when a bed starts/stops or a new tap lands.
   */
  const [musicRailNotice, dispatchMusicRailNotice] = useReducer(reduceMusicRailNotice, null);
  /** Wall-clock of the last rail tap — a bed failure only concerns him if he
   *  just asked for that music, not while an unrelated ambient bed retries. */
  const musicRailTapAtRef = useRef(0);
  /**
   * J-022 — owner's phase button: Phase A (`stream`, cross-origin streaming
   * handoff, character stays still) vs Phase B (`cors`, default: existing
   * CORS-clear files + dance / lip-sync / sing). Persisted in Prefs; the ref
   * mirrors the state for handlers that run after a state update.
   */
  const [musicPhase, setMusicPhase] = useState<MusicPhase>(() => loadMusicPhasePref());
  const musicPhaseRef = useRef<MusicPhase>(musicPhase);
  useEffect(() => {
    musicPhaseRef.current = musicPhase;
  }, [musicPhase]);
  /** Search query handed to the Phase A streaming panel (YouTube / Spotify). */
  const [streamQuery, setStreamQuery] = useState('');
  /** J-230: advances the owner-selected dance pick on each music/listen show. */
  const danceMotionTurnRef = useRef(0);
  /** J-227: a failed primary bed whose real stand-in is about to play. The
   *  fallback copy is shown when that bed emits `playing`, never before. */
  const pendingMusicFallbackRef = useRef<{ title: string; at: number } | null>(null);
  /** J-227: one-shot auto-dismiss (cleanup clears the timer on change/unmount). */
  useEffect(() => {
    if (!musicRailNotice) return undefined;
    const timer = setTimeout(() => {
      dispatchMusicRailNotice({ type: 'expire', now: Date.now() });
    }, railNoticeRemainingMs(musicRailNotice, Date.now()) + 25);
    return () => clearTimeout(timer);
  }, [musicRailNotice]);
  useEffect(() => {
    const onBedUnavailable = (event: Event) => {
      const detail = (event as CustomEvent<MusicBedUnavailableDetail>).detail;
      // A dead provider and a fully exhausted ladder both mean "your tap made
      // no sound"; the rail says so rather than leaving a silent button.
      if (!detail) return;
      if (Date.now() - musicRailTapAtRef.current > 20_000) return;
      if (detail.reason === 'src-error' && detail.fallbackTitle) {
        // A real stand-in bed starts next; show the fallback copy once it is
        // actually audible (on `playing` in the library-clip listener).
        pendingMusicFallbackRef.current = { title: detail.fallbackTitle, at: Date.now() };
        return;
      }
      pendingMusicFallbackRef.current = null;
      dispatchMusicRailNotice({ type: 'show', text: railFailedNote(lang), now: Date.now() });
    };
    window.addEventListener(MUSIC_BED_UNAVAILABLE_EVENT, onBedUnavailable);
    return () => window.removeEventListener(MUSIC_BED_UNAVAILABLE_EVENT, onBedUnavailable);
  }, [lang]);
  /** Song/genre chips — only when user explicitly asks to choose. */
  const [musicPicks, setMusicPicks] = useState<MusicPickOption[] | null>(null);
  /** Pending Time ask waiting for the in-app location consent card. */
  const [timeGeoAsk, setTimeGeoAsk] = useState<{ prompt: string; facet: number } | null>(null);
  // the last turn was caught by the crisis guard — show the /rules card
  const [crisisCard, setCrisisCard] = useState(false);
  // warning popup with location-aware 「即刻搵人傾」 numbers (alongside the card)
  const [crisisPopup, setCrisisPopup] = useState<HelplineRegion | null>(null);
  const [actionGame, setActionGame] = useState<ActionGame | null>(null);
  const actionGameRef = useRef(false);
  const [clipState, setClipState] = useState<'starting' | 'playing' | null>(null);
  const trackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const commitPendingPerfDance = useCallback((playingId: string) => {
    const pending = takePendingBodyForPlaying(playingId);
    if (!pending) return;
    const motion = pending.motion;
    // J-230: every new music/listen/dance bed advances the owner-dance
    // rotation (kept for the legacy/no-track path); `mapping` below is keyed
    // by the playing track id + style, which is stable per track and gives
    // distinct songs/music different owner poses (tempo-aware).
    const turn = motion === 'sing' ? 0 : danceMotionTurnRef.current++;
    const motionClip = PERFORMANCE_CLIPS.find((c) => c.id === playingId)
      ?? performanceClipForPlaying(playingId);
    const mapping = musicMotionClipIds(motion, characterId, undefined, turn, {
      trackId: playingId,
      style: motionClip?.style,
    });
    if (motionClip) {
      const profile = resolvePerfMotion(
        {
          id: motionClip.id,
          kind: motionClip.kind,
          style: motionClip.style,
        },
        motion === 'dance' || motion === 'listen'
          ? { ownerDanceClips: mapping.preferred }
          : motion === 'sing'
            ? { ownerSingClips: mapping.preferred }
            : undefined,
      );
      // J-230 (owner 2026-12-29): the motion is chosen by the ACTIVITY, not by
      // the bed's genre. Sing → singing motion (Sing + owner sing picks);
      // listen/dance → his owner-selected dances. Within the tempo bucket the
      // track id picks a stable, distinct clip, and slow tracks run slower
      // (timeScale <= 0.90) than fast tracks (>= 1.05).
      setPerfMotionProfile({
        ...profile,
        preferredClipIds: mapping.preferred,
        fallbackClipIds: [
          ...mapping.fallback,
          ...profile.fallbackClipIds.filter((id) => !mapping.fallback.includes(id)),
        ],
        bpm: mapping.bpm,
        bpmMeasured: mapping.bpmMeasured,
        preferredClipBpm: mapping.preferredClipBpm,
        timeScale: mapping.timeScale,
      });
      // Known/measured tempo is the floor. A same-origin bed's analyser
      // replaces it once it locks; CORS-blocked streams keep this clock (a
      // tempo match without onset phase lock, stated honestly in the report).
      setKnownTempo(mapping.bpm, performance.now());
    }
    // `listen` has no MoveKind of its own; the dance carrier runs the loop and
    // the profile above supplies his owner-selected dance clips. Anything else
    // plays its own motion.
    triggerMove(motion === 'listen' ? 'dance' : motion);
    holdMove(pending.holdMs);
  }, [characterId]);

  /** J-230: live sung ditty (no library bed) — hold the Sing motion for the song. */
  const startLiveSingShow = useCallback((ms = 24_000) => {
    const mapping = musicMotionClipIds('sing', characterId);
    const base = resolvePerfMotion(
      { id: 'live-sing', kind: 'song', style: 'soft ballad' },
      { ownerSingClips: mapping.preferred },
    );
    setPerfMotionProfile({
      ...base,
      preferredClipIds: mapping.preferred,
      fallbackClipIds: [
        ...mapping.fallback,
        ...base.fallbackClipIds.filter((id) => !mapping.fallback.includes(id)),
      ],
    });
    setKnownTempo(base.bpm, performance.now());
    triggerMove('sing');
    holdMove(ms);
  }, [characterId]);
  useEffect(() => {
    const onClip = (e: Event) => {
      const detail = (e as CustomEvent<{ state?: string; id?: string }>).detail;
      if (detail?.state === 'playing' && detail.id) {
        const pendingFallback = pendingMusicFallbackRef.current;
        pendingMusicFallbackRef.current = null;
        if (pendingFallback && railFallbackStillPending(pendingFallback.at, Date.now())) {
          // J-227: the requested bed failed and its stand-in is now audible —
          // say which bed took over, briefly, instead of leaving a permanent popup.
          dispatchMusicRailNotice({
            type: 'show',
            text: railFallbackNote(lang, pendingFallback.title),
            now: Date.now(),
          });
        } else {
          // A real bed is audible: retire any stale failure/dance note.
          dispatchMusicRailNotice({ type: 'clear' });
        }
        const clip = PERFORMANCE_CLIPS.find((c) => c.id === detail.id)
          ?? (activePerformanceClip()?.id === detail.id ? activePerformanceClip() : null);
        if (clip) setNowPlaying(clipLabel(clip, lang));
        setClipState('playing');
        // Start dance/sing only when the bed is actually audible.
        commitPendingPerfDance(detail.id);
      } else if (detail?.state === 'stopped') {
        pendingMusicFallbackRef.current = null;
        dispatchMusicRailNotice({ type: 'clear' });
        setClipState(null);
        setNowPlaying(null);
        // Swapping library beds calls haltClip before the next `playing`. Keep an
        // armed beginShow alive so we do not clearMove between end and re-start.
        if (!shouldDeferClearOnBedStop()) {
          endPerformanceSession();
          clearMove();
          clearPerfMotionProfile();
          // r334: the watch-the-stars bed is the stargazing moment. When that
          // one bed ends, the moment ends — otherwise the close-up camera and
          // the sky would stay on forever after the 90s timer. Only this clip
          // id ends it; a song or a dance stopping must not touch the state.
          if (detail.id === WATCHING_STARS_BED_CLIP_ID) onWatchingStarsActive?.(false);
        }
      }
    };
    window.addEventListener('amoji:library-clip', onClip);
    return () => window.removeEventListener('amoji:library-clip', onClip);
  }, [commitPendingPerfDance, lang, onWatchingStarsActive]);
  useEffect(() => {
    const onHint = (e: Event) => setReplayHint(!!((e as CustomEvent<{ armed?: boolean }>).detail?.armed));
    window.addEventListener('amoji:voice-replay-hint', onHint);
    return () => window.removeEventListener('amoji:voice-replay-hint', onHint);
  }, []);
  useEffect(() => {
    /**
     * J-111 — attach the spoken clause lines to the reply they belong to.
     *
     * The original one-reply seal assumed the clause list was complete, then
     * emptied the accumulator on every clear. That is false for the normal
     * streamed turn: the first sentence is spoken (and sealed) while the
     * history row is still the `…` placeholder, so its lines were discarded;
     * the remainder could not cover the committed reply on its own, no seal
     * was attached, and the finished bubble fell back to the whole body as one
     * paragraph (the owner's "combine into a huge paragraph").
     *
     * Now the accumulator survives until a committed reply exists AND the
     * accumulated clauses cover it — the SAME exact-cover rule as before, so a
     * read cut short by a mic turn still keeps its full text.
     */
    const flushCaptionSeal = () => {
      const at = historyRef.current.length - 1;
      const tail = historyRef.current[at];
      const content = tail?.role === 'assistant' && tail.content.trim() && tail.content.trim() !== '…'
        ? tail.content
        : null;
      const { lines } = takeCaptionSeal(captionSealAccRef.current, content);
      if (!lines || !tail) return; // not ready — keep accumulating
      // Only consume the clauses once the row they belong to is really there.
      if (historyRef.current[at]?.content !== tail.content) return;
      captionSealAccRef.current = [];
      setHistory((h) => {
        const row = h[at];
        if (!row || row.role !== 'assistant' || row.content !== tail.content) return h;
        // Never drop an earlier partial seal: this replaces it with the full
        // clause list now that the whole reply has been spoken.
        const next = h.slice();
        next[at] = { ...row, captionLines: lines };
        return next;
      });
    };
    flushCaptionSealRef.current = flushCaptionSeal;
    const onCap = (e: Event) => {
      const line = (e as CustomEvent<{ line?: string }>).detail?.line ?? '';
      // J-182: wait / continue-later fillers may be spoken after 2 s; they
      // must never paint in the chat box (owner: loading words appear then vanish).
      if (line.trim() && isLoadingCaptionLine(line)) return;
      // J-211: a real voiced clause arrived — retire the wait bar here (one
      // transition, no unmount/remount) and add the clause to the progressive
      // row that owns this voice. Caption gaps (clear events) do NOT hide the
      // row's full body again: `voicedRowId` keeps it withheld until settled.
      if (line.trim()) {
        hideWaitBar();
        if (voicedRowIdRef.current) {
          const nextLines = appendSpokenClause(spokenClausesRef.current, line) as string[];
          if (nextLines !== spokenClausesRef.current) {
            spokenClausesRef.current = nextLines;
            setSpokenClauses(nextLines);
          }
        }
      }
      setSpeechCaption((prev) => {
        // Live caption cleared — fold clauses into the accumulator. Flush into
        // history only when the speech queue is idle so lead+remainder become
        // one sealed body (no partial lock / duplicate full-phase replay).
        if (!line.trim()) {
          const sealed = commitCaptionLines(captionHistoryRef.current, prev);
          captionHistoryRef.current = [];
          captionLadderRef.current = [];
          setCaptionLadder([]);
          // The line is over: no fallback text may repaint it.
          speechSourceRef.current = '';
          setSpeechSource('');
          if (sealed.length) {
            captionSealAccRef.current = appendCaptionSeal(captionSealAccRef.current, sealed);
          }
          if (captionSealAccRef.current.length) {
            if (speechPending()) {
              whenSpeechIdle(flushCaptionSeal);
            } else {
              flushCaptionSeal();
            }
          }
          return '';
        }
        const stepped = stepCaptionLadder(captionLadderRef.current, prev, line);
        captionLadderRef.current = stepped.ladder;
        setCaptionLadder(stepped.ladder);
        // Keep the FULL clause list for the seal; the display ladder drops the
        // oldest lines so the phone never paints a paragraph of history.
        if (stepped.current.trim() && !captionRepeatsTail(captionHistoryRef.current, stepped.current)) {
          captionHistoryRef.current = [...captionHistoryRef.current, stepped.current];
        }
        return stepped.current;
      });
    };
    window.addEventListener(SPEECH_CAPTION_EVENT, onCap);
    /**
     * Safety net: a caption must never outlive its voice. When nothing is
     * queued and no tier is audible, any clause still on screen is sealed into
     * history (an interrupted job's settle may never fire, and a caption that
     * hangs there forever reads as "the history is wrong").
     */
    const idleSeal = setInterval(() => {
      if (!speechCaptionRef.current.trim()) return;
      if (isSpeaking() || speechPending()) return;
      clearSpeechCaption();
    }, 600);
    return () => {
      clearInterval(idleSeal);
      window.removeEventListener(SPEECH_CAPTION_EVENT, onCap);
    };
  }, []);
  // r126 — warm the free lane while she's still saying hello: DNS+TLS and a
  // live connection are ready before the first real message is typed/spoken.
  // J-103 — and warm the TTS host, so her first clause does not pay the
  // handshake while the subtitle is already on screen.
  useEffect(() => { warmLane(); prepareTtsOrigin(); }, []);
  useEffect(() => bindVoiceChatFocusLifecycle(), []);
  const scrollRef = useRef<HTMLDivElement>(null);
  const nearBottomRef = useRef(true);
  const busyRef = useRef(false);
  /** Voice finals while she is still generating — flush into send(), not the composer. */
  const voiceTurnQueueRef = useRef<string[]>([]);
  const lastActivityRef = useRef(Date.now());
  const lastUserRef = useRef(Date.now());
  /** Unprompted idle-talk clock (hydrated on first poll — see idle effect). */
  const idleCadenceRef = useRef<IdleCadenceState | null>(null);
  /** Quiet-period body-motion clock — independent of the speech cadence. */
  const quietMotionRef = useRef<IdleMotionState | null>(null);
  /** Clip currently on stage for the quiet motion rotation (null = canvas default). */
  const quietMotionClipRef = useRef<string | null>(null);
  const quietMotionStepRef = useRef(0);
  const chatterCountRef = useRef(0);
  const reengageStageRef = useRef(0);
  const greetedRef = useRef(false);
  /** Phase 2: user has sent a real chat turn this open stretch. */
  const userHasSpokenRef = useRef(false);
  /** Open-phase auto weather/news already fired this mount. */
  const openIdleBriefDoneRef = useRef(false);
  /** After Phase 2, one idle auto weather/news per quiet stretch. */
  const idleAutoAfterUserRef = useRef(false);
  /** Last topical/demo content turn — mutes offtopic dance/sing/music offers. */
  const lastTopicalContentAtRef = useRef(0);
  // The mic's on/off state lives ONLY in `micState`/`micStateRef` above; read it
  // through `isMicLive(...)` so no second boolean can drift out of sync.
  /** Bumps on each begin/end so a stale recognizer callback cannot dismiss a newer session. */
  const micSessionGenRef = useRef(0);
  const sendGenRef = useRef(0);
  // J-222 — hard 12 s reply ceiling: the watchdog timer + the AbortController
  // that cancels this turn's in-flight lane/server requests.
  const replyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const turnAbortRef = useRef<AbortController | null>(null);
  // J-235 — cancels the in-flight three-role pipeline on barge-in/interruption.
  const cancelRoleTurnRef = useRef<(() => void) | null>(null);
  const micStopRef = useRef<{ stop(): void; flush(): void } | null>(null);
  const micAutoArmedRef = useRef(false);
  /** Lang/character key for the last auto-arm — re-open mic when either changes while off. */
  const micAutoScopeRef = useRef('');
  /** True once auto-open (or user) successfully entered voice mode this mount. */
  const micOpenedThisMountRef = useRef(false);
  const laughCountRef = useRef(0);
  // r.47 — the last assistant bubble is a TRANSIENT placeholder while she
  // waits for her brain: warm-up lines and stream tokens paint it, and the
  // final reply commits in its place (never appended on top of it)
  const transientRef = useRef(false);
  // r.42 — together-mode state: a running mini-game, or a running duet
  const gameRef = useRef<GameState | null>(null);
  const duetRef = useRef<{ lines: string[]; idx: number } | null>(null);
  // r.45 — a running trainer lesson (yoga / tai chi / kung fu / warm-up);
  // every user message advances one step cue until the routine closes
  const exerciseRef = useRef<ExerciseState | null>(null);
  /** Abort the in-flight iPhone `/stt` partial when the segment closes. */
  const partialSttAbortRef = useRef<AbortController | null>(null);
  /**
   * J-210: newest provisional cut painted for the open segment. Rolling
   * partials arrive one at a time through the STT queue; this is the last
   * line of defence that a late lower-seq response can never overwrite newer
   * words (the generation guard still handles a stale segment).
   */
  const partialPaintedRef = useRef<{ gen: number; seq: number }>({ gen: -1, seq: 0 });
  /**
   * J-198 — the speculative FINAL `/stt` cut started at the settle tail. When
   * the segment commits with no speech resumed, its promise IS the final
   * upload (no second request, no second wait). Cleared/aborted on resume.
   */
  const settleSttRef = useRef<{
    key: string;
    gen: number;
    abort: AbortController | null;
    promise: Promise<SttResult>;
    painted: boolean;
  } | null>(null);
  // r.48 — performance theatre: she offers private shows unprompted and
  // remembers the offer until you answer; a counter spaces the theatre out
  const pendingOfferRef = useRef<ShowcaseKind | null>(null);
  /** Demo-phase chip id for the next send — seeds reply-mode length/emotion. */
  const pendingDemoPhaseRef = useRef<string | null>(null);
  const lastOfferKindRef = useRef<ShowcaseKind | null>(null);
  const lastOfferAtRef = useRef(0);
  const perfCountRef = useRef(0);
  /**
   * The song clip the player started last. A repeated song ask must not replay
   * it (owner 2026-12-13, J-133: 「唱第二首歌」 = the SECOND song).
   */
  const lastSongClipIdRef = useRef<string | null>(null);
  // J-223: clips already played this session, so song chips exhaust the voice's
  // recording pool and move on to fresh live ditties (never two-clip ping-pong).
  const playedSongClipIdsRef = useRef<Set<string>>(new Set());
  /**
   * J-221: the last auto-picked music/dance bed. Consecutive song/music button
   * taps must rotate to a different track, never replay the same bed.
   */
  const lastAutoMusicClipIdRef = useRef<string | null>(null);
  // J-223: music/dance beds heard this cycle, so phase-chip taps keep rotating
  // through distinct tracks before wrapping around.
  const playedMusicClipIdsRef = useRef<Set<string>>(new Set());
  /** Rotates classic fairy-tale length tiers on demo / showcase Story taps. */
  const storyTellCountRef = useRef(0);
  /** Rotates local joke / tip / fact libraries on repeat chip taps. */
  const libraryTellCountRef = useRef(0);
  const lastFeltRef = useRef<string | undefined>(undefined);
  const onStatusRef = useRef(onStatus);
  onStatusRef.current = onStatus;
  const onMemCountRef = useRef(onMemCount);
  onMemCountRef.current = onMemCount;
  const onAutoIdleRef = useRef(onAutoIdle);
  onAutoIdleRef.current = onAutoIdle;
  const externalActivityAtRef = useRef(externalActivityAt);
  externalActivityAtRef.current = externalActivityAt;
  const lastExternalActivityRef = useRef(0);
  /**
   * Body + idle from chat TEXT only (keyword / lexicon) — never LLM emotion tags.
   * `_ignoredHints` kept so call sites stay stable; content-motion recomputes mood.
   */
  const pushAutoIdle = (
    assistantText: string,
    _ignoredHints?: Record<string, number>,
    thinking?: boolean,
    optsOrUserText?: string | { openGreet?: boolean; sessionFarewell?: boolean; userText?: string },
  ) => {
    const opts =
      typeof optsOrUserText === 'string'
        ? { userText: optsOrUserText }
        : optsOrUserText ?? {};
    const plan = resolveContentMotion({
      assistantText,
      userText: opts.userText,
      thinking,
      openGreet: opts.openGreet,
      sessionFarewell: opts.sessionFarewell,
      characterId,
    });
    if (plan.moodHints) applyContentMood(plan.moodHints);
    const pinClip = idleClipPinsCanvas(plan.idleClip, plan.passive) ? plan.idleClip : null;
    onAutoIdleRef.current?.(pinClip);
  };

  // r70 — the user's own gender (Settings → "You are"; never-set = undefined,
  // which the adaptive block treats as 'secret': no warmth guidance at all,
  // so users who never pick keep exactly the behaviour they had before).
  const [userGender, setUserGender] = useState<Gender | undefined>(() => loadProfile().gender);
  useEffect(() => {
    const sync = () => setUserGender(loadProfile().gender);
    window.addEventListener('amoji:profile', sync);
    return () => window.removeEventListener('amoji:profile', sync);
  }, []);

  // r82 — the backdrop now has a VOICE: rain patter + distant thunder on the
  // rainy-night scene, campfire crackle at the ember camp, wind and birdsong
  // over the meadow, a warm air bed under the stars.
  //
  // Owner 2026-12-21: background sound is OFF by default (Settings → Background
  // sound is the opt-in). While disabled do NOT even ask the ambient engine to
  // start — zero background audio work on load, chat, loading or character
  // select. Waiting MP3 preload stays untouched.
  useEffect(() => {
    if (!isBackgroundSoundMuted()) ambientStart(backgroundId);
    preloadWaitingClips(lang, characterId);
    return () => ambientStop();
  }, [backgroundId, lang, characterId]);

  useEffect(() => {
    // J-185: same character keeps the history box; a different character
    // starts fresh. Replaces J-175's wipe on every room enter.
    const restored = restoreHistoryForCharacter(characterId).map((m) => ({
      ...m,
      id: newMessageId(m.role),
    }));
    captionSealAccRef.current = [];
    setHistory(restored);
    historyHydratedRef.current = true;
    // J-197: a stale miss hint from the previous character must not follow.
    missAttemptRef.current = 0;
    setMissHint(null);
  }, [characterId]);
  // settings sheet can wipe the conversation from one central place
  useEffect(() => {
    const clear = () => {
      captionSealAccRef.current = [];
      setHistory([]);
      missAttemptRef.current = 0;
      setMissHint(null);
    };
    window.addEventListener('amoji:clear-history', clear);
    return () => window.removeEventListener('amoji:clear-history', clear);
  }, []);
  // r.27 — when her LLM brain is parked for running out of credit, client-chat
  // fires this once; add the explanation line to the history (text-only)
  useEffect(() => {
    const note = (e: Event) => {
      const text = (e as CustomEvent<string>).detail;
      if (typeof text !== 'string' || !text) return;
      setHistory((h) => [...h, { role: 'assistant', content: text }]);
    };
    window.addEventListener('amoji:brain-degraded', note);
    return () => window.removeEventListener('amoji:brain-degraded', note);
  }, []);
  // never leave the mic (or the VAD) running if the panel unmounts
  useEffect(() => {
    // Entering the room re-opens the chat speech gate that the previous panel
    // closed on unmount (lib/audio-silence.ts). Without this, a chat → select →
    // chat trip would leave every line silently dropped.
    openChatAudio();
    return () => {
      micStopRef.current?.stop();
      micStateRef.current = MIC_OFF;
      leaveVoiceChatAudioSession();
      // Leaving the room is COMPLETE SILENCE (owner 2026-12-01: "the character
      // keep talking when I enter the character selection page"). The old
      // cleanup stopped the mic and the ambient bed only, so the active TTS
      // line (a module-scoped <audio> in lib/gtts.ts), every queued line, the
      // performance bed and reaction clips all outlived the panel. This also
      // CLOSES the speech gate, so a reply that resolves after unmount cannot
      // start talking on /select.
      silenceAllAudio('left-chat');
    };
  }, []);
  const followLiveChatScroll = useCallback(() => {
    if (!shouldFollowLiveChat(!nearBottomRef.current)) return;
    nearBottomRef.current = true;
    setPinnedBottom(true);
    scheduleChatScrollToLatest(scrollRef.current);
  }, []);

  useLayoutEffect(() => {
    followLiveChatScroll();
  }, [history, speechCaption, captionLadder, streamDraft, speakingNow, busy, followLiveChatScroll]);

  useEffect(() => {
    historyRef.current = history;
    if (!historyHydratedRef.current) return;
    saveHistory(history, characterId);
  }, [history, characterId]);

  useEffect(() => {
    speechCaptionRef.current = speechCaption;
  }, [speechCaption]);

  /**
   * J-099: one ticker for the wait phase line. Below 2 s nothing but the bar;
   * at 2 s one short line; at 8 s it is replaced (never appended). The text is
   * the SAME line the waiting phase speaks, so screen and voice agree, and it
   * is cleared the moment the answer lands (`busy` false) so no words linger.
   */
  useEffect(() => {
    if (!busy) {
      setWaitPhaseLabel('');
      return;
    }
    let last = '';
    const tick = () => {
      const since = waitSinceRef.current;
      if (!since) return;
      const next = waitingPhaseLabel(
        lang,
        Date.now() - since,
        waitSeqRef.current,
        waitActionRef.current,
      );
      if (next !== last) {
        last = next;
        setWaitPhaseLabel(next);
      }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [busy, lang]);

  // live status for the top-left plate + speaking flag for the mic orb
  useEffect(() => {
    const id = setInterval(() => {
      const speaking = isSpeaking();
      setSpeakingNow(speaking);
      onStatusRef.current?.(
        isMicLive(micStateRef.current) ? 'listening' : busyRef.current ? 'thinking' : speaking ? 'speaking' : 'idle',
      );
    }, iphoneStatusTickMs(readDeviceProfile(), { appleTouch: isAppleTouchDevice() }));
    return () => clearInterval(id);
  }, []);

  /**
   * J-211 safety net: if a voiced reply row's queue emptied without the
   * idle-edge callback firing (failed TTS, mic cut, silent watchdog), settle
   * the row to its final display so the loading bar cannot linger and the row
   * never stays hidden with nobody speaking. 150 ms is only a cleanup tick — it
   * never paints words.
   */
  useEffect(() => {
    if (!voicedRowId) return undefined;
    const id = setInterval(() => {
      if (!speechPending() && !isSpeaking()) finishVoiceSync(voicedRowId);
    }, 150);
    return () => clearInterval(id);
  }, [voicedRowId]);

  // r70 — the full persona her brain receives: her character persona plus the
  // adaptive block (scene name + warmth calibration). Both lanes below pass
  // this opaque string straight into the system prompt.
  const fullPersona = (): string => {
    const sceneName = t(lang, backgroundById(backgroundId).nameKey as StrKey);
    return `${persona ?? ''}\n${personalityPrompt(characterId, characterGender)}\n${adultProfilePrompt(characterId, lang)}${characterLookPrompt(characterId, lang)}${adaptiveBlock({ sceneId: backgroundId, sceneName, characterGender, userGender, kidMode })}`;
  };

  const LIVE_FACTS_LINE =
    /^(?:最近有條新聞|最近有?新?|From the news|附近有條|附近有?|今日.*天氣|今天.*天气|而家大約|Around here|Around \w)/;

  const sayLocal = (
    text: string,
    hints?: Record<string, number>,
    lead?: { text: string; pitch: number; rate: number },
    opts?: { idle?: boolean; n?: number; rateBias?: number; history?: boolean },
  ) => {
    // Owner 2026-11-25: after a live news read a poetic idle motif line
    // ("我差?收埋一朵新鮮?花…") was bolted onto the story. Any idle chatter —
    // mood bank, scene ambient, companion motif or skill offer — stays silent
    // for a short window after a fact tell.
    if (opts?.idle && factTurnQuietActive()) return;
    // A LIVE CAPTURE OWNS THE AUDIO SESSION (owner 2026-12-09). The poll's gate
    // is the primary defence; this is the synchronous belt so a line that was
    // already picked cannot steal the exclusive iOS session mid-recording.
    // Idle lines only — a reply is never blocked, because a reply only runs
    // after the turn has been handed over. Under always-on this is narrowed to
    // "while he is actually speaking"; the room holds the session itself.
    if (opts?.idle && micOwnsSessionNow()) return;
    // Durable spoken-line gate: reject unfinished templates / fragments /
    // banned idle interrogations / topic-menu interviews / history-resume
    // asks before TTS + history. Live weather/news lines skip nonsense scrub.
    const liveFacts = LIVE_FACTS_LINE.test(text.trim());
    const scrubbed = liveFacts ? scrubLiveFactsSpoken(text) : scrubCompanionSpoken(text);
    let gated = gateSpokenLine(scrubbed, {
      mode: opts?.idle ? 'idle' : 'local',
      lang,
      n: opts?.n ?? chatterCountRef.current,
      fallback: opts?.idle ? safeIdleFallback(lang, opts?.n ?? chatterCountRef.current) : undefined,
    });
    if (!gated && liveFacts && isSpeakableText(scrubbed)) gated = scrubbed;
    if (!gated) return;
    // J-198 / Rule 49: no local/template line may ever promise a commercial song.
    gated = guardCommercialSongReply(fitAssistantReply(gated, lang), { lang, characterId });
    gated = keepSelectedCharacterName(gated, characterSpeechName ?? characterName);
    feedUtterance(gated);
    notifySpeaking(lead ? `${lead.text} ${gated}` : gated);
    const remembered = recentUserMood();
    const voiced = remembered
      ? { ...(hints ?? {}), [remembered]: Math.max(hints?.[remembered] ?? 0, 0.45) }
      : hints;
    lastSpokenRef.current = gated;
    // A long live-tell read is NEWS for the interruption policy: he can talk
    // under it, and his line is answered after the read finishes. The line — not
    // a timer — is remembered; `playingClassNow` asks the live speech queue
    // whether it is still being spoken.
    newsReadLineRef.current = isNewsReadLine(gated, liveFacts) ? gated : '';
    // News reads: slightly slower + paragraph breathGaps from the spoken text.
    const newsRate = newsReadLineRef.current ? NEWS_SPEECH_RATE_BIAS : 0;
    speak(gated, characterId, lang, voiced, lead, 1, opts?.rateBias ?? newsRate, {
      emotionExpress: !opts?.idle && opts?.history !== false,
    });
    // Subtitles: if her first clause has not been dispatched yet (the line is
    // queued behind another, or a tier is slow to start) the room paints this
    // text instead of an empty history.
    speechSourceRef.current = gated;
    setSpeechSource(gated);
    // Her own voice restarts the unprompted-talk clock. An idle line also
    // widens the next gap (backoff); a reply to the user never does.
    idleCadenceRef.current = noteIdleSpoken(
      idleCadenceRef.current ?? createIdleCadence(Date.now()),
      Date.now(),
      { idle: !!opts?.idle },
    );
    if (voiced) applyContentMood(voiced);
    // Never stack the same assistant line twice (callers sometimes also
    // setHistory — that painted "same line twice" in chat history).
    // J-181: wait / continue-later may be spoken; they are not history.
    if (opts?.history !== false) {
      const tailNow = historyRef.current[historyRef.current.length - 1];
      const duplicateTail = tailNow?.role === 'assistant' && tailNow.content.trim() === gated.trim();
      if (!duplicateTail) {
        const rowId = newMessageId('assistant');
        // J-211: this local line is voiced into a new row — show only its
        // announced clauses until speech settles (stable, no full-text flash).
        voicedRowIdRef.current = rowId;
        setVoicedRowId(rowId);
        spokenClausesRef.current = [];
        setSpokenClauses([]);
        setHistory((h) => {
          const tail = h[h.length - 1];
          if (tail?.role === 'assistant' && tail.content.trim() === gated.trim()) return h;
          return [...h, { id: rowId, role: 'assistant', content: gated }];
        });
        whenSpeechIdle(() => finishVoiceSync(rowId));
      }
    }
  };

  /**
   * Any real user action (send, microphone, poke, hand drag, demo chip) resets
   * the unprompted-talk clock and clears the ignore backoff — she must not
   * chatter shortly after the user did something.
   */
  const touchIdle = () => {
    const now = Date.now();
    lastUserRef.current = now;
    idleCadenceRef.current = noteIdleInteraction(
      idleCadenceRef.current ?? createIdleCadence(now),
      now,
    );
    quietMotionRef.current = resetIdleMotion(now);
  };

  /**
   * Time chip answer: local clock only (owner 2026-11-26). The location
   * consent card is decided before this runs; whether the browser fix was
   * granted, denied or timed out, the spoken time comes from the device zone.
   */
  const noteTurn = (userText: string, reply: string, moodHints?: Record<string, number>) => {
    rememberTurn(userText, reply);
    saveSessionAnchor(characterId, userText);
    // J-169 still records diary offline for Settings/Reset — but J-175 hides it
    // from the chat history box (ChatGPT/Grok: conversation turns only).
    if (!liveIphonePokeSpeed().pauseDiaryWrite) {
      noteCompanionDiaryTurn({
        characterId,
        lang,
        preview: userText || reply,
        moodHints,
      });
    }
  };

  const answerTimeAsk = (ask: { prompt: string; facet: number }) => {
    const { prompt, facet } = ask;
    const spoken = spokenWorldClock(lang, facet);
    noteTurn(prompt, spoken);
    onMemCountRef.current?.(memorySummaryCount());
    sayLocal(spoken);
  };

  // speak a just-arrived reply; if the exchange was funny, giggle first and
  // let the 3D body laugh along (squash-bounce overlay in CompanionCanvas).
  // r.25: the laugh itself wears the felt mood — a tired/sad user gets a
  // soft, slow, sympathetic chuckle and a gentler joy lift; an angry one a
  // wry defusing chuckle; neutral keeps the full personality burst.
  // r.39: activity dialogue also sets her body off — singing, jumping, kung
  // fu, tai chi, piano, jogging each trigger a choreographed performance
  // (movement library) while the reply plays, from YOUR words or her own.
  // r.40: a sing trigger goes further — she delivers the line AS A SONG on
  // the melodic contour (lyric-like replies ride as-is; longer ones become
  // a ditty from the song bank) and the history shows exactly what she sang.
  // r.42: a shared meal gets a toast — "eat with me" raises a little cheer
  // as the vocal lead of her reply (乾杯！/ Cheers!), like a dinner date.
  // r86: a sing trigger starts her backing track on the PERFORMANCE layer —
  // it now survives the commitReply/finally stopMusic() cleanup and plays
  // for the whole 9s show; a piano trigger starts the Karplus-Strong piano
  // arrangement for the 6s keys performance, hands at the keys.
  // r100: `alreadySpoken` carries the streamed first sentence PLUS the stamp
  // from the moment we tried to speak it — the re-speak skip only applies
  // when that attempt's audio provably STARTED (voiceStartedSince), never
  // merely because we tried.
  const showTrack = (clip: PerformanceClip | null, ms = 0) => {
    if (trackTimerRef.current) clearTimeout(trackTimerRef.current);
    trackTimerRef.current = null;
    if (!clip) {
      setNowPlaying(null);
      setClipState(null);
      return;
    }
    const name = clipLabel(clip, lang);
    // Streamed provider beds name the artist on the chip too (CC attribution).
    setNowPlaying(clip.artist ? `${name} · ${clip.artist}` : name);
    setClipState((s) => (s === 'playing' ? 'playing' : 'starting'));
    trackTimerRef.current = setTimeout(() => setNowPlaying(null), ms + 400);
  };

  /**
   * J-022 — flip Phase A (streaming handoff) ↔ Phase B (CORS files) and
   * persist the choice. Entering Phase A immediately stops any local CORS bed
   * and body motion, because cross-origin streaming audio cannot be analysed
   * and the room must honestly show the character still.
   */
  const toggleMusicPhase = () => {
    const next = normalizeMusicPhase(musicPhaseRef.current) === 'cors' ? 'stream' : 'cors';
    musicPhaseRef.current = next;
    setMusicPhase(next);
    saveMusicPhasePref(next);
    dispatchMusicRailNotice({ type: 'clear' });
    if (next === 'stream') {
      endPerformanceMusic();
      clearMove();
      clearPerfMotionProfile();
      showTrack(null);
      setActiveMusicRailId(null);
      setMusicPicks(null);
    }
  };

  /**
   * J-022 Phase A — the honest streaming route. Searches/open streaming
   * platforms (YouTube / YouTube Music / Spotify) in a new tab; never taps
   * cross-origin audio through the analyser, never starts a local CORS bed,
   * and never arms dance / lip-sync / sing. `openTab` is tried synchronously
   * inside a tap; if the browser blocks it, the panel below the phase button
   * keeps the query + open links visible and the notice says so.
   */
  const routeStreamingMusic = (
    rawQuery: string,
    opts?: { openTab?: boolean; kind?: MusicRequestKind; fallback?: string | null },
  ) => {
    const kind = opts?.kind ?? 'music';
    const plan = planMusicPhase(musicPhaseRef.current, kind);
    if (plan.route !== 'stream') return;
    // Phase A is deterministic: no in-app CORS audio, no body motion.
    endPerformanceMusic();
    clearMove();
    clearPerfMotionProfile();
    showTrack(null);
    setActiveMusicRailId(null);
    setMusicPicks(null);
    dispatchMusicRailNotice({ type: 'clear' });
    if (!plan.openExternal) {
      // Explicit dance ask in Phase A: no stream to dance to, and cross-origin
      // players cannot feed the analyser — say it instead of faking motion.
      dispatchMusicRailNotice({ type: 'show', text: railStreamBlockedDanceNote(lang), now: Date.now() });
      return;
    }
    const query = streamQueryFromAsk(rawQuery, opts?.fallback ?? null);
    setStreamQuery(query);
    const target = primaryStreamingTarget(query);
    let opened = false;
    let blocked = false;
    if (opts?.openTab && target) {
      if (typeof window !== 'undefined' && typeof window.open === 'function') {
        try {
          // Do not pass `noopener` in the feature string: browsers then return
          // null even on success. Detach `opener` by hand instead.
          const win = window.open(target.url, '_blank');
          if (win) {
            try { win.opener = null; } catch { /* cross-origin */ }
            opened = true;
          } else {
            blocked = true;
          }
        } catch {
          blocked = true;
        }
      } else {
        blocked = true;
      }
    }
    const notice = blocked
      ? railStreamPopupBlockedNote(lang)
      : railStreamNote(lang, query, opened);
    dispatchMusicRailNotice({ type: 'show', text: notice, now: Date.now() });
  };

  const beginActionGame = (kind: ActionGame) => {
    actionGameRef.current = true;
    gameRef.current = null;
    duetRef.current = null;
    exerciseRef.current = null;
    setThinkingPose(false);
    endPerformanceMusic();
    showTrack(null);
    recordMicTrace('action-game');
    dispatchMic({ type: 'turn-off' });
    micStopRef.current?.stop();
    micStopRef.current = null;
    setUserSpeaking(false);
    setLiveText('');
    setActionGame(kind);
  };

  /**
   * Resolve the clip, speak its name, THEN start audio when speech is idle.
   * Body dance/sing waits for `amoji:library-clip` playing (not intro TTS).
   * Pixel: always introduce the song / music title before playback.
   */
  const beginShow = (
    kind: 'song' | 'dance',
    ms: number,
    mood?: string,
    n = laughCountRef.current,
    bed = false,
    styleHint?: string,
    afterStart?: () => void,
    pick?: {
      clipId?: string;
      streamId?: string;
      genre?: string;
      title?: string;
      /** Play the bed now, inside the tap, instead of after intro TTS. */
      immediate?: boolean;
      /**
       * J-229: with `immediate`, write the intro line as a plain chat row
       * instead of speaking it. The owner tapped for sound, not an 8 s spoken
       * intro that yields a late (gesture-less) play() the phone rejects.
       */
      textIntro?: boolean;
      /** Foreground music (owner tapped it) — no bed trim. */
      listenFocus?: boolean;
    },
    listenOnly = false,
    introOverride?: string,
    motion: MusicMotion = kind === 'song' ? 'sing' : 'dance',
  ) => {
    // Retire any bed still on stage BEFORE the intro line. Since owner
    // 2026-11-26 ("don't talk while singing or music time") speak() is silent
    // while a bed is audible, so an old song left playing would swallow the
    // announcement of the new one.
    /**
     * A NEW song supersedes a stopped one. The record must never point at a
     * track he has already replaced by asking for something else — 「繼續」 on a
     * pruned or replaced clip would either fail or resume the wrong song. A
     * stored ANSWER is deliberately untouched: interrupting her talk to hear a
     * song and then resuming the talk is the owner's own scenario.
     */
    const pending = loadInterruptedTurn();
    if (pending?.kind === 'song' && pending.characterId === characterId) {
      clearInterruptedTurn();
    }
    endPerformanceMusic();
    let query = {
      kind,
      characterId,
      lang,
      mood,
      gender: characterGender,
      n,
      ms,
      bed,
      style: styleHint,
      clipId: pick?.clipId,
      streamId: pick?.streamId,
      listenFocus: pick?.listenFocus,
    };
    // Same pick for announce + play so the spoken title matches the bed.
    let clip = resolveLibraryPerformance(query);
    // J-221/J-223: auto-picked songs/music/dance must never replay the last
    // track, and music/dance keep rotating through the cycle before wrapping.
    // Explicit rail / select picks carry an id, so they keep their exact row.
    if (!pick?.clipId && !pick?.streamId) {
      const playedSet = kind === 'song'
        ? playedSongClipIdsRef.current
        : playedMusicClipIdsRef.current;
      const fresh = resolveFreshLibraryPerformance(query, playedSet);
      query = fresh.query;
      clip = fresh.clip;
      if (fresh.looped) playedSet.clear();
      const previous = kind === 'song'
        ? lastSongClipIdRef.current
        : lastAutoMusicClipIdRef.current;
      if (previous && clip.id === previous) {
        for (let bump = 1; bump <= 8; bump += 1) {
          const bumped = { ...query, n: (Number(n) || 0) + bump };
          const candidate = resolveLibraryPerformance(bumped);
          if (candidate.id !== previous) {
            query = bumped;
            clip = candidate;
            break;
          }
        }
      }
      if (kind === 'song') {
        lastSongClipIdRef.current = clip.id;
        playedSongClipIdsRef.current.add(clip.id);
      } else {
        lastAutoMusicClipIdRef.current = clip.id;
        playedMusicClipIdsRef.current.add(clip.id);
      }
    }
    // Truthful title: the rail row when this is an owner pick, otherwise the
    // clip's own catalogue label with any "(long)" version tag removed. The
    // owner heard "Soave long" as an invented song name (2026-12-07).
    const title = pick?.title?.trim()
      || musicRailTitleForId(clip.id)
      || clipTitle(clip, lang).replace(/\s*\((?:long|short|extended|full)[^)]*\)\s*$/i, '').trim();
    // Only name a genre the user asked for (or a pick chip). Do not append
    // the clip's internal style tag — that made "Soave · soft ballad".
    const genre = pick?.genre || styleHint;
    // Owner 2026-12-07: a dance gets a dance line, never "this music is
    // called <clip name>". Listen-only stays a music intro (calm idle).
    const effectiveMotion: MusicMotion = listenOnly ? 'listen' : motion;
    const intro =
      introOverride?.trim()
      || (effectiveMotion === 'dance'
        ? danceIntroLine(lang)
        : performanceIntroLine(kind === 'song' ? 'song' : 'music', title, lang, genre, clip.artist));
    const hold = Math.max(clip.durationMs + 600, ms);
    // Listen-only BGM: intro + bed, calm idle — no VRMA until user asks to dance.
    beginPerformanceSession(kind, clip, hold, listenOnly, effectiveMotion);
    // Name on the now-playing chip immediately; audio waits for the intro.
    showTrack(clip, hold);
    const startBed = () => {
      // t718: music.ts arms to max(ms, clip.durationMs+600).
      // Style (jazz/pop/lofi…) prefers Mixkit royalty-free streams for dance beds.
      // Intro TTS primed WebAudio — reinforce unlock before beds (post-intro is not a gesture).
      try { resumeVoiceEngines(); } catch { /* ignore */ }
      const playing = startLibraryPerformance(query);
      const nextHold = Math.max(playing.durationMs + 600, ms);
      syncPerformanceBed(playing, nextHold);
      // Body already started on `playing` — extend hold; still armed waits for bed.
      if (!listenOnly && !getPerformanceSession().pendingBody) {
        holdMove(nextHold);
      }
      // Muted / no window: no playing event — do not leave a dangling arm.
      // J-221: the ambient background-sound switch no longer silences explicit
      // performances, so it must not disarm the body either.
      if (isMasterMuted() || typeof window === 'undefined') {
        clearPerformanceBodyArm();
      }
      showTrack(playing, nextHold);
      afterStart?.();
      // BufferSource / re-emit paths can dispatch `playing` before this
      // callback returns — catch a missed listener and start body motion.
      queueMicrotask(() => {
        if (listenOnly) return;
        if (!isLibraryClipAudible()) return;
        const active = activeLibraryClipId();
        if (active) commitPendingPerfDance(active);
      });
    };
    if (pick?.immediate) {
      // Owner 2026-12-08 ("no music or song playing after pressed"): a tap on a
      // numbered row must make sound inside the tap. The old order spoke the
      // song's name first and only started the bed in `whenSpeechIdle`, i.e.
      // 8–12 s later — and a late `play()` is also no longer a user gesture on
      // iOS, so Safari could reject it outright. The track title is already
      // visible on the now-playing chip and the pressed row, so we name it in
      // writing and play immediately instead of announcing it into silence.
      startBed();
      // J-229: a phase chip / typed ask used to drop this intro entirely; keep
      // the line visible as text (never TTS — speak() is gated while the bed
      // is audible). Rail taps do not pass textIntro and stay unchanged.
      if (pick.textIntro) {
        const rowId = newMessageId('assistant');
        setHistory((h) => {
          const tail = h[h.length - 1];
          if (tail?.role === 'assistant' && tail.content.trim() === intro.trim()) return h;
          return [...h, { id: rowId, role: 'assistant', content: intro }];
        });
      }
      return clip;
    }
    sayLocal(intro, { joy: kind === 'song' ? 0.82 : 0.7 });
    whenSpeechIdle(startBed);
    return clip;
  };

  const playMusicPick = (option: MusicPickOption) => {
    setMusicPicks(null);
    // J-022 Phase A: a pick chip routes to streaming — no local CORS clip,
    // no dance / lip-sync; the character stays still.
    if (planMusicPhase(musicPhaseRef.current, option.kind === 'song' ? 'song' : 'music').route === 'stream') {
      routeStreamingMusic(option.title, {
        kind: option.kind === 'song' ? 'song' : 'music',
        openTab: true,
        fallback: option.styleHint,
      });
      return;
    }
    perfCountRef.current += 1;
    if (option.kind === 'song' && option.clipId) {
      lastSongClipIdRef.current = option.clipId;
      playedSongClipIdsRef.current.add(option.clipId);
    }
    beginShow(
      option.kind,
      18_000,
      undefined,
      randomMusicSeed(),
      option.source === 'stream',
      typeof option.styleHint === 'string' ? option.styleHint : undefined,
      undefined,
      {
        clipId: option.clipId,
        streamId: option.streamId,
        genre: option.genre,
        // J-229: a pick chip is a tap — start sound inside it.
        immediate: true,
        textIntro: true,
      },
      !!option.listenOnly,
      undefined,
      // Owner 2026-12-07: a song chip sings; a music chip listens.
      // J-230 (2026-12-29): listening to music DANCES with his dance picks.
      option.kind === 'song' ? 'sing' : 'listen',
    );
  };

  /**
   * Dance row from the numbered rail. Motion only — an already-playing bed
   * keeps playing, so "use the dance move when listen music" works without
   * restarting the track. With no bed she still dances on her own.
   */
  const performDanceMove = (entry: MusicRailEntry) => {
    setActiveMusicRailId(entry.id);
    const mapping = musicMotionClipIds('dance', characterId, entry.clipId ?? entry.id);
    const base = resolvePerfMotion(
      { id: entry.id, kind: 'dance', style: 'cheerful pop' },
      { ownerDanceClips: mapping.preferred },
    );
    setPerfMotionProfile({
      ...base,
      preferredClipIds: mapping.preferred,
      fallbackClipIds: mapping.fallback,
    });
    setKnownTempo(base.bpm, performance.now());
    triggerMove('dance');
    holdMove(9_000);
    sayLocal(danceIntroLine(lang), { joy: 0.7 });
  };

  /**
   * One tap on a numbered music-rail chip.
   *
   * Owner 2026-12-08: "the music button, I saw them, but no music or song
   * playing after pressed on these button". Three different failures were
   * hiding behind one silent tap, so each row now states what it does:
   *   ‧ sing   → that sung clip, started inside the tap (`immediate`);
   *   ‧ listen → that own Mixkit track (current CDN URL), started inside the
   *              tap at performance level (`listenFocus`);
   *   ‧ dance  → body only, and the rail writes "dance only, no music".
   */
  const playMusicRailEntry = (entry: MusicRailEntry) => {
    musicRailTapAtRef.current = Date.now();
    // J-022 Phase A: every music/song/dance row follows the streaming route —
    // audio opens on a streaming platform, and motion is honestly disarmed.
    const reqKind: MusicRequestKind =
      entry.kind === 'sing' ? 'song' : entry.kind === 'dance' ? 'dance' : 'music';
    if (planMusicPhase(musicPhaseRef.current, reqKind).route === 'stream') {
      routeStreamingMusic(entry.title, {
        kind: reqKind,
        openTab: entry.kind !== 'dance',
      });
      return;
    }
    if (entry.kind === 'dance') {
      // A dance move is motion, never a song: say so instead of looking broken.
      dispatchMusicRailNotice({ type: 'show', text: railDanceNote(lang), now: Date.now() });
      performDanceMove(entry);
      return;
    }
    const playback = musicRailPlaybackFor(entry);
    if (playback.mode !== 'clip' && playback.mode !== 'stream') {
      dispatchMusicRailNotice({ type: 'show', text: railFailedNote(lang), now: Date.now() });
      return;
    }
    setActiveMusicRailId(entry.id);
    perfCountRef.current += 1;
    // Remember the sung clip so a following 「唱第二首歌」 picks a different one
    // (owner 2026-12-13, J-133).
    if (entry.kind === 'sing' && playback.mode === 'clip') {
      lastSongClipIdRef.current = playback.clipId;
      playedSongClipIdsRef.current.add(playback.clipId);
    }
    const seed = randomMusicSeed();
    pendingMusicFallbackRef.current = null;
    dispatchMusicRailNotice({ type: 'clear' });
    beginShow(
      // J-230: a listen row plays music and DANCES with his owner-selected
      // dance moves; a sing row sings with the Sing motion. `listenOnly` is
      // false here — only an explicit "just listen / no dancing" ask disarms
      // the body (music-ask `listenOnly: true`).
      entry.kind === 'sing' ? 'song' : 'dance',
      18_000,
      undefined,
      seed,
      // `bed` only matters for the procedural path; these are real clips.
      entry.kind === 'listen',
      undefined,
      undefined,
      {
        clipId: playback.mode === 'clip' ? playback.clipId : undefined,
        streamId: playback.mode === 'stream' ? playback.streamId : undefined,
        title: playback.title,
        genre: entry.kind === 'sing' ? 'song' : 'music',
        immediate: true,
        listenFocus: entry.kind === 'listen',
      },
      false,
      undefined,
      entry.kind === 'sing' ? 'sing' : 'listen',
    );
  };

  const speakReply = (userText: string, reply: string, hints?: Record<string, number>, intensity = 1, mood?: string, alreadySpoken?: { text: string; since: number }, utterance?: SpeechUtterance): string => {
    // Content director owns move + face mood — LLM emotion tags are ignored here.
    const plan = resolveContentMotion({ userText, assistantText: reply, characterId });
    const mv = plan.move;
    if (plan.moodHints) applyContentMood(plan.moodHints);
    // Prefer content director; never fall back to LLM emotion tags.
    // Story turns: warm soft hints + slightly slower TTS (casual talk untouched).
    const storyVoice = wantsStoryTurn(userText, { storySession: !!loadStorySession() });
    const contentHints = storyVoice
      ? { ...(plan.moodHints ?? {}), ...STORY_SPEECH_HINTS }
      : plan.moodHints;
    const storyRate = storyVoice ? STORY_SPEECH_RATE_BIAS : 0;
    // The first closed sentence already went out over the stream. If it is
    // still queued or its audio started, say only the rest — never replay
    // that sentence, and never cut it. If it never started and is gone from
    // the queue, fall through and speak the whole reply.
    const streamedLead = alreadySpoken?.text.trim() ?? '';
    const leadMatched = !!streamedLead && !speechLeadDiverged(reply, streamedLead);
    const leadQueued = !!streamedLead && speechStillQueued(streamedLead);
    const leadAudible = !!alreadySpoken && voiceStartedSince(alreadySpoken.since);
    const leadLive = !!alreadySpoken && mv !== 'sing' && (leadQueued || leadAudible);
    const firstLive = leadLive && leadMatched;
    // The final reply no longer carries the streamed lead (preferLive / scrub /
    // question capping reshaped it). The old code could never reach the cut
    // below — firstLive already required leadMatched — so the whole answer was
    // spoken again after the lead: owner 2026-11-23 "the character always
    // repeat the answers two times". Now the lead is cut when it is still
    // queued, and only the sentences the listener has NOT heard are spoken.
    if (leadLive && alreadySpoken && !leadMatched) {
      stopSpeaking();
      const tail = speechTailAfterLead(reply, alreadySpoken.text);
      const toSay = tail || reply;
      if (mv) triggerMove(mv);
      notifySpeaking(reply);
      speak(toSay, characterId, lang, contentHints, undefined, intensity, storyRate, withUtterance({ resumable: true, emotionExpress: true }, utterance));
      return reply;
    }
    if (firstLive && alreadySpoken) {
      if (mv === 'dance' && !isListenOnlyPerformance()) {
        // Dance body starts on library-clip playing (beginShow), not here.
        // The rest of THIS turn is spoken before the bed, never over it
        // (owner 2026-11-26: "don't talk while singing or music time").
        // beginShow's whenSpeechIdle holds the bed until speech is idle.
        beginShow('dance', 9300, mood, laughCountRef.current, false, detectMusicStyle(userText), undefined, undefined, false, undefined, 'dance');
        const rest = speechRemainder(reply, alreadySpoken.text);
        const safeRest = isIdleWaitReply(rest) ? danceReplyLine(lang) : rest;
        if (safeRest) speak(safeRest, characterId, lang, contentHints, undefined, intensity, storyRate, withUtterance({ resumable: true, emotionExpress: true }, utterance));
      } else if (mv) triggerMove(mv);
      notifySpeaking(reply);
      if (mv !== 'dance') {
        const rest = speechRemainder(reply, alreadySpoken.text);
        if (rest) speak(rest, characterId, lang, contentHints, undefined, intensity, storyRate, withUtterance({ resumable: true, emotionExpress: true }, utterance));
      }
      return reply;
    }
    // Singing plays a premade clip. Intro TTS already named it (beginShow);
    // never paste a bank ditty (月光光…) into the bubble — that mismatched
    // the clip and read as nonsense. TTS does not sing over the clip.
    if (mv === 'sing') {
      const style = detectMusicStyle(userText);
      beginShow('song', 9300, mood, laughCountRef.current, false, style, undefined, undefined, false, undefined, 'sing');
      return '';
    }
    if (mv === 'dance' && !isListenOnlyPerformance()) {
      // Announce first, bed second: beginShow's whenSpeechIdle holds the music
      // until this line is done, so she never talks over her own dance bed.
      // Owner 2026-12-07: a dance gets a dance line and the dance motion; the
      // idle/wait bank answer (我?度? / 慢慢?) is impossible here.
      const line = isIdleWaitReply(reply) ? danceReplyLine(lang) : reply;
      beginShow('dance', 9300, mood, laughCountRef.current, false, detectMusicStyle(userText), undefined, undefined, false, undefined, 'dance');
      notifySpeaking(line);
      speak(line, characterId, lang, contentHints, undefined, intensity, storyRate, withUtterance({ resumable: true, emotionExpress: true }, utterance));
      return line;
    }
    // r86 — the piano performance finally SOUNDS like a piano: the theme's
    // melody in her right hand over rolling broken chords in her left, on a
    // physical-model timbre, for the 6s her body plays the seated keys.
    if (mv === 'piano') {
      triggerMove('piano');
      startPerformanceMusic('piano', characterId, 6300);
      notifySpeaking(reply);
      speak(reply, characterId, lang, contentHints, undefined, intensity, storyRate, withUtterance({ resumable: true, emotionExpress: true }, utterance));
      return reply;
    }
    if (mv) triggerMove(mv);
    const funny = LAUGH_RE.test(userText) || LAUGH_RE.test(reply);
    if (!funny) {
      // r.42 — dinner together: raise a toast as the vocal lead of her reply
      const meal = !!userText && MEAL_TOGETHER_TRIGGER.test(userText);
      notifySpeaking(reply);
      speak(
        reply,
        characterId,
        lang,
        contentHints,
        meal ? { text: pickMealToast(lang, laughCountRef.current), pitch: 0.12, rate: 0 } : undefined,
        intensity,
        storyRate,
        withUtterance({ resumable: true, emotionExpress: true }, utterance),
      );
      return reply;
    }
    const style = laughStyleFor(mood);
        // Reactions SFX-only: body giggle + queued CLIP_LIBRARY laugh — never TTS hehe/haha lead.
    triggerLaugh();
    playLaughBurst(characterId, lang);
    applyContentMood({ ...(contentHints ?? {}), joy: style.joy });
    laughCountRef.current++;
    notifySpeaking(reply);
    speak(reply, characterId, lang, { ...(contentHints ?? {}), joy: style.joy }, undefined, intensity, storyRate, withUtterance({ resumable: true, emotionExpress: true }, utterance));
    return reply;
  };

  // t794/t796 + Pixel entry: hi + persona intro + topic ask; silent stretch
  // offers ONE ability reminder (music/dance/story/…). Session gap = fresh
  // open — clear history and skip lastThread resume. Keep #58 filler bans.
  // Predownload classic fairy tales when entering the demo talking phase so
  // the Story chip speaks from a warm cache (bundled + public JSON mirror).
  useEffect(() => {
    void warmClassicFairyTaleCache();
  }, []);

  // Story Mode: opening scene line instead of chat hello / skill showcase.
  useEffect(() => {
    if (greetedRef.current) return;
    greetedRef.current = true;
    const fresh = isFreshOpenPhase();
    const inStory = !!loadStorySession();
    // Latch check BEFORE markChatRoomOpened so Strict Mode remount still sees
    // the prior openCheerAt >= lastOpenedAt (name greet once per stretch).
    const skipCheer = !fresh && !inStory && openCheerAlreadyDone(characterId);
    markChatRoomOpened();
    // J-185: do not wipe the history box here — the character restore above
    // already kept or cleared it. Greeting still speaks.
    captionSealAccRef.current = [];
    userHasSpokenRef.current = restoreHistoryForCharacter(characterId).some((m) => m.role === 'user');
    const userName = ensureUserNameFromProfile(loadProfile().name);
    const visit = recordVisit();
    const namedHello = buildEnterNameGreeting(lang, userName ?? visit.userName);
    const startupVars = { name: characterSpeechName ?? characterName };
    const shortDaily =
      !fresh && !inStory && visit.isNewDay
        ? buildDailyGreeting(lang, visit, { skipThread: true, privacyOnly: true })
        : undefined;
    const profile = personalityProfile(characterId, characterGender);
    const personaIntro = voiceOpening(
      profile.personality as VoiceId,
      profile.motif,
      profile.frame,
      lang,
      // J-110: spoken opener — kana in Japanese, romaji in English; the visible
      // kanji name is what the UI prints.
      characterSpeechName ?? characterName ?? 'friend',
    );
    // J-167: statement-only session bridge (never a history-resume ask).
    const bridgeAnchor = !inStory ? takeSessionAnchor(characterId) : null;
    const bridgeLine = bridgeAnchor
      ? buildSessionBridgeLine(lang, bridgeAnchor.preview)
      : '';
    // Story open must never fall through to chat hello / persona intro.
    const storyOpen = inStory ? storyOpeningLine(lang) : null;
    const openLine = inStory
      ? (storyOpen || pickLine('startup', lang, 1, startupVars))
      : (
        (bridgeLine
          ? buildOpenCheerLine(lang, {
              nameHello: namedHello,
              personaIntro: bridgeLine,
            })
          : null)
        || buildOpenCheerLine(lang, {
          nameHello: namedHello,
          personaIntro,
        })
        || shortDaily
        || bridgeLine
        || pickLine('startup', lang, 1, startupVars)
      );
    if (skipCheer) {
      return () => { markChatRoomClosed(); };
    }
    const openHints = inStory
      ? { ...STORY_SPEECH_HINTS }
      : shortDaily
        ? greetingHints(visit)
        : namedHello
          ? { joy: 0.55 }
          : { joy: 0.58 };
    // One short welcome line; latch when it actually speaks (per-character).
    const t1 = setTimeout(() => {
      markOpenCheerDone(Date.now(), characterId);
      sayLocal(
        openLine,
        openHints,
        undefined,
        inStory ? { rateBias: STORY_SPEECH_RATE_BIAS } : undefined,
      );
      if (inStory) pushAutoIdle(openLine, openHints, undefined, { openGreet: true });
    }, OPEN_CHEER_MS);
    // The old 12 s ability-brief timer lived here — a second unprompted-speech
    // scheduler that made the 3-minute floor impossible to hold. It is now the
    // FIRST quiet moment in the idle effect above (once per character, only
    // before the user has spoken), so the floor is enforced in one place.
    return () => {
      clearTimeout(t1);
      resetPokeResponseCadence();
      markChatRoomClosed();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poke reactions — short pinned-voice TTS (same pin as chat) + VRM motion.
  // Never feedUtterance / notifySpeaking / history (see poke-voice-motion-sync).
  // J-194: instant-poke devices skip the page rerender; the page pings this
  // tiny channel after the SFX so the idle clock / re-engage reset still fires.
  useEffect(() => subscribePokeBookkeeping(() => {
    lastActivityRef.current = Date.now();
    touchIdle();
    reengageStageRef.current = 0;
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const lastPokeRef = useRef(pokeCount);
  useEffect(() => {
    if (pokeCount === lastPokeRef.current) return;
    lastPokeRef.current = pokeCount;
    lastActivityRef.current = Date.now();
    touchIdle();
    reengageStageRef.current = 0;
    // A tap on the hand is a grab in CompanionCanvas, so it must stay SFX-only
    // too (the same `hand` zone also arrives here from that quick-tap path).
    // Owner 2026-12-06: the spoken line is not 1:1 — pokes 1–4 of a run stay
    // silent, poke 5 speaks once, and a run restarts after 20 s with no poke.
    // Only the spoken response is gated; the impact SFX and the canvas recoil
    // still fire on every poke.
    // J-187: SFX already fired in the chat-page tap. This effect only keeps
    // idle / re-engage bookkeeping; a second burst would double-fire.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pokeCount]);

  const lastHandRef = useRef(handHoldCount);
  useEffect(() => {
    if (handHoldCount === lastHandRef.current) return;
    lastHandRef.current = handHoldCount;
    lastActivityRef.current = Date.now();
    touchIdle();
    reengageStageRef.current = 0;
    // Hand GRAB (pointer down on a hand): impact SFX only, every time. The
    // 2026-12-06 "SFX only, no speech" decision still holds for the touch
    // itself. Owner 2026-12-07 added a separate shy beat for a DRAG, which has
    // its own one-shot effect below and never advances the poke cadence.
    // J-187: grab SFX fires from the chat-page tap handler (same gesture turn).
    // ChatPanel only updates idle bookkeeping.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handHoldCount]);

  // Hand DRAG shy reaction — owner 2026-12-07 (verbatim): "if drag the hand,
  // say something showing the character is shy, very shy". This is a deliberate
  // gesture, not a poke: it speaks on EVERY drag (the 1-in-5 poke cadence must
  // not gate it) and escalates across a run of drags. The visual reuses the
  // existing embarrassment expression (blush + look-away) — no new mood id and
  // no new animation pipeline. The line is a touch reaction, so it does not
  // enter chat history or the poke voice queue's cadence.
  const lastHandDragRef = useRef(handDragCount);
  const shyHandDragRef = useRef<ShyHandDragState>({ count: 0, lastDragAt: null });
  useEffect(() => {
    if (handDragCount === lastHandDragRef.current) return;
    lastHandDragRef.current = handDragCount;
    lastActivityRef.current = Date.now();
    touchIdle();
    reengageStageRef.current = 0;
    const step = advanceShyHandDrag(shyHandDragRef.current, Date.now());
    shyHandDragRef.current = step.state;
    const line = fitAssistantReply(shyHandDragLine(lang, step.count), lang);
    applyContentMood({ ...SHY_HAND_MOOD });
    // mustBeHeard: a direct gesture outranks a music bed and is still cut +
    // resumed by a poke through the existing voice path (lib/voice.ts).
    speak(line, characterId, lang, { ...SHY_HAND_MOOD }, undefined, 1, 0, { mustBeHeard: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handDragCount]);

  // Quiet-period BODY motion — its OWN cadence, deliberately independent of
  // the 3–5 minute speech clock (lib/idle-motion-cadence.ts). Owner
  // 2026-11-30: "more idle move, less idle talk" — the body keeps shifting
  // stance/breathing through long silent stretches, so quieter speech never
  // reads as "more inert". The canvas also re-blends the same clip every
  // 28 s (lib/idle-refresh.ts); this simply varies the stand occasionally.
  // An owner picker pin and content pins still win (the room ignores
  // onAutoIdle while a pin is set).
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      // J-209: canvas gestures (camera orbit / wheel / drag / pokes) count as
      // interaction too. The page bumps a ref timestamp; restart the 10 s
      // quiet gate instead of rotating under the user's hand.
      const externalAt = externalActivityAtRef.current?.() ?? 0;
      if (externalAt > lastExternalActivityRef.current) {
        lastExternalActivityRef.current = externalAt;
        quietMotionRef.current = resetIdleMotion(Math.max(now, externalAt));
        return;
      }
      const motion = quietMotionRef.current ?? createIdleMotionCadence(now);
      quietMotionRef.current = motion;
      // ONE writer rule (owner 2026-12-01): while a music/song bed or a
      // performance body is live, the canvas mixer owns the skeleton. Handing
      // onAutoIdle a fresh stand mid-song swapped the body under the dance /
      // sing VRMA and re-planted the feet — "body and legs shaking". Defer the
      // dwell instead of firing it the instant the bed ends.
      if (
        bodyMotionSuppressed({
          speaking: isSpeaking() || speechPending(),
          busy: busyRef.current || !!actionGameRef.current,
          hidden: typeof document !== 'undefined' && document.visibilityState === 'hidden',
          modalOpen: hasOpenModal(typeof document === 'undefined' ? null : document),
          musicPlaying: musicPlaying() || isLibraryClipAudible(),
          performance: isLibraryClipAudible(),
        })
      ) {
        quietMotionRef.current = noteIdleMotionBeat(motion, now);
        return;
      }
      if (!idleMotionDue(motion, now)) return;
      quietMotionRef.current = noteIdleMotionBeat(motion, now);
      const current =
        quietMotionClipRef.current
        ?? resolvePassiveBodyIdleClip(characterId, [...PASSIVE_IDLE_LOOP_TEMPLATE], 0);
      const next = nextQuietMotionClip(
        [...PASSIVE_IDLE_LOOP_TEMPLATE, ...listEnabledIdleClipIds()],
        current,
        quietMotionStepRef.current++,
      );
      // No safe calm alternative loaded → keep the current loop (never less
      // motion than before, just no swap).
      if (!next) return;
      quietMotionClipRef.current = next;
      onAutoIdleRef.current?.(next);
    }, 2_000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Idle chatter + soft topic offers: the ONLY unprompted-speech scheduler in
  // the room (the old open-phase 12 s ability-brief timer was folded into the
  // first idle moment below). Every line is spaced by lib/idle-cadence.ts —
  // a full-jitter draw in the 3–5 minute window, widened while the user keeps
  // ignoring her (cap 9 min), and restarted by any interaction or her own
  // line. While a song plays, a modal is open or the tab is hidden, the clock
  // is pushed forward instead of firing the instant the window lifts.
  useEffect(() => {
    if (!idleCadenceRef.current) idleCadenceRef.current = createIdleCadence(Date.now());
    const timer = setInterval(() => {
      const state = idleCadenceRef.current;
      if (!state) return;
      const now = Date.now();
      if (!idleLineDue(state, now)) return;
      const env = {
        speaking: isSpeaking() || speechPending(),
        busy: busyRef.current || !!actionGameRef.current,
        hidden: typeof document !== 'undefined' && document.visibilityState === 'hidden',
        modalOpen: hasOpenModal(typeof document === 'undefined' ? null : document),
        musicPlaying: musicPlaying() || isLibraryClipAudible(),
        performance: isLibraryClipAudible(),
        factQuiet: factTurnQuietActive(),
        // THE FIX (owner 2026-12-09): she must never speak unprompted over a
        // capture that OWNS the audio session. Under always-on the room holds
        // `play-and-record` for its life, so the gate stays open between his
        // utterances and closes only while a speech segment is open; on the
        // fallback path a per-turn capture is exclusive, so idle talk is
        // suppressed for its whole life (`micOwnsSessionNow`).
        micLive: micOwnsSessionNow(),
      };
      if (idleTalkSuppressed(env)) {
        idleCadenceRef.current = deferIdleLine(state, now);
        return;
      }
      if (reengageStageRef.current >= 2) {
        // Closer already said — she waits for the user, so keep the clock sane
        // instead of leaving it permanently "due".
        idleCadenceRef.current = deferIdleLine(state, now);
        return;
      }
      const silent = now - lastUserRef.current;
      // r.24 — idle chatter wears the last felt mood: after "I'm so tired"
      // her quiet moments turn soft ("borrow some of my energy") instead of
      // the default chirp; falls back to the persona bank when neutral.
      const idleMood = lastFeltRef.current;
      const feltHints = idleMood ? moodToHints(idleMood) : undefined;
      const n = chatterCountRef.current++;
      // The first quiet moment doubles as the newcomer ability brief (it used
      // to fire 12 s after the greeting — a second scheduler that broke the
      // floor). Once per character, and only before the user has spoken.
      if (
        !openIdleBriefDoneRef.current
        && !openIdleBriefAlreadyDone(characterId)
        && !userHasSpokenRef.current
        && !shouldSuppressSkillOffer(lastTopicalContentAtRef.current)
      ) {
        openIdleBriefDoneRef.current = true;
        markOpenIdleBriefDone(now, characterId);
        const kind = nextSkillOffer(characterId?.length ?? 0, lastOfferKindRef.current);
        lastOfferKindRef.current = kind;
        lastOfferAtRef.current = now;
        pendingOfferRef.current = kind;
        sayLocal(pickShowcaseOffer(kind, lang, n), { joy: 0.52 }, undefined, { idle: true, n });
        return;
      }
      let spoke: (() => void) | null = null;
      if (silent >= IDLE_CLOSER_AFTER_MS) {
        reengageStageRef.current = 2;
        const line = pickLine('reengageSoft', lang, n);
        spoke = () => sayLocal(line, feltHints, undefined, { idle: true, n });
      } else if (silent >= IDLE_REENGAGE_AFTER_MS) {
        reengageStageRef.current = 1;
        const line = pickLine('reengage', lang, n);
        spoke = () => sayLocal(line, feltHints, undefined, { idle: true, n });
      }
      if (spoke) {
        spoke();
        return;
      }
      // One ability at a time when quiet — music / dance / song / weather / story / news.
      // Alternate with soft companion chatter so it does not nag every beat.
      // Skip after topical/demo content (fun fact → never "want to see me dance?").
      // Story Mode stays in-scene — never bolt showcase skill invites onto the tale.
      const inStoryIdle = !!loadStorySession();
      const offerMuted = inStoryIdle || shouldSuppressSkillOffer(lastTopicalContentAtRef.current);
      if (
        !offerMuted
        && now - lastOfferAtRef.current > 45_000
        && n % 2 === 1
      ) {
        lastOfferAtRef.current = now;
        const kind = nextSkillOffer(n, lastOfferKindRef.current);
        lastOfferKindRef.current = kind;
        pendingOfferRef.current = kind;
        sayLocal(pickShowcaseOffer(kind, lang, n), feltHints, undefined, { idle: true, n });
        return;
      }
      // After the user has spoken, one ability reminder per quiet stretch if
      // they have not picked a direction (no multi-topic dump).
      if (
        !offerMuted
        && userHasSpokenRef.current
        && !idleAutoAfterUserRef.current
        && !busyRef.current
      ) {
        idleAutoAfterUserRef.current = true;
        const kind = nextSkillOffer(n + 2, lastOfferKindRef.current);
        lastOfferKindRef.current = kind;
        lastOfferAtRef.current = now;
        pendingOfferRef.current = kind;
        sayLocal(pickShowcaseOffer(kind, lang, n + 2), feltHints ?? { joy: 0.45 }, undefined, { idle: true, n });
        return;
      }
      // Idle talk: stay on topic OR suggest a new one (statements).
      // Ability reminders above teach music/dance/weather/story one at a time.
      // Backdrop ambient (curated SCENE_LINES): TTS-only flavour — LLM chat stays content-first.
      const sceneAmbient =
        reengageStageRef.current === 0 && !idleMood && n % 4 === 1
          ? pickSceneLine(backgroundId, lang, n)
          : undefined;
      const line = (idleMood ? pickMoodIdleLine(idleMood, lang, n) : undefined)
        ?? sceneAmbient
        ?? pickIdleCompanionLine(characterId, characterGender, lang, n)
        ?? pickIdleLine(characterId, lang, n);
      const before = state.anchorAt;
      sayLocal(line, feltHints, undefined, { idle: true, n });
      // Gate dropped the line (nonsense scrub / fact quiet): do not spin the
      // 2 s poll — start a fresh interval instead.
      const after = idleCadenceRef.current;
      if (after && after.anchorAt === before) {
        idleCadenceRef.current = deferIdleLine(after, now);
      }
    }, IDLE_TALK_POLL_MS);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, backgroundId]);

  const flushVoiceTurnQueue = () => {
    if (busyRef.current || !voiceTurnQueueRef.current.length) return;
    const next = voiceTurnQueueRef.current.shift()!;
    void send(next);
  };

  /**
   * J-199: a NEWER finished ask outranks a still-thinking older turn.
   *
   * Owner 2026-12-21 on iPhone: replies arrived very late and sometimes
   * answered the previous intent. A slow model race was still holding `busy`,
   * so the new question sat in `voiceTurnQueueRef` while the stale answer
   * landed first. Bumping `sendGenRef` makes the old turn's post-await guards
   * drop its result; releasing `busy` lets this newer turn start now. Any
   * queue behind the stale turn belonged to a superseded intent, so drop it.
   */
  const clearReplyWatchdog = () => {
    if (replyTimeoutRef.current) {
      clearTimeout(replyTimeoutRef.current);
      replyTimeoutRef.current = null;
    }
  };

  const supersedeStaleTurn = () => {
    if (!busyRef.current) return;
    // J-235: cancel every in-flight role request (fast/mid/deep) for the old turn.
    try { cancelRoleTurnRef.current?.(); } catch { /* ignore */ }
    cancelRoleTurnRef.current = null;
    sendGenRef.current += 1;
    clearReplyWatchdog();
    try { turnAbortRef.current?.abort(); } catch { /* ignore */ }
    turnAbortRef.current = null;
    voiceTurnQueueRef.current.length = 0;
    stopThinkingSound();
    try { endWaitingPhase('answer'); } catch { /* ignore */ }
    setThinkingPose(false);
    setStreamDraft('');
    transientRef.current = false;
    // Drop the stale turn's '…' placeholder from BOTH the ref and React state
    // before send() appends the next user row.
    const current = historyRef.current;
    const tail = current[current.length - 1];
    if (tail?.role === 'assistant' && tail.content === '…') {
      const trimmed = current.slice(0, -1);
      historyRef.current = trimmed;
      setHistory(trimmed);
    }
    busyRef.current = false;
    setBusy(false);
  };

  const companionLinesForEcho = (): string[] => {
    const lines: string[] = [];
    if (lastSpokenRef.current) lines.push(lastSpokenRef.current);
    if (speechCaptionRef.current) lines.push(speechCaptionRef.current);
    for (const m of historyRef.current) {
      if (m.role === 'assistant' && m.content) lines.push(m.content);
    }
    return lines.slice(-8);
  };

  /** Commit his heard line into history and drop the italic live caption. */
  const commitHeardUserTurn = (said: string) => {
    // Script only: 繁體中文 / 廣東話 captions must show Traditional glyphs.
    const t = preferSelectedScript(said.trim(), lang);
    if (!t) return;
    const next = appendUserTurn(historyRef.current, t, { force: true }) as Msg[];
    historyRef.current = next;
    setHistory(next);
    setLiveText('');
  };

  const enqueueVoiceTurn = (said: string) => {
    const t = preferSelectedScript(said.trim(), lang);
    if (!t) return;
    // J-175 PC lane: after cutting her mid-reply, ack "continue later" then
    // answer — always-on uses applyInterruption for the same ack.
    // J-177: keep the live caption until send() commits the user row, so the
    // history box never goes blank while she talks.
    if (conversationBargePendingRef.current) {
      conversationBargePendingRef.current = false;
      recordMicTrace('barge:continue-later', 'pc-recognizer');
      sayLocal(continueLaterLine(lang), undefined, undefined, { history: false });
      whenSpeechIdle(() => {
        if (busyRef.current) {
          voiceTurnQueueRef.current.push(t);
          return;
        }
        void send(t);
      });
      return;
    }
    if (busyRef.current) {
      // J-199: never leave a new spoken question behind a stale slow turn.
      supersedeStaleTurn();
    }
    void send(t);
  };

  /**
   * KEEP WHAT THE NEXT LINE IS ABOUT TO CUT (owner 2026-12-14).
   *
   * Every user cut in this room ends with `stopSpeakingForInterrupt()`, which
   * interrupts the speech queue and ends the bed — both destroy the position.
   * This snapshots them FIRST, into `lib/interrupted-turn.ts`, so 「繼續」 can
   * bring the thing back a little earlier than the stop point.
   *
   * A hold that a voice barge-in already made (`onBargeIn`) is reused, not
   * replaced: `pauseSpeechForOverlay()` is idempotent while one is held, so the
   * cut sentence recorded here is the same one the barge-in cut.
   */
  const preserveCutNow = () => {
    if (isSpeaking() || speechPending()) {
      pauseSpeechForOverlay();
      const cut = interruptedSpeechSnapshot();
      if (cut) {
        recordInterruptedAnswer({
          text: cut.text,
          sentenceCount: cut.sentenceCount,
          cutIndex: cut.cutIndex,
          cutMidClause: cut.cutMidClause,
          characterId: cut.characterId,
          lang: cut.lang,
          filler: cut.filler,
        });
      }
      dropSpeechHold();
    }
    if (isLibraryClipAudible()) {
      const bed = snapshotPlayingBed();
      if (bed) {
        recordInterruptedSong({
          clipId: bed.clipId,
          offsetSec: bed.offsetSec,
          clipKind: bed.clipKind,
          style: bed.style,
          title: bed.clip?.labels?.[lang] ?? undefined,
          listenFocus: bed.listenFocus,
          characterId,
          lang,
        });
      }
    }
  };

  const send = async (override?: string) => {
    const text = (override ?? input).trim();
    if (!text) return;
    // J-197: a real submit (typed or voice) ends any previous failed-turn hint.
    clearMissHint();
    // Idempotent per user turn: a repeat of the turn that is still waiting for
    // its answer must never append a second bubble (the Web Speech recognizer
    // can re-deliver the same final result — lib/speech-finals.ts — and a
    // queued voice final can race a typed send). See lib/chat-turn-log.ts.
    // J-228: the guard applies to an IN-FLIGHT turn only. When the room is
    // idle, a leftover unanswered row from a timed-out/failed/interrupted turn
    // must NEVER swallow his next identical ask ("stays still" forever).
    if (busyRef.current && hasPendingUserTurn(historyRef.current, text)) return;
    const openingFreshTurn = !busyRef.current;
    if (busyRef.current) {
      // J-199/J-228: never leave an older slow turn (or its 12 s watchdog and
      // duplicate free-lane requests) running under this new intent — even if
      // its TTS is still audible, because this send cuts her right below.
      supersedeStaleTurn();
    }
    /**
     * 「繼續」 FIRST (owner 2026-12-14): his words decide, not a button. The check
     * runs before any LLM work so a resume never costs a model turn, and it
     * returns early when the record was already consumed (single use) — in that
     * case the word is just an ordinary message.
     */
    if (resumeInterrupted(text)) {
      setInput('');
      setMusicPicks(null);
      return;
    }
    // A second unrelated turn retires a stale interrupted thing; the FIRST one
    // after a cut keeps it (that is the question he interrupted her for).
    noteUnrelatedTurn();
    const turnGen = ++sendGenRef.current;
    const demoPhaseId = pendingDemoPhaseRef.current;
    pendingDemoPhaseRef.current = null;
    setInput('');
    // A typed/spoken turn replaces any pending music pick sheet.
    setMusicPicks(null);
    if (isTypedGreeting(text)) {
      lastActivityRef.current = Date.now();
      touchIdle();
      userHasSpokenRef.current = true;
      reengageStageRef.current = 0;
      const greetTurn = appendUserTurn(historyRef.current, text) as Msg[];
      historyRef.current = greetTurn;
      setHistory(greetTurn);
      setLiveText('');
      feedUtterance(text);
      sayLocal(typedGreetingReply(lang, characterSpeechName ?? characterName), { joy: 0.55 });
      return;
    }
    if (userUndecided(text)) {
      lastActivityRef.current = Date.now();
      touchIdle();
      userHasSpokenRef.current = true;
      reengageStageRef.current = 0;
      const undecidedTurn = appendUserTurn(historyRef.current, text) as Msg[];
      historyRef.current = undecidedTurn;
      setHistory(undecidedTurn);
      setLiveText('');
      feedUtterance(text);
      const line = undecidedTopicReply(lang, text.length);
      sayLocal(line, { joy: 0.5 });
      return;
    }
    setBusy(true);
    busyRef.current = true;
    lastActivityRef.current = Date.now();
    touchIdle();
    reengageStageRef.current = 0;
    // Any real send cancels the open-phase ability brief.
    userHasSpokenRef.current = true;
    nearBottomRef.current = true;
    /**
     * A TYPED turn cuts her too — and it must keep what it cut. A voice
     * barge-in already snapshotted the reply (`onBargeIn` →
     * `pauseSpeechForOverlay`); a typed message went straight to
     * `stopSpeakingForInterrupt()`, which discards the queue with no record.
     * `preserveCutNow()` writes the reply AND a playing bed to storage first, so
     * 「繼續」 after a typed question brings back the thing he typed over.
     */
    preserveCutNow();
    stopSpeakingForInterrupt();
    // J-211 — a cut reply settles to its stored full text; the new turn starts
    // with no voiced row, no progressive clauses and no lingering wait bar.
    clearVoiceSync();
    // J-111 — a new turn owns a fresh caption seal. Any clauses still waiting
    // here belong to a reply that was already cut off; they must never bleed
    // into this turn's message (and the cut-off reply renders from its own
    // stored text, line by line).
    captionSealAccRef.current = [];
    showTrack(null);
    onWatchingStarsActive?.(false);
    // r.42 — together-modes intercept the turn BEFORE any LLM work: quitting
    // a running game/duet, advancing a running game, taking the next duet
    // line, starting a new game, or starting a duet. r.45 adds the trainer
    // lessons to the same intercept lane. All of these answer instantly in
    // her own voice — no thinking filler, no brain needed.
    const done = () => {
      setBusy(false);
      busyRef.current = false;
      lastActivityRef.current = Date.now();
      flushVoiceTurnQueue();
    };
    // Crisis / self-harm guard — FIRST, before games, duets, live facts and any
    // brain. A fixed human-written reply with real helplines, in her language.
    // The model never sees this turn: a 20B model must not improvise here.
    // Also open the location-aware warning popup (realtime→register→download→lang).
    const crisisHints = readHelplineLocationHints(lang);
    const crisis = guardCompanionTurn(text, lang, crisisHints);
    if (crisis.blocked) {
      setCrisisCard(true);
      setCrisisPopup(crisis.region ?? 'INTL');
      sayLocal(crisis.reply, { sadness: 0.35 });
      done();
      return;
    }
    setCrisisCard(false);
    setCrisisPopup(null);
    let contentContinuation = loadContentContinuationSession();
    const interrupt = resolveChatInterruptOnSend(text);
    /**
     * A TYPED STOP IS STILL A STOP. `preserveCutNow()` above records what the
     * cut destroyed so 「繼續」 can bring it back — but he just told her to stop,
     * so the record is retired at once. Only the SONG keeps its position (his
     * words: 「continue the music in the stopped point」), which
     * `applyInterruption` owns for the voice path.
     */
    if (interrupt.stopped) clearInterruptedTurn();
    if (interrupt.wipeChatHistory) {
      setStreamDraft('');
      transientRef.current = false;
      reengageStageRef.current = 0;
    }
    const turnMessages = appendUserTurn(historyRef.current, text, {
      replace: interrupt.wipeChatHistory,
      force: openingFreshTurn,
    }) as Msg[];
    historyRef.current = turnMessages;
    setHistory(turnMessages);
    setLiveText('');
    feedUtterance(text);
    const contTurn = resolveContentContinuationOnSend(text, contentContinuation);
    if (interrupt.newTopic) {
      clearContentContinuationSession();
      contentContinuation = null;
    }
    if (contTurn.stopped) {
      clearContentContinuationSession();
      contentContinuation = null;
      const line = stripOfftopicAbilityTack(contentStopAck(lang), text);
      noteTurn(text, line);
      // sayLocal already appends history — do not setHistory again.
      sayLocal(line, { neutral: 0.55 });
      done();
      return;
    }
    if (contTurn.session) {
      contentContinuation = contTurn.session;
      saveContentContinuationSession(contentContinuation);
    } else if (contentContinuation && !contTurn.continuing) {
      clearContentContinuationSession();
      contentContinuation = null;
    }
    if (isTopicalContentTurn(text) || contTurn.continuing) {
      lastTopicalContentAtRef.current = Date.now();
      idleAutoAfterUserRef.current = true;
    } else {
      idleAutoAfterUserRef.current = false;
    }
    // Can't-hear / no-sound — local fix only. LLM used to invent nonsense story
    // beats ("軍艦開到極光") instead of acknowledging the audio problem.
    {
      const local = serveCompanionLocalTurn({ text, lang, characterId });
      if (local) {
        sayLocal(local.line, local.hints);
        done();
        return;
      }
    }
    if (isCantHearComplaint(text)) {
      const tip = cantHearReply(lang);
      const lastSaid = [...history]
        .reverse()
        .find((m) => m.role === 'assistant' && m.content.trim().length > 8);
      sayLocal(tip, { sadness: 0.15 });
      if (lastSaid?.content) {
        // Re-say the missed line after the tip — no new invented plot.
        whenSpeechIdle(() => {
          speak(lastSaid.content, characterId, lang, undefined, undefined, 1);
        });
      }
      done();
      return;
    }
    {
      const action = detectActionGame(text);
      if (action) {
        beginActionGame(action);
        const tagVariant =
          action === 'tag' && demoPhaseId === 'tag'
            ? demoPhaseFacetIndex('tag', lang, text)
            : 0;
        sayLocal(actionGameStartLine(action, lang, tagVariant));
        done();
        return;
      }
    }
    if (QUIT_RE.test(text) && (gameRef.current || duetRef.current || exerciseRef.current)) {
      const line = gameRef.current
        ? gameFarewellLine(lang)
        : duetRef.current
          ? duetGoodbyeLine(lang)
          : exerciseFarewellLine(exerciseRef.current!.kind, lang);
      gameRef.current = null;
      duetRef.current = null;
      exerciseRef.current = null;
      endPerformanceMusic(); // r86 — quitting the duet ends its music
      showTrack(null);
      sayLocal(line);
      done();
      return;
    }
    if (gameRef.current) {
      const res = playTurn(gameRef.current, text, lang);
      gameRef.current = res.ended ? null : res.state;
      if (res.move) triggerMove(res.move);
      sayLocal(res.line);
      done();
      return;
    }
    if (duetRef.current && !isDuetContinueCue(text)) {
      duetRef.current = null;
      endPerformanceMusic();
      showTrack(null);
    }
    if (duetRef.current) {
      // r86 — every duet line now sings over her backing track; the preserve
      // flag keeps it alive across the whole call-and-response (each line
      // re-arms the 40s window), and the last line or "quit" ends the show
      startPerformanceMusic('band', characterId, 40_000);
      const d = duetRef.current;
      const line = fitAssistantReply(d.lines[d.idx]!, lang);
      sing(line, characterId, lang);
      notifySpeaking(line);
      feedUtterance(line);
      triggerMove('sing');
      setHistory((h) => [...h, { role: 'assistant', content: line }]);
      d.idx += 1;
      if (d.idx >= d.lines.length) {
        duetRef.current = null;
        endPerformanceMusic(); // the duet is over — the band bows out
      }
      done();
      return;
    }
    // r.45 — a running trainer lesson: the next step cue. Her body demos
    // the matching move while she counts you through it, Wii Fit-style.
    if (exerciseRef.current && !isExerciseContinueCue(text, exerciseRef.current.kind)) {
      exerciseRef.current = null;
    }
    if (exerciseRef.current) {
      const ex = advanceExercise(exerciseRef.current, lang);
      exerciseRef.current = ex.state;
      triggerMove(ex.move);
      sayLocal(ex.line, ex.hints);
      done();
      return;
    }
    {
      const x = detectExercise(text);
      if (x === 'kungfu' || x === 'taichi') {
        exerciseRef.current = null;
        // A dance/sing show may still own the stage. Its perf-motion profile
        // would make playPerf swap the named martial VRMA for the show clip,
        // and its bed-stop timer would clearMove mid-form. haltClip fires the
        // stopped event synchronously, so end it BEFORE arming this move.
        endPerformanceMusic();
        showTrack(null);
        const martialVariant =
          demoPhaseId === 'kungfu' || demoPhaseId === 'taichi'
            ? demoPhaseFacetIndex(demoPhaseId, lang, text)
            : 0;
        const flow = martialFlowDemoTurn(x as MartialFlowKind, lang, martialVariant);
        triggerMove(flow.move, undefined, flow.speakMs);
        holdMove(flow.speakMs);
        // Tai chi reads calm; kung fu uses the same energetic mood as the
        // trainer routine (ROUTINES.kungfu.hints). Annotated as a plain map
        // because a union of two literal shapes is not assignable to an index
        // signature (TS2345: optional "surprise?: undefined").
        const hints: Record<string, number> = x === 'taichi'
          ? { relaxed: 0.85, joy: 0.2 }
          : { joy: 0.65, surprise: 0.1 };
        sayLocal(flow.line, hints);
        done();
        return;
      }
      if (x) {
        // r.45 — "follow the trainer": she leads a step-by-step routine,
        // demos every cue with the matching movement-library performance,
        // and the lesson runs LLM-free — instant even with a slow brain
        const exerciseVariant =
          demoPhaseId === 'yoga' || demoPhaseId === 'stretch'
            ? demoPhaseFacetIndex(demoPhaseId, lang, text)
            : 0;
        const ex = startExercise(x, lang, exerciseVariant);
        exerciseRef.current = ex.state;
        triggerMove(ex.move);
        sayLocal(ex.line, ex.hints);
        done();
        return;
      }
    }
    {
      const g = detectGame(text);
      if (g && g !== 'stop') {
        const { line, state } = startGame(g, lang);
        gameRef.current = state;
        sayLocal(line);
        done();
        return;
      }
    }
    if (DUET_TRIGGER.test(text)) {
      const duetIdx = demoPhaseId === 'duet'
        ? demoPhaseFacetIndex('duet', lang, text)
        : laughCountRef.current;
      duetRef.current = { lines: pickDuet(lang, duetIdx), idx: 0 };
      triggerMove('sing');
      startPerformanceMusic('band', characterId, 40_000); // r86 — the duet has a band from the first beat
      sayLocal(duetInviteLine(lang, duetIdx));
      done();
      return;
    }
    {
      const profileTurn = serveAdultProfileTurn({ text, lang, characterId, demoPhaseId });
      if (profileTurn) {
        sayLocal(profileTurn.line, profileTurn.hints);
        done();
        return;
      }
      const bookLine = serveBookRecommendationTurn(text, lang, libraryTellCountRef.current);
      if (bookLine) {
        libraryTellCountRef.current += 1;
        sayLocal(bookLine, { joy: 0.42, contentment: 0.4 });
        done();
        return;
      }
    }
    {
      const localLib = serveLocalLibraryTurn({
        text,
        lang,
        demoPhaseId,
        rotationIndex: libraryTellCountRef.current,
        fromChip: !!demoPhaseId,
      });
      if (localLib) {
        libraryTellCountRef.current += 1;
        lastTopicalContentAtRef.current = Date.now();
        idleAutoAfterUserRef.current = true;
        if (localLib.move) triggerMove(localLib.move);
        sayLocal(localLib.line, localLib.hints);
        done();
        return;
      }
    }
    if (wantsStoryTurn(text, { storySession: !!loadStorySession() }) && !loadStorySession()) {
      void warmClassicFairyTaleCache();
      const n = demoPhaseId === 'story'
        ? demoPhaseFacetIndex('story', lang, text)
        : storyTellCountRef.current++;
      const tale = pickClassicFairyTaleForIntent(lang, n, text, resolvedClassicFairyTales());
      sayLocal(
        formatTaleForSpeech(tale, lang),
        { ...STORY_SPEECH_HINTS },
        undefined,
        { rateBias: STORY_SPEECH_RATE_BIAS },
      );
      done();
      return;
    }
    // Music ask UX: generic play → random autoplay + name/genre intro.
    // Selection chips only when the user explicitly asks to choose / list.
    {
      const ask = resolveMusicAsk(text);
      // J-022 Phase A: a music / song / dance ask routes to streaming search
      // (never local CORS audio or motion), before the select/random branches.
      if (planMusicPhase(musicPhaseRef.current, ask.kind).route === 'stream') {
        routeStreamingMusic(text, {
          kind: ask.kind,
          openTab: true,
          fallback: ask.style ?? null,
        });
        done();
        return;
      }
      if (ask.mode === 'select') {
        const options = listMusicPickOptions({
          kind: ask.kind,
          style: ask.style,
          gender: characterGender,
          seed: randomMusicSeed(),
          count: 3,
        });
        setMusicPicks(options);
        const line = musicSelectOfferLine(lang, options);
        // sayLocal appends the assistant bubble + speaks the menu.
        sayLocal(line, { joy: 0.62 });
        done();
        return;
      }
      // Random music / sing / dance: name + play the library clip once.
      // Never fall through to the LLM (that stacked "Soave · soft ballad"
      // with a 月光光 bank ditty on 唱首歌俾我聽).
      if (ask.mode === 'random' && (ask.kind === 'music' || ask.kind === 'song' || ask.kind === 'dance')) {
        setMusicPicks(null);
        perfCountRef.current += 1;
        // J-133: a chat ask is a music request like a rail tap, so a bed that
        // cannot start must surface the same visible reason (rule 24).
        musicRailTapAtRef.current = Date.now();
        pendingMusicFallbackRef.current = null;
        dispatchMusicRailNotice({ type: 'clear' });
        // Owner policy for the OPTIONAL API-search lane (admin breaker).
        // GitHub Pages has no NEXT_PUBLIC_AMOJI_API, so `searchGateConfigured()`
        // is false and this whole block is skipped: no fetch, no budget write,
        // no timer, no delay — the published demo behaves exactly as before.
        if (searchGateConfigured()) {
          const gate = await beginSearch(text, {
            lang,
            speak: (line) => sayLocal(line, { joy: 0.5 }),
          });
          // `soft` already spoke the long line and waited `delayMs` inside
          // beginSearch. `hard`/`refused` return lane 'curated': no API search
          // is attempted and the curated keyless pick below plays — a silent
          // fallback, never an error banner.
          // TODO(provider): when #574 lands, `gate.tracks` feeds beginShow.
          if (gate.lane === 'curated') {
            // Curated list only. Nothing else to do here.
          }
        }
        const priorUser = [...history].reverse().find((m) => m.role === 'user')?.content;
        const styleForBed = ask.style ?? musicAskStyleWithContext(text, priorUser);
        const showKind = musicAskShowKind(ask.kind);
        // J-133: 唱第二首歌 with only ONE recording for her voice. Replaying it
        // would be the same refusal in a quieter form, and borrowing the other
        // gender's clip would put a man's voice in her mouth (Bible rule 3).
        // She sings a different original ditty live, in her own voice, instead.
        if (
          ask.kind === 'song'
          && songRotationExhausted({
            gender: characterGender,
            previousId: lastSongClipIdRef.current,
            played: playedSongClipIdsRef.current,
          })
        ) {
          const ditty = nextSingDitty(characterId, lang);
          const sung = fitAssistantReply(ditty.lyrics.join(' '), lang);
          musicRailTapAtRef.current = 0;
          startPerformanceMusic('band', characterId, 24_000);
          sayLocal(ditty.line, { joy: 0.62 });
          sing(sung, characterId, lang);
          notifySpeaking(sung);
          feedUtterance(sung);
          startLiveSingShow(24_000);
          setHistory((h) => [...h, { role: 'assistant', content: sung }]);
          done();
          return;
        }
        // J-133: 「唱第二首歌」 / 「sing a second song」 asks for the NEXT song, so
        // the pick rotates instead of being reseeded at random. `nextSongPick`
        // never returns the clip that just played; the seed rotation below does
        // the same for streamed beds.
        const songPick = ask.kind === 'song'
          ? nextSongPick({ gender: characterGender, previousId: lastSongClipIdRef.current, seed: 0 })
          : null;
        if (!songPick && ask.kind === 'song') {
          // Nothing playable at all. Name the player, never her ability
          // (rule 34): she can sing, this track/player could not start.
          musicRailTapAtRef.current = 0;
          sayLocal(musicAskCannotPlayLine(lang), { sadness: 0.2 });
          done();
          return;
        }
        if (songPick?.clipId) {
          lastSongClipIdRef.current = songPick.clipId;
          playedSongClipIdsRef.current.add(songPick.clipId);
        }
        beginShow(
          showKind,
          18_000,
          undefined,
          nextMusicAskSeed(ask.kind),
          ask.kind === 'music',
          styleForBed,
          undefined,
          songPick
            ? { clipId: songPick.clipId, title: songPick.title, genre: songPick.genre, immediate: true, textIntro: true }
            : ask.kind === 'music'
              ? { listenFocus: true, immediate: true, textIntro: true }
              : { immediate: true, textIntro: true },
          musicAskListenOnly(ask.kind, ask),
          undefined,
          // J-230 (owner 2026-12-29): 播歌 / 聽歌 → his owner-selected dance
          // moves; 唱首歌 → Sing; 跳隻舞 → his dance clip. Explicit "just
          // listen / no dancing" still keeps listenOnly = true (static).
          ask.kind === 'song' ? 'sing' : ask.kind === 'dance' ? 'dance' : 'listen',
        );
        done();
        return;
      }
    }
    // r.48 — she offered you a performance a moment ago and you said yes:
    // the show starts RIGHT NOW, no brain needed — her signature song sung
    // live on the melodic contour, or a full dance number, both over an
    // original WebAudio theme composed for her personality
    if (pendingOfferRef.current && SHOWCASE_YES_RE.test(text)) {
      const kind = pendingOfferRef.current;
      pendingOfferRef.current = null;
      perfCountRef.current += 1;
      applyContentMood({ joy: 0.85 });
      if (kind === 'weather') {
        const ask = lang === 'ja' ? '今日の天気は？' : lang === 'zh' ? '今天天氣怎麼樣？' : lang === 'yue' ? '今日天氣點呀？' : "what's the weather here?";
        void clientLiveContext(ask, lang).then((live) => {
          if (turnGen !== sendGenRef.current) return;
          sayLocal(live.spoken || SHOWCASE_START[lang].weather);
        });
        done();
        return;
      }
      if (kind === 'news') {
        const ask = lang === 'ja' ? '最新のニュースは？' : lang === 'zh' ? '今天有什麼新聞？' : lang === 'yue' ? '今日有咩新聞？' : "what's the latest news?";
        void clientLiveContext(ask, lang).then((live) => {
          if (turnGen !== sendGenRef.current) return;
          const line = live.spoken?.trim() || SHOWCASE_START[lang].news;
          // One news read per fact line — a re-dispatch must not repeat it.
          if (claimFactLineOnce(live.newsKey || line)) sayLocal(line);
        });
        done();
        return;
      }
      if (kind === 'story') {
        // Local classic fairy-tale bank — no LLM wait / empty network.
        void warmClassicFairyTaleCache();
        const n = storyTellCountRef.current++;
        const tale = pickClassicFairyTaleForIntent(lang, n, '', resolvedClassicFairyTales());
        sayLocal(
          formatTaleForSpeech(tale, lang),
          { ...STORY_SPEECH_HINTS },
          undefined,
          { rateBias: STORY_SPEECH_RATE_BIAS },
        );
        done();
        return;
      }
      if (kind === 'music') {
        // J-022 Phase A: an accepted music offer routes to streaming search
        // and keeps the character still instead of starting a local CORS bed.
        if (planMusicPhase(musicPhaseRef.current, 'music').route === 'stream') {
          routeStreamingMusic('music', { kind: 'music', openTab: true });
          done();
          return;
        }
        // J-229: a typed "yes" is a gesture — start the bed inside it.
        // J-230: a "listen music" show plays music and DANCES with his picks
        // (listenOnly = false).
        beginShow('dance', 18_000, undefined, perfCountRef.current, true, undefined, undefined, { listenFocus: true, immediate: true, textIntro: true }, false, undefined, 'listen');
        done();
        return;
      }
      // Body waits for library-clip playing via beginShow — do not triggerMove here.
      // Intro names the piece; skip generic SHOWCASE_START / bank ditties so
      // we don't double-talk or paste 月光光 under a different clip title.
      beginShow(
        kind === 'song' ? 'song' : 'dance',
        12_000,
        undefined,
        perfCountRef.current,
        false,
        undefined,
        undefined,
        { immediate: true, textIntro: true },
        false,
        undefined,
        kind === 'song' ? 'sing' : 'dance',
      );
      done();
      return;
    }
    pendingOfferRef.current = null; // any other answer lets the offer lapse
    // felt-mood reaction: she reacts to how YOU feel the instant you say it —
    // "I'm so tired" softens her face and the mic orb before her reply even
    // starts generating, and the felt mood stays as a floor under whatever
    // hints her reply later layers on top. Amplifiers (超開心 / 勁? / very
    // tired / ???嬉??) scale how strongly she wears it — plain moods stay
    // gentle.
    const felt = feltMood(text);
    lastFeltRef.current = felt?.mood;
    const feltHints = moodToHints(felt?.mood, felt?.intensity);
    if (feltHints) applyContentMood(feltHints);
    const plan = planStatus();
    if (!plan.chatAllowed) {
      const line = quotaExceededCopy(lang);
      // sayLocal already appends history — do not setHistory again.
      sayLocal(line, { sadness: 0.2 });
      done();
      return;
    }
    if (plan.plan === 'free') consumeChatTurn();
    // Sing / dance: name + arm the bed while she thinks; body waits for
    // library-clip `playing` (beginShow → performance-session). Do not
    // triggerMove on press — that was dance-too-soon on typed/chip asks.
    const requested = detectMove(text);
    const performanceShowTurn = requested === 'sing' || requested === 'dance';
    // Sing/dance random autoplay (select already returned above).
    // Local CC0 clips + Mixkit style streams when the user names a genre.
    if (performanceShowTurn) {
      setMusicPicks(null);
      applyContentMood({ joy: requested === 'sing' ? 0.88 : 0.72 });
      const ask = resolveMusicAsk(text);
      // J-022 Phase A: sing/dance requests that slip past the fast path still
      // follow the streaming route — no local CORS bed and no body motion.
      if (planMusicPhase(musicPhaseRef.current, requested === 'sing' ? 'song' : 'dance').route === 'stream') {
        routeStreamingMusic(text, {
          kind: requested === 'sing' ? 'song' : 'dance',
          openTab: true,
          fallback: ask.style ?? null,
        });
        done();
        return;
      }
      const style = ask.style ?? detectMusicStyle(text);
      beginShow(
        requested === 'sing' ? 'song' : 'dance',
        18_000,
        felt?.mood,
        randomMusicSeed(),
        false,
        style,
        undefined,
        // J-229: the asked sing/dance is a gesture — start sound inside it.
        { immediate: true, textIntro: true },
        false,
        undefined,
        requested === 'sing' ? 'sing' : 'dance',
      );
      done();
      return;
    }
    setThinkingPose(true);
    // Background sound stays steady (or off — it is off by default); the
    // loading phase never holds / releases the ambient bed, so it cannot
    // flicker on and off while the turn waits.
    // New waiting phase (2026-12-09): if the reply takes a while, she may say
    // one short "one moment" line — never the old 「um…」 cue. A short wait is
    // silence, and the real reply cuts it the instant it starts streaming.
    //
    // The bank must name the RIGHT action: the owner's own examples are all
    // search-flavoured because the long waits are a web lookup plus the model.
    // A fetching turn says "let me look that up"; only pure generation says
    // "let me think". `planTools` is the same pure plan that decides the
    // fetch below, so the words and the work cannot disagree.
    const priorUser = [...history].reverse().find((m) => m.role === 'user')?.content;
    const waitPlan = planTools(text, priorUser);
    const waitAction: 'search' | 'think' = waitPlan.searchQuery || waitPlan.news ? 'search' : 'think';
    // J-099: the clock for the on-screen phase line starts with the wait.
    waitSinceRef.current = Date.now();
    waitActionRef.current = waitAction;
    waitSeqRef.current += 1;
    setWaitPhaseLabel('');
    // J-211: the one loading bar stays mounted from here until the first real
    // voiced clause (or the reply settling) — no loading words in the box.
    showWaitBar();
    // J-222 — one AbortController owns every in-flight request for this turn,
    // so the 12 s watchdog can cancel the lane race / server fetch at once.
    const turnAbort = typeof AbortController !== 'undefined' ? new AbortController() : null;
    turnAbortRef.current = turnAbort;
    // J-235 — interim role reply state (FAST temporary / MID reply) and the
    // interruption hook that cancels every in-flight role request at once.
    let interim: { role: ReplyRoleId; content: string; rowId: string } | null = null;
    let roleInterrupted = false;
    const cancelRoleTurn = () => {
      roleInterrupted = true;
      try { turnAbort?.abort(); } catch { /* ignore */ }
    };
    cancelRoleTurnRef.current = cancelRoleTurn;
    // One reply = one voice (owner 2026-11-26 + 2026-12-18): wait filler and
    // streamed chunks share the same SpeechUtterance pin.
    const replyUtterance = beginSpeechUtterance(lang);
    // Capture the selected voice NOW so waiting lines cannot re-pick later.
    const turnVoicePin = captureSpeechUtterancePin(replyUtterance, characterId);
    startWaitingPhase({
      lang,
      characterId,
      action: waitAction,
      voicePin: turnVoicePin,
    });
    // J-233 (owner 2026-12-30): "The loading phase should use pre record or
    // use TTS direct read without llm." J-232's role-LLM waiting calls are
    // removed — no filler LLM request is sent during the wait. Waiting speech
    // is the fixed localized bank: pre-recorded MP3 clip when its baked
    // speaker matches the locked voice, otherwise direct fixed TTS in her
    // locked voice; both are cut the instant the real answer arrives.
    pushAutoIdle('', undefined, true);
    // Spoken wait is startWaitingPhase (?2 s). Old um… path stays off.
    stopThinkingSound();
    // r.47 — ONE transient placeholder bubble carries the whole wait. It
    // starts as '…'. The first stream token takes the bubble over, and the
    // final reply commits in its place.
    setHistory((h) => [...h, { role: 'assistant', content: '…' }]);
    transientRef.current = true;
    // learn from the user's words, then inject what she remembers into her prompt
    onMemCountRef.current?.(memorySummaryCount(rememberExchange(text)));
    // r125 — pass the user's words so OLD on-topic memories surface too
    const memoryBuilt = buildMemoryBlock(lang, undefined, text);
    const memory = memoryBuilt?.block;
    // one exit path for every outcome: the final reply (or the failure note)
    // takes the placeholder's place instead of stacking a second bubble
    const commitReply = (rawContent: string, opts?: { voiced?: boolean; instantFull?: boolean; replaceRowId?: string }) => {
      if (turnGen !== sendGenRef.current) return;
      // A real reply (or the timeout line) ends the reply-wait ceiling.
      clearReplyWatchdog();
      // J-198 / Rule 49 final seam: the bubble/history can never contain a
      // commercial-song offer, whichever lane produced rawContent.
      const safeContent = guardCommercialSongReply(fitAssistantReply(rawContent, lang), { lang, characterId });
      const content = keepSelectedCharacterName(safeContent, characterSpeechName ?? characterName);
      stopMusic(); // r.48 — the show ends the moment her real reply lands
      // r86 — a live sing/duet/piano performance survives this stopMusic()
      // (the performance layer preserves it); a plain dance bed still ends
      const replace = transientRef.current;
      transientRef.current = false;
      setStreamDraft('');
      if (content.trim()) {
        // The speech queue is responsible for this text now: the opening
        // clause is painted from here until a tier's caption takes over.
        speechSourceRef.current = content;
        setSpeechSource(content);
      }
      const rowId = newMessageId('assistant');
      const voiced = opts?.voiced !== false && content.trim().length > 0;
      // History shows talking only — no per-turn "memories used" strip.
      // J-211: the row gets a stable id; while it owns the voice, ChatHistoryRows
      // paints only announced clauses for this exact id (full body withheld
      // through caption gaps), then settles to final lines when speech stops.
      setHistory((h) => {
        // J-235: the final role answer replaces the interim fast/mid row in
        // place — one bubble per turn, never a stacked duplicate.
        const replaceId = opts?.replaceRowId;
        if (replaceId) {
          const idx = h.findIndex((row) => row.id === replaceId);
          if (idx >= 0) {
            return [...h.slice(0, idx), { id: rowId, role: 'assistant', content }, ...h.slice(idx + 1)];
          }
        }
        const tail = h[h.length - 1];
        if (replace && tail?.role === 'assistant') {
          return [...h.slice(0, -1), { id: rowId, role: 'assistant', content }];
        }
        return [...h, { id: rowId, role: 'assistant', content }];
      });
      if (voiced) {
        beginVoiceSync(rowId, Boolean(opts?.instantFull));
        whenSpeechIdle(() => finishVoiceSync(rowId));
      }
      // J-111 — a streamed first sentence can finish before this reply row
      // exists. Attempt the seal again once the commit has rendered (the
      // remainder's own clear will retry if it is still being spoken).
      if (captionSealAccRef.current.length) {
        setTimeout(() => flushCaptionSealRef.current(), 0);
      }
    };
    // r70 — persona + adaptive block (scene + warmth calibration)
    const personaForBrain = fullPersona();
    // Weather, local news, and web lookups run before either brain so the
    // reply can use live facts. Ordinary chat plans no tools and returns
    // immediately, without a location prompt.
    let world = '';
    let worldSpoken = '';
    let worldNewsKey = '';
    let answered = false;
    /**
     * J-222 — voice + commit the honest failure line once. Used by the 12 s
     * watchdog and by the final fallback when a turn ends without an answer.
     * It bypasses speakReply's content-motion plan so a timed-out "sing" ask
     * can never turn the timeout notice into a performance.
     */
    const speakFailureLine = (line: string) => {
      feedUtterance(line);
      notifySpeaking(line);
      speak(
        line,
        characterId,
        lang,
        undefined,
        undefined,
        felt?.intensity,
        0,
        withUtterance({ resumable: true, emotionExpress: false }, replyUtterance),
      );
      pushAutoIdle(line);
      // Show the whole failure line immediately; TTS may lag or stall, but the
      // "not working / ask again" message must never stay hidden behind it.
      commitReply(line, { instantFull: true });
      // A failure line is not a pending answer: retire the wait bar at once so
      // a slow TTS fetch can never leave "loading" on screen past the ceiling.
      hideWaitBar();
    };
    /**
     * J-222 — hard 12 s reply ceiling. Measured from the moment the wait bar
     * appeared (including live-context lookup), not just the LLM call. At 12 s
     * we stop the loading phase, hide the bar, cancel in-flight requests, and
     * say "not working — ask again or ask a new question" in her own voice.
     */
    /**
     * J-235 — an interim fast/mid reply already spoke, so a timeout/failure
     * keeps it as the answer: retire the wait bar, remember the turn, stop the
     * pipeline, and never speak a failure line over the answer the owner heard.
     */
    const settleInterimAsAnswer = (): boolean => {
      const settled = interim;
      if (!settled) return false;
      hideWaitBar();
      endWaitingPhase('answer');
      setThinkingPose(false);
      setStreamDraft('');
      noteTurn(text, settled.content);
      onMemCountRef.current?.(memorySummaryCount());
      pushAutoIdle(settled.content, undefined, undefined, text);
      try { turnAbort?.abort(); } catch { /* ignore */ }
      turnAbortRef.current = null;
      if (cancelRoleTurnRef.current === cancelRoleTurn) cancelRoleTurnRef.current = null;
      sendGenRef.current += 1;
      busyRef.current = false;
      setBusy(false);
      lastActivityRef.current = Date.now();
      flushVoiceTurnQueue();
      return true;
    };
    const armReplyWatchdog = () => {
      clearReplyWatchdog();
      const startedAt = waitSinceRef.current || Date.now();
      const remaining = Math.max(0, REPLY_TIMEOUT_MS - (Date.now() - startedAt));
      replyTimeoutRef.current = setTimeout(() => {
        replyTimeoutRef.current = null;
        if (turnGen !== sendGenRef.current || answered) return;
        answered = true;
        // J-235: if FAST/MID already answered out loud, that IS the reply.
        if (settleInterimAsAnswer()) return;
        try { turnAbort?.abort(); } catch { /* ignore */ }
        stopThinkingSound();
        endWaitingPhase('answer');
        setThinkingPose(false);
        setStreamDraft('');
        transientRef.current = false;
        // Commit before bumping the generation (commitReply checks it); the
        // bump makes every late lane/live/server result from this turn a no-op.
        speakFailureLine(replyTimeoutLine(lang));
        sendGenRef.current += 1;
        hideWaitBar();
        busyRef.current = false;
        setBusy(false);
        lastActivityRef.current = Date.now();
        flushVoiceTurnQueue();
      }, remaining);
    };
    armReplyWatchdog();
    /**
     * J-235 — play an interim FAST (temporary) or MID reply while DEEP runs.
     *  · real answer via the fast/mid LLM (never waiting-phase chatter);
     *  · spoken in the SAME locked voice (`replyUtterance` pin, J-213);
     *  · upgrades cut the previous interim sentence cleanly (`stopSpeaking`)
     *    and replace the single history row in place (no duplicate caption);
     *  · duplicates are never spoken twice, and a final reply replaces this
     *    row through `commitReply(..., { replaceRowId })`.
     */
    const applyRoleStage = (stage: ReplyRoleStage) => {
      if (turnGen !== sendGenRef.current || roleInterrupted) return;
      if (stage.final) return; // final answer is committed/settled by browserLane
      if (stage.role !== 'fast' && stage.role !== 'mid') return;
      const safeContent = guardCommercialSongReply(
        fitAssistantReply(stage.reply ?? '', lang),
        { lang, characterId },
      );
      const content = keepSelectedCharacterName(safeContent, characterSpeechName ?? characterName);
      if (!content.trim()) return;
      if (interim && roleReplyDuplicate(interim.content, content)) {
        interim = { ...interim, role: stage.role };
        return;
      }
      const replaceRowId = interim?.rowId;
      if (interim && (isSpeaking() || speechPending())) {
        // Cut the superseded interim speech cleanly — never talk over it.
        stopSpeaking();
      }
      const rowId = newMessageId('assistant');
      interim = { role: stage.role, content, rowId };
      transientRef.current = false;
      hideWaitBar();
      endWaitingPhase('answer');
      setThinkingPose(false);
      setStreamDraft('');
      speechSourceRef.current = content;
      setSpeechSource(content);
      setHistory((h) => {
        const row = { id: rowId, role: 'assistant' as const, content };
        if (replaceRowId) {
          const idx = h.findIndex((m) => m.id === replaceRowId);
          if (idx >= 0) return [...h.slice(0, idx), row, ...h.slice(idx + 1)];
        }
        const tail = h[h.length - 1];
        if (tail && tail.role === 'assistant' && tail.content === '…') {
          return [...h.slice(0, -1), row];
        }
        return [...h, row];
      });
      captionSealAccRef.current = [];
      captionHistoryRef.current = [];
      beginVoiceSync(rowId);
      whenSpeechIdle(() => finishVoiceSync(rowId));
      feedUtterance(content);
      speakReply(
        text,
        content,
        stage.emotionHints ?? undefined,
        felt?.intensity,
        felt?.mood,
        undefined,
        replyUtterance,
      );
    };
    /**
     * One story, one speak. Every lane that is about to read the live story
     * claims it first, so a chip tap / re-render / second lane cannot say the
     * same tell again. Returns false when this lane must stay silent.
     */
    const claimLiveStory = (): boolean => {
      if (!worldNewsKey) return true;
      if (claimFactLineOnce(worldNewsKey)) return true;
      setHistory((h) => {
        const tail = h[h.length - 1];
        return tail?.role === 'assistant' && tail.content === '…' ? h.slice(0, -1) : h;
      });
      transientRef.current = false;
      answered = true;
      return false;
    };
    let livePlan = planTools(text, priorUser);
    // J-212: plain chat has no live work — do not await live-context at all;
    // go straight to the FAST/DEEP LLM lanes.
    if (planNeedsLiveContext(livePlan)) {
      try {
        const live = await clientLiveContext(text, lang, priorUser);
        // J-199: a newer ask may have superseded this turn while live facts
        // loaded (slow GPS/weather). Never let its late answer speak or commit.
        if (turnGen !== sendGenRef.current) return;
        world = live.prompt;
        worldSpoken = live.spoken;
        // J-217: a web-lookup-only turn is answered by the LLM from the fetched
        // facts. The deterministic `spoken` value there is the internal
        // web-summary failure disclaimer — never show or speak it.
        if (isSearchOnlyWorld(world)) worldSpoken = '';
        worldNewsKey = live.newsKey ?? '';
        if (contentContinuation && (contTurn.started || contTurn.continuing)) {
          const refined = extractContentTopic(text, world);
          if (refined && refined !== 'this topic') {
            contentContinuation = { ...contentContinuation, topic: refined };
            saveContentContinuationSession(contentContinuation);
          }
        }
        livePlan = planTools(text, priorUser);
        // Owner 2026-12-08 (Rule 2): ONLY weather is safe to speak from the
        // deterministic facts line. A news item is feed text and must go through
        // the model's own summary, so news turns always reach `clientChat`.
        if (
          (isLiveFactsOnlyTurn(livePlan, worldSpoken) && !livePlan.news)
          || (livePlan.news && worldSpoken.trim())
        ) {
          stopThinkingSound();
          endWaitingPhase('answer');
          // Weather/news fact reads stay finished statements — no withQuestion fishing.
          const rawLine = scrubLiveFactsSpoken(stripOfftopicAbilityTack(worldSpoken, text));
          const line = livePlan.news ? newsSpokenHonestTell(lang, rawLine) : rawLine;
          if (!line.trim()) {
            answered = false;
          } else if (livePlan.news && !claimFactLineOnce(worldNewsKey || line)) {
            // Owner 2026-11-26 (third report): the same news read was dispatched
            // twice for one fact turn. The first dispatch owns the line; a second
            // one is dropped here and only clears the wait placeholder, so the
            // story can never be spoken twice and history never shows it twice.
            setHistory((h) => {
              const tail = h[h.length - 1];
              return tail?.role === 'assistant' && tail.content === '…' ? h.slice(0, -1) : h;
            });
            transientRef.current = false;
            answered = true;
          } else {
            noteTurn(text, line);
            onMemCountRef.current?.(memorySummaryCount());
            feedUtterance(line);
            if (feltHints) applyContentMood(feltHints);
            notifySpeaking(line);
            speak(line, characterId, lang, feltHints, undefined, felt?.intensity, 0, { resumable: true, emotionExpress: true });
            pushAutoIdle(line, feltHints, undefined, text);
            commitReply(line);
            answered = true;
          }
        }
      } catch { /* live lookup is best-effort — she still answers */ }
    }
    // J-211 — streaming first-sentence TTS is intentionally OFF for replies.
    // The old path spoke a speculative first sentence from a partial stream
    // before the reply was finalized; client-chat can still retry/scrub/cap the
    // final text, so what he heard and saw could be cut and replaced ("reload
    // the reply message many times"). The final reply is now spoken once, in
    // the same form that is committed to history; the continuous pre-recorded
    // loading phase bridges the wait instead. `speechLeadDiverged` /
    // `speechTailAfterLead` remain in speakReply for resumed/cut leads.
    // r126 — browser-direct lane (static hosting / dead server): streams the
    // free keyless LLM straight from the browser. One shared closure so the
    // "server just failed" path and the "no server this session" path run
    // exactly the same code.
    const browserLane = async (): Promise<void> => {
      try {
        // stream the reply live into the placeholder bubble — first tokens
        // show up immediately instead of after the whole generation finishes
        const r = await clientChat(turnMessages, {
          language: lang,
          persona: personaForBrain,
          memory,
          world,
          worldSpoken,
          storySession: !!loadStorySession(),
          contentContinuation,
          characterId,
          demoPhaseId: demoPhaseId ?? undefined,
          signal: turnAbort?.signal,
          onPartial: (partial) => {
            // J-199: drop stream chunks from a superseded turn.
            if (turnGen !== sendGenRef.current) return;
            // r.47 — the real stream is painting now: the wait cue stands down
            stopThinkingSound();
            // The answer is here. Cut the waiting line mid-word if it is
            // still talking; the streamed first sentence below must never
            // queue behind a filler.
            endWaitingPhase('answer');
            // hide a half-typed [emotion:{...}] tag so it never flashes on screen
            const draftText = partial
              .replace(/\[emotion:[^\]]*$/, '')
              .replace(/\[emotion:\{[^}]*\}\]/, '');
            // J-198 / Rule 49: a streaming commercial-song promise is dropped
            // (not spoken/painted); the final guarded refusal lands once.
            const clean = isCommercialSongOffer(draftText)
              ? ''
              : guardCommercialSongReply(draftText, { lang, characterId });
            // J-211 — partial stream is never painted or spoken: only the
            // final committed reply (with its exact voiced clauses) reaches the
            // chat box. The draft state is kept only for scroll-follow.
            const paintNow = Date.now();
            if (clean && paintNow - streamPaintAtRef.current < 120) return;
            streamPaintAtRef.current = paintNow;
            setStreamDraft(clean || '');
          },
          // J-235: three-role pipeline (FAST temporary → MID → DEEP final);
          // interim stages are spoken through applyRoleStage above.
          rolePipeline: true,
          onRoleReply: applyRoleStage,
        });
        // J-199: this turn is stale — its text must never speak or commit.
        if (turnGen !== sendGenRef.current) return;
        // J-222: a failed/timed-out turn ends the loading phase here and says
        // the honest failure line once — never run it through speakReply's
        // content-motion plan, and never leave the loading bar waiting on TTS.
        if (r.failed) {
          // J-235: FAST/MID already answered out loud — keep that answer,
          // never replace it with a timeout/failure line.
          if (interim) {
            answered = true;
            hideWaitBar();
            noteTurn(text, interim.content);
            onMemCountRef.current?.(memorySummaryCount());
            pushAutoIdle(interim.content, undefined, undefined, text);
            return;
          }
          if (roleInterrupted) {
            // J-235 / J-234: the user barged in or stopped before any role
            // answered — drop the placeholder silently, never speak a failure
            // line over the interruption.
            setHistory((h) => {
              const tail = h[h.length - 1];
              return tail && tail.role === 'assistant' && tail.content === '…' ? h.slice(0, -1) : h;
            });
            transientRef.current = false;
            hideWaitBar();
            endWaitingPhase('answer');
            setThinkingPose(false);
            answered = true;
            return;
          }
          const failedLine = r.failed === 'timeout'
            ? replyTimeoutLine(lang)
            : (r.reply.trim() || replyTimeoutLine(lang));
          speakFailureLine(failedLine);
          answered = true;
          return;
        }
        // Motion + face from chat content only — ignore LLM emotionHints.
        // Rule 2 (owner 2026-12-08): a news `worldSpoken` is feed text, never
        // a substitute for her summary. Weather facts stay deterministic.
        const newsFactTurn = Boolean(livePlan.news && worldSpoken.trim());
        const factsTurn = isLiveFactsOnlyTurn(livePlan, worldSpoken) || Boolean(worldSpoken.trim());
        const rawStreamed = stripOfftopicAbilityTack(r.reply, text);
        let cleanedReply = newsFactTurn
          ? scrubCompanionSpoken(rawStreamed) || newsSummaryFailedLine(lang)
          : factsTurn && worldSpoken.trim()
            ? scrubLiveFactsSpoken(rawStreamed || worldSpoken)
            : scrubCompanionSpoken(rawStreamed);
        if (!cleanedReply.trim() && worldSpoken.trim() && !newsFactTurn) {
          cleanedReply = scrubLiveFactsSpoken(worldSpoken);
        }
        cleanedReply = guardCommercialSongReply(cleanedReply, { lang, characterId });
        if (!cleanedReply.trim()) {
          // J-228: an empty cleaned reply is a FAILED turn, not an answer.
          // Setting `answered` here made the finally block retire the row
          // silently — "no reply at all, just stays still". Leave the
          // placeholder and `answered` false so the final fallback speaks the
          // honest not-working line and re-asks him (J-222).
          return;
        }
        const contentPlan = resolveContentMotion({
          userText: text,
          assistantText: cleanedReply,
          characterId,
        });
        if (contentPlan.moodHints) applyContentMood(contentPlan.moodHints);
        const currentInterim = interim;
        const interimRowId = currentInterim?.rowId;
        const interimDuplicate = Boolean(
          currentInterim && roleReplyDuplicate(currentInterim.content, cleanedReply),
        );
        if (interimDuplicate && currentInterim) {
          // J-235: final answer is the same text as the interim already
          // spoken — settle the row in place, never repeat speech/captions.
          noteTurn(text, currentInterim.content, contentPlan.moodHints);
          onMemCountRef.current?.(memorySummaryCount());
          if (!claimLiveStory()) return;
          pushAutoIdle(currentInterim.content, undefined, undefined, text);
          hideWaitBar();
          answered = true;
          return;
        }
        if (currentInterim) {
          // J-235: cut interim speech BEFORE speaking the final answer — no
          // talking over it; same locked voice pin; commitReply replaces the
          // single history row in place (no duplicate bubble).
          if (isSpeaking() || speechPending()) stopSpeaking();
          captionSealAccRef.current = [];
          captionHistoryRef.current = [];
        }
        // r.30 — the streaming path remembers the turn too (both paths learn)
        noteTurn(text, cleanedReply, contentPlan.moodHints);
        onMemCountRef.current?.(memorySummaryCount());
        feedUtterance(cleanedReply);
        if (!claimLiveStory()) return;
        const spoken = speakReply(
          text,
          cleanedReply,
          contentPlan.moodHints,
          felt?.intensity,
          felt?.mood,
          undefined,
          replyUtterance,
        );
        pushAutoIdle(cleanedReply, undefined, undefined, text);
        commitReply(spoken, interimRowId ? { replaceRowId: interimRowId } : undefined);
        answered = true;
      } catch {
        if (turnGen !== sendGenRef.current) return;
        // drop the placeholder only if nothing ever streamed; partial text stays
        setHistory((h) => {
          const tail = h[h.length - 1];
          return tail && tail.role === 'assistant' && tail.content === '…' ? h.slice(0, -1) : h;
        });
      }
    };

    const commitServer = (data: { reply?: string; emotionHints?: Record<string, number> }) => {
      if (turnGen !== sendGenRef.current) return;
      // Body/face from chat content — server emotionHints are not applied to motion.
      // Never speak a history-resume ask even if the production lane invents one.
      const newsFactTurn = Boolean(livePlan.news && worldSpoken.trim());
      const factsTurn = isLiveFactsOnlyTurn(livePlan, worldSpoken) || Boolean(worldSpoken.trim());
      const rawReply = stripOfftopicAbilityTack(data.reply || '…', text);
      let reply = newsFactTurn
        ? scrubCompanionSpoken(rawReply === '…' ? '' : rawReply) || newsSummaryFailedLine(lang)
        : factsTurn && worldSpoken.trim()
          ? scrubLiveFactsSpoken(rawReply === '…' ? worldSpoken : (rawReply || worldSpoken))
          : scrubCompanionSpoken(rawReply);
      if (!reply.trim() && worldSpoken.trim() && !newsFactTurn) reply = scrubLiveFactsSpoken(worldSpoken);
      reply = guardCommercialSongReply(reply, { lang, characterId });
      if (!reply.trim()) {
        // J-228: empty reply = failed turn; let finally speak the failure line
        // instead of silently dropping the placeholder ("stays still").
        return;
      }
      const contentPlan = resolveContentMotion({ userText: text, assistantText: reply, characterId });
      if (contentPlan.moodHints) applyContentMood(contentPlan.moodHints);
      // r.30 — remember the completed turn (thread stored quietly; never volunteer resume)
      noteTurn(text, reply, contentPlan.moodHints);
      onMemCountRef.current?.(memorySummaryCount());
      feedUtterance(reply);
      if (!claimLiveStory()) return;
      const spoken = speakReply(text, reply, contentPlan.moodHints, felt?.intensity, felt?.mood, undefined, replyUtterance);
      pushAutoIdle(reply, undefined, undefined, text);
      commitReply(spoken);
      answered = true;
    };
    try {
      if (!answered) {
        const payload = { message: text, history, persona: personaForBrain, memory, language: lang, world, worldSpoken, characterId };
        // Set only on a Node host. GitHub Pages leaves this empty, so the
        // static demo still uses /api/chat (absent) and then the browser lane.
        const produced = await productionChat(payload, turnAbort?.signal);
        if (turnGen !== sendGenRef.current) return;
        if (produced) {
          commitServer(produced);
        } else if (shouldSkipApiProbeNow()) {
          // r126 / J-211 — a static host (GitHub Pages) never has /api/chat:
          // skip the dead round-trip from the FIRST message, go straight to
          // the browser lane. A learned 404 later in a session skips it too.
          await browserLane();
        } else {
          try {
            const res = await fetch(assetUrl('/api/chat'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
              ...(turnAbort ? { signal: turnAbort.signal } : {}),
            });
            if (!res.ok) throw new Error(String(res.status));
            const data = await res.json() as { reply?: string; emotionHints?: Record<string, number> };
            if (turnGen !== sendGenRef.current) return;
            commitServer(data);
          } catch {
            if (turnGen !== sendGenRef.current) return;
            // no server (e.g. static GitHub Pages build) — remember it for the
            // rest of the session, then free keyless LLM from the browser
            markNoApiRoute();
            await browserLane();
          }
        }
      }
    } finally {
      if (turnGen !== sendGenRef.current) return;
      if (cancelRoleTurnRef.current === cancelRoleTurn) cancelRoleTurnRef.current = null;
      clearReplyWatchdog();
      if (turnAbortRef.current === turnAbort) turnAbortRef.current = null;
      stopThinkingSound(); // reply (or failure) is here — stop the wait cue
      endWaitingPhase('turn-end');
      setThinkingPose(false);
      stopMusic(); // r.48 — belt-and-braces: no PLAIN music outlives the turn
      // r86 — a live sing/duet/piano performance survives this stopMusic();
      // it ends on its own performance timer or the next user interrupt
      if (!answered) {
        if (interim) {
          // J-235: an interim fast/mid reply already spoke — it IS the turn's
          // answer. Remember it and never overwrite it with a failure line.
          // (TS widens the closure-assigned `interim` as `null` here.)
          const interimAnswer = (interim as { content: string }).content;
          answered = true;
          noteTurn(text, interimAnswer);
          onMemCountRef.current?.(memorySummaryCount());
          pushAutoIdle(interimAnswer, undefined, undefined, text);
          hideWaitBar();
        } else if (roleInterrupted) {
          // User interrupted before any reply: stop silently, drop placeholder.
          setHistory((h) => {
            const tail = h[h.length - 1];
            return tail && tail.role === 'assistant' && tail.content === '…' ? h.slice(0, -1) : h;
          });
          transientRef.current = false;
          hideWaitBar();
        } else {
          // J-222: never leave the English unvoiced hiccup placeholder — say the
          // honest "not working — ask again / ask a new question" line aloud.
          speakFailureLine(replyTimeoutLine(lang));
          hideWaitBar();
        }
      }
      // No reply voice to wait for (empty/failed/dropped): retire the bar now.
      if (!voicedRowIdRef.current) hideWaitBar();
      setBusy(false);
      busyRef.current = false;
      lastActivityRef.current = Date.now();
      flushVoiceTurnQueue();
    }
  };

  // ChatGPT-style hero mic — one button does everything:
  // tap → voice mode ON: the mic stays open and keeps listening; the moment
  // REAL talking is detected (the recognizer only fires on actual speech, so
  // background noise is ignored) her voice is cut instantly. Typing stays
  // live the whole time. tap again → voice mode OFF.
  // r87: a Silero VAD now watches the raw audio frames alongside — it hears
  // real speech BEFORE the first recognized word (so barge-in is earlier and
  // noise can never fake it) and knows the true moment you stop talking. If
  // the VAD can't load, everything falls back to the r86 behaviour exactly.
  /**
   * GIVE THE DEVICE BACK (J-138). Every teardown that means "the mic is off"
   * funnels here — a tap, `endVoiceMode()`, the room unmounting — because the
   * old paths each released a different subset of {engine ref, capture lease}
   * and the ones that released neither left the ONE iOS audio session held for
   * the rest of the load. Every later attempt then failed `busy`, and only a
   * reload recovered the microphone.
   *
   * `stop()` closes the engine's session, which reports `onClosed`; the
   * explicit release covers a start that never reached `start()` (the model
   * wait), where there is no session to close. `release()` is idempotent.
   */
  const dropHeldCapture = () => {
    // Retire any start still waiting on the model or on `getUserMedia` FIRST:
    // a grant that lands after this line must not arm a capture nobody owns.
    alwaysOnGenRef.current += 1;
    try { settleSttRef.current?.abort?.abort(); } catch { /* ignore */ }
    settleSttRef.current = null;
    const engine = alwaysOnRef.current;
    const lease = alwaysOnLeaseRef.current;
    alwaysOnRef.current = null;
    alwaysOnLeaseRef.current = null;
    engine?.stop();
    if (lease && !lease.released) lease.release();
  };

  const endVoiceMode = (rule = 'turn-off', note?: string) => {
    if (!isMicLive(micStateRef.current) && micStateRef.current.phase !== 'requesting' && !recorderRef.current) return;
    micSessionGenRef.current += 1;
    // NAME THE ENDING before anything is torn down: the trace line is how the
    // owner's next report says WHICH rule closed the turn, instead of "it
    // turned off". `rule` is the call site's own tag.
    markMicTrace(`end:${rule}`, note);
    recordMicTrace(rule, note);
    // The always-on session is a session, not a turn: only a real off ends it.
    // ONE place gives the device back (J-138) — see `dropHeldCapture`.
    if (alwaysOnRef.current || alwaysOnLeaseRef.current) dropHeldCapture();
    // A recorder turn is closed here too: turning voice mode off must stop the
    // microphone, not leave it capturing while the orb says off.
    recorderRef.current?.cancel();
    recorderRef.current = null;
    recorderPhaseRef.current = 'idle';
    // No turn is running, so its bounds must not fire into the next one.
    if (turnBoundsRef.current) {
      clearTimeout(turnBoundsRef.current);
      turnBoundsRef.current = null;
    }
    dispatchMic({ type: 'turn-off' });
    micStopRef.current?.stop();
    micStopRef.current = null;
    setUserSpeaking(false);
    setLiveText('');
    voiceIoRef.current.reset();
    // Leave play-and-record so the next on can re-open a clean session.
    leaveVoiceChatAudioSession();
    lastActivityRef.current = Date.now();
    touchIdle();
    reengageStageRef.current = 0;
  };

  const beginVoiceMode = async (opts?: { cutCompanion?: boolean }) => {
    if (isMicLive(micStateRef.current)) return;
    // The recorder path never runs a recogniser session; mic() drives it
    // tap-per-turn (beginRecorderTurn).
    if (!listenSupported() || micPath !== 'speech-recognition') {
      // iPhone Chrome is WKWebView and has no SpeechRecognition. Do not alert
      // (a modal is unusable advice on iOS) and do not light the orb: the
      // persistent notice is the honest UI and typing stays available.
      dispatchMic({ type: 'fail', issue: 'no-speech-api' });
      return;
    }
    // Move to `requesting` before the first await: the orb shows "asking", not
    // a live glow, until the session actually starts.
    dispatchMic({ type: 'request' });
    const beginGen = micSessionGenRef.current;
    await waitForVadRelease();
    // The user turned the mic off while the previous VAD was releasing, or a
    // newer session already took over — do not resurrect this one.
    if (beginGen !== micSessionGenRef.current || isMicLive(micStateRef.current)) {
      if (micStateRef.current.phase === 'requesting') dispatchMic({ type: 'reset' });
      return;
    }
    const sessionGen = ++micSessionGenRef.current;
    enterVoiceChatAudioSession();
    duckExternalAudioForCompanion();
    micOpenedThisMountRef.current = true;
    // A session that really opened clears the previous failure instrumentation.
    setMicDetail(null);
    // `requesting → armed` is the ONLY path to a lit orb.
    dispatchMic({ type: 'opened' });
    // Auto-open on chat enter must not cancel the first reply still loading on gTTS.
    if (opts?.cutCompanion !== false) stopSpeakingForInterrupt();
    let bargeInArmed = true; // first real speech of a burst cuts her off
    const micHandle = startMicSession(lang, {
      // The engine's named recognizer session — behaviour is `listenContinuous`
      // byte for byte; `onDetail` adds the raw end reason for the failure line.
      onDetail: (detail) => setMicDetail(detail),
      // r87 removed the second capture client (a Silero VAD beside the
      // recognizer). With no VAD flushing, the recognizer's own ~1.1 s
      // endpoint must own the end of the utterance again — that is the r86
      // behaviour PC Chrome shipped and liked, and it needs no second stream.
      onSpeechStart: () => {
        if (sessionGen !== micSessionGenRef.current) return;
        if (!bargeInArmed) return;
        // While she is talking, wait for interim text. Web Speech often
        // transcribes her own speakers and used to cut the first-phase
        // welcome, then send it as the user, so talk never got a turn.
        if (isSpeaking() || speechPending()) return;
        bargeInArmed = false;
        // The PC recognizer lane cuts her on the first speech of a burst with
        // no policy table, so the record 「繼續」 needs is taken HERE — before
        // the cut empties the queue (owner 2026-12-14). J-175: hard stop +
        // continue-later ack on the next final (via conversationBargePendingRef).
        preserveCutNow();
        conversationBargePendingRef.current = true;
        cancelRoleTurnRef.current?.();
        stopSpeakingForInterrupt();
        showTrack(null);
      },
      // r81 — the half-heard words paint a live italic bubble, ChatGPT-style.
      // Talking counts as user activity; follow-live always jumps to the
      // newest line so realtime captions stay visible.
      onInterim: (partial) => {
        if (sessionGen !== micSessionGenRef.current) return;
        const caption = preferSelectedScript(partial, lang);
        if (isCompanionEcho(caption, companionLinesForEcho())) return;
        setLiveText(caption);
        // The orb's "you are talking" swell used to come from the VAD. The
        // recognizer's own interim words are the same signal — and cost no
        // second capture client.
        setUserSpeaking(Boolean(caption.trim()));
        if (caption) {
          lastActivityRef.current = Date.now();
          touchIdle();
          reengageStageRef.current = 0;
          followLiveChatScroll();
        }
        if (bargeInArmed && (isSpeaking() || speechPending()) && caption.trim()) {
          bargeInArmed = false;
          // Same record as `onSpeechStart`: the interim path can be the FIRST
          // evidence of speech when the engine reports no start edge. Recorded
          // before the cut, and `pauseSpeechForOverlay` is idempotent, so the
          // two sites can never store two different cut points.
          preserveCutNow();
          conversationBargePendingRef.current = true;
          cancelRoleTurnRef.current?.();
          stopSpeakingForInterrupt();
          showTrack(null);
        }
      },
      onFinal: (said) => {
        if (sessionGen !== micSessionGenRef.current) return;
        bargeInArmed = true;
        setUserSpeaking(false);
        const heard = preferSelectedScript(said, lang);
        if (isCompanionEcho(heard, companionLinesForEcho())) {
          setLiveText('');
          return;
        }
        // J-177: keep the italic live caption until send() commits the user
        // row. Clearing here left a blank history while she replied.
        lastActivityRef.current = Date.now();
        touchIdle();
        reengageStageRef.current = 0;
        // Never lose a spoken message: queue into send() when she's still
        // generating so the user line lands in history, not the composer.
        enqueueVoiceTurn(said);
      },
      onEnd: (reason) => {
        // Stale session (user already toggled off/on) must not dismiss the new one.
        if (sessionGen !== micSessionGenRef.current) return;
        // mic error / permission denied — drop out of voice mode, but SAY why
        // and stay retryable instead of leaving a silent crossed mic.
        const issue: MicIssue | null =
          reason === 'unsupported' ? 'no-speech-api' : micIssueFromRecognitionError(reason);
        micStopRef.current = null;
        setUserSpeaking(false);
        setLiveText('');
        // A classified reason becomes the visible `failed` branch; a clean end
        // is just off. The two can never be true at the same time.
        recordMicTrace(issue ? `end:${issue}` : 'session-end');
        dispatchMic(issue ? { type: 'fail', issue } : { type: 'turn-off' });
        leaveVoiceChatAudioSession();
      },
    });
    micStopRef.current = micHandle;
    // NO SECOND CAPTURE CLIENT. This used to start a Silero VAD here, which
    // opened its own `getUserMedia` beside the recognizer. On a phone the two
    // contend for the page's one audio session, and the second one is what
    // made the mic "turn off and never come back" (`audio-capture`). The
    // recognizer is the session's capture now (lib/voice-session.ts refuses a
    // second lease); barge-in and end-of-utterance use the recognizer's own
    // onSpeechStart / ~1.1s endpoint, which is the documented r86 behaviour.
  };

  /**
   * The iPhone microphone turn: record → upload → transcript.
   *
   * Safari has no working continuous recogniser, so this path opens a REAL
   * microphone instead.
   *
   * Two things changed on 2026-12-09 (owner: 「the character start idle talking
   * and jam the mic button again」):
   *
   *  1. If her voice or a bed is audible at the tap, `stopSpeakingForInterrupt()`
   *     only *requests* teardown. iOS settles the exclusive audio session on a
   *     later turn of the event loop, so capture opened into that gap and the
   *     track died. The turn now waits for the session to actually go quiet
   *     (`lib/audio-settle.ts`, hard 400 ms budget) — but ONLY when something
   *     was playing, so the common path keeps its zero-latency tap task.
   *  2. A tap that arrives while that wait is in flight supersedes the older
   *     attempt instead of starting a second capture (`micSessionGenRef`), so
   *     the microphone can never be asked for twice.
   */
  const beginRecorderTurn = async () => {
    if (recorderRef.current) return;
    if (micPath !== 'recorder') {
      recordMicTrace('no-recorder-path');
      dispatchMic({
        type: 'fail',
        issue: audioCap.captureBlocked === 'no-capture' ? 'no-media-devices' : 'no-recorder',
      });
      return;
    }
    dispatchMic({ type: 'request' });
    const turnGen = ++micSessionGenRef.current;
    // She must not talk over the user's turn.
    const wasPlaying = isSpeaking() || speechPending() || musicPlaying() || isLibraryClipAudible();
    if (wasPlaying) {
      // The iPhone recorder turn is a barge-in too (this path has no speech
      // hold), so what the tap cuts is recorded BEFORE the teardown — voice or
      // song — exactly as the recognizer lane does (owner 2026-12-14).
      preserveCutNow();
      cancelRoleTurnRef.current?.();
      stopSpeakingForInterrupt();
    }
    setLiveText('');
    if (wasPlaying) {
      // THE SETTLED, NOT MERELY REQUESTED, TEARDOWN (iOS exclusive session).
      const settle = await settleCaptureAfterPlayback({
        isPlaying: () => isSpeaking() || speechPending(),
        now: () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
        sleep: (ms) => new Promise<void>((r) => { setTimeout(r, ms); }),
      });
      markMicTrace('settle', `waited:${settle.waitedMs}ms${settle.settled ? '' : ' · still-playing'}`);
      // A tap-off, a newer tap or a teardown happened while we waited: this
      // attempt is stale and must not ask for the microphone.
      if (turnGen !== micSessionGenRef.current) return;
      if (recorderRef.current) return;
    }
    // THE ENGINE owns the turn, including the capture-strategy ladder
    // (`{ audio: true }` first — the tuned toggles are the OverconstrainedError
    // suspect). Rung one runs synchronously here (unless the audio session
    // needed settling), so getUserMedia belongs to this tap's task; a rung that
    // failed before audio exists descends in a fresh task, never a second
    // capture running beside the first.
    const handle = startRecorderTurn({
      lang,
      capability: audioCap,
      // A REAL TURN, NOT A PROBE. 25 s is the utterance ceiling; the silence
      // endpointer normally ends the turn ~2.4 s after he stops talking. The
      // previous 1.5 s "probe" budget must never reach this call — the owner's
      // 2026-12-09 report (「I have a very short period of time to speak on
      // mic」) is exactly what happens when it does.
      maxMs: MIC_TURN_MS,
      onState: (phase) => {
        recorderPhaseRef.current = phase;
        if (phase === 'recording') {
          // Only proof of a live recorder may light the orb.
          markMicTrace('live');
          dispatchMic({ type: 'opened' });
          lastActivityRef.current = Date.now();
          touchIdle();
          reengageStageRef.current = 0;
        } else if (phase === 'uploading') {
          // Capture is over; the orb must stop claiming to listen.
          markMicTrace('uploading');
          dispatchMic({ type: 'turn-off' });
        }
      },
      onResult: (result) => {
        recorderRef.current = null;
        recorderPhaseRef.current = 'idle';
        clearTurnBounds();
        if (result.route) {
          setMicRoute(result.route);
          micTraceRef.current?.route(result.route);
        }
        if (result.text) {
          setMicDetail(null);
          setMicRoute(null);
          // THE FABRICATION GATE (J-080) applies to the tap-per-turn `/stt`
          // path too: the route's own voiced-frame gate already refuses a
          // silent recording, but a segment that cleared it with breath or a
          // tap still reaches Whisper, and Whisper answers with a credit line.
          // `lib/mic-session.ts` does not carry the frame counts out, so this
          // path is judged on the maintained artifact set and repetition.
          const verdict = assessTranscript({ text: result.text, recent: sttRecentRef.current, lang });
          if (!verdict.accept) {
            // J-150 / Bible defect (c): the always-on path already paints a calm
            // miss hint on rejection; the tap path used to trace + turn-off and
            // return with no UI — which he reported as "no response at all"
            // when Whisper emitted `lalala` (rule:stt:rejected-degenerate-repetition).
            setLiveText('');
            sttRejectedTrace(verdict.reason, verdict.detail);
            paintMissHint();
            dispatchMic({ type: 'turn-off' });
            lastActivityRef.current = Date.now();
            touchIdle();
            return;
          }
          sttRecentRef.current = rememberTranscript(sttRecentRef.current, verdict.normalised);
          clearMissHint();
          recordMicTrace(`result:${result.cause ?? 'tap'}`);
          setMicRoute(null);
          dispatchMic({ type: 'turn-off' });
          lastActivityRef.current = Date.now();
          touchIdle();
          enqueueVoiceTurn(verdict.text);
          return;
        }
        // Nothing was heard, or the service did not answer — say which, and
        // name the exact rung + raw error so the next report is a fact.
        const issue = result.error ?? 'error';
        setMicDetail(result.detail ?? formatMicDetail(result.strategy ?? null, issue));
        setMicRoute(result.route ?? null);
        recordMicTrace(`fail:${result.cause ?? 'none'}`, result.detail ?? issue);
        dispatchMic({ type: 'fail', issue });
      },
    });
    recorderRef.current = handle;
    armTurnBounds();
  };

  /* ------------------------------------------------------------------ *
   * ALWAYS-ON CAPTURE — the owner's architecture
   * ------------------------------------------------------------------ */

  /**
   * Can this device hold one capture for the whole room?
   *
   * Apple touch, when the platform's capture path is the recorder and
   * `MediaRecorder` exists.
   *
   * J-101: the Audio Session API is NO LONGER required. It only exists on
   * iOS 16.4+, and requiring it silently demoted every older iPhone to
   * tap-per-turn — exactly the owner's 「I need to press the mic button every
   * time I want to speak」 (2026-12-12). Without the API there is also nothing
   * that can flip the session to `playback`, which is the flip that used to end
   * the track; and `holdCaptureAudioSession()` is already a null-hold no-op
   * there. A held stream that still dies is now reported (`track-ended`) and
   * latched off through `alwaysOnBrokenRef`, so the fallback is a tap, not
   * silence.
   */
  const alwaysOnSupported = () => {
    if (micPath !== 'recorder') return false;
    if (!isAppleTouchDevice()) return false;
    if (alwaysOnBrokenRef.current) return false;
    if (typeof navigator === 'undefined') return false;
    return typeof window !== 'undefined' && typeof window.MediaRecorder !== 'undefined';
  };

  /**
   * Open the one stream and keep it. Segments are cut locally; only speech is
   * transcribed. Barge-in is her own rule: his voice stops her mid-sentence.
   *
   * It is deliberately started from a TAP (a real user gesture) and never on
   * mount: an entry-time `getUserMedia` would compete with the model load — the
   * owner's 「the character model jam and jam everything」 — and a gesture-less
   * capture is the refusal WebKit is entitled to make.
   */
  /**
   * What is she PLAYING right now? This is the row selector for the interruption
   * table, and every fact is live playback state the room already owns — never
   * configuration that merely exists:
   *
   *   music  ← `musicPlaying()` / `isLibraryClipAudible()` (lib/music.ts), audible now
   *   story  ← a story session is loaded AND her TTS owns the speaker right now
   *   news   ← the long live-facts read is still in the speech queue
   *   else   ← conversation (the default, and the safe one)
   *
   * The old `if (loadStorySession()) return 'story'` made a LOADED story look
   * like a story being TOLD: after one visit to story mode, every ordinary reply
   * was classified `story`, so his new question was queued behind it instead of
   * switching — the rule 29 violation J-079 retires. The precedence itself lives
   * in `playingClassOf` so it is unit-tested without a phone.
   */
  const playingClassNow = (): PlayingClass => {
    const readLine = newsReadLineRef.current;
    return playingClassOf({
      musicAudible: musicPlaying() || isLibraryClipAudible(),
      storyLoaded: !!loadStorySession(),
      // `isSpeaking()` alone is not enough: a line whose audio has not started
      // yet is still hers to finish, and the barge-in gate counts it as hers.
      speechOwned: isSpeaking() || speechPending(),
      newsReadLive: !!readLine && speechStillQueued(readLine),
    });
  };

  /** Answer the one question that was waiting under a story/news read. */
  const answerPendingQuestion = () => {
    const pending = pendingAnswerRef.current;
    pendingAnswerRef.current = null;
    const text = pending?.text.trim();
    if (!text) return;
    recordMicTrace('queued:answer');
    // Through the room's queue, not `send()`: the reply's TTS can still be
    // draining while the speech queue reports idle, and `send` refuses a turn
    // while `busyRef` is set. `enqueueVoiceTurn` holds it until the room frees.
    enqueueVoiceTurn(text);
  };

  /**
   * Play the transcript through the owner's interruption table
   * (lib/mic-interruption.ts) and act on the decision.
   */
  const applyInterruption = (text: string, cls: PlayingClass, duringCompanion: boolean) => {
    text = preferSelectedScript(text, lang);
    const decision = decideInterruption({
      playing: cls,
      utterance: text,
      lastCompanionLine: lastSpokenRef.current,
    });
    recordMicTrace(`policy:${decision.action}`, decision.reason);
    const route = routeHeardTurn({
      duringCompanion,
      playing: cls,
      action: decision.action,
    });
    if (route === 'ignore') {
      setLiveText('');
      return;
    }
    if (route === 'send-now') {
      // Quiet room: this is a normal turn, not a barge. J-175 continue-later
      // here cleared the live caption, spoke 「之後再繼續」, and delayed send()
      // — the owner saw words vanish, then a reply with no phrase (J-177).
      enqueueVoiceTurn(text);
      return;
    }
    if (route === 'stop') {
      // J-235: an explicit stop cancels in-flight fast/mid/deep requests too.
      cancelRoleTurnRef.current?.();
      /**
       * AN EXPLICIT STOP WORD IS A STOP, NOT A PAUSE.
       *
       * The interruption table's contract (`lib/mic-interruption.ts`) is "stop,
       * do not resume", so a stop word retires anything stored — a later
       * 「繼續」 must not undo a deliberate silence. The ONE exception is the
       * song: the owner's ask was literally 「continue the music in the stopped
       * point」, and a stop word is the only way his voice can stop a song, so
       * that position is kept.
       */
      commitHeardUserTurn(text);
      if (cls === 'music') {
        preserveCutNow();
        stopMusic();
        endPerformanceMusic();
      } else {
        clearInterruptedTurn();
      }
      pendingAnswerRef.current = null;
      speechHoldTokenRef.current = null;
      stopSpeakingForInterrupt();
      return;
    }
    if (route === 'queue') {
      // ONE pending answer; latest wins (see coalesceQueued). It is spoken only
      // after the read finishes — `whenSpeechIdle` fires on the idle edge.
      // Keep the live caption until that later send() commits the user row.
      pendingAnswerRef.current = coalesceQueued(pendingAnswerRef.current, {
        text,
        at: Date.now(),
        playing: cls,
      });
      whenSpeechIdle(answerPendingQuestion);
      return;
    }
    if (route === 'barge-continue-keep-words') {
      cancelRoleTurnRef.current?.(); // J-235: cancel unfinished fast/mid/deep requests
      // J-177: his words stay in the history box (Bible 39); they are not a
      // new LLM question.
      // J-234 (owner 2026-12-30): a short backchannel/back-off while she talks
      // ("she will continue her words") is a PAUSE, not a new question. Hard
      // stop first, then continue the cut reply's remaining words from the
      // interrupted-turn record — no extra continue-later line talking over it.
      // The record is consumed by this immediate resume (one resume per cut);
      // fall back to the J-175 continue-later line only when nothing was cut.
      commitHeardUserTurn(text);
      speechHoldTokenRef.current = null;
      dropSpeechHold();
      stopSpeakingForInterrupt();
      const cut = loadInterruptedTurn();
      if (cut?.kind === 'answer' && cut.characterId === characterId && answerRemainder(cut)) {
        const turn = takeInterruptedTurn({ characterId, target: 'answer' });
        if (turn?.kind === 'answer') {
          recordMicTrace('barge:continue-words', `backchannel · from:${turn.resumeIndex + 1}`);
          speakAnswerResume(turn, false);
          return;
        }
      }
      recordMicTrace('barge:continue-later', 'backchannel');
      sayLocal(continueLaterLine(lang), undefined, undefined, { history: false });
      return;
    }
    // interrupt-switch / barge-continue-then-send: drop her remaining reply and
    // answer him — but keep the reply in storage first, so 「繼續」 can bring
    // the part he never heard back. Speak continue-later, then his new turn.
    // Live caption stays until send() commits the user row.
    cancelRoleTurnRef.current?.();
    preserveCutNow();
    speechHoldTokenRef.current = null;
    conversationBargePendingRef.current = false;
    dropSpeechHold();
    stopSpeakingForInterrupt();
    recordMicTrace('barge:continue-later', 'switch');
    sayLocal(continueLaterLine(lang), undefined, undefined, { history: false });
    whenSpeechIdle(() => enqueueVoiceTurn(text));
  };

  /**
   * Speak the part of a cut answer that a resume actually delivers.
   *
   * `addBubble` is false for the immediate backchannel resume: the whole reply
   * is ALREADY in the log (it was committed before it was spoken sentence by
   * sentence), so painting it again would duplicate her line. A later 「繼續」,
   * by contrast, happens after other turns have pushed that row up the log, so
   * it posts a fresh bubble whose first words are the fragment he had heard.
   */
  const speakAnswerResume = (turn: InterruptedAnswerTurn, addBubble: boolean): boolean => {
    const spoken = answerRemainder(turn);
    if (!spoken) return false;
    recordMicTrace(
      'resume:answer',
      `cut:${turn.cutIndex + 1}/${turn.sentenceCount} → from:${turn.resumeIndex + 1} · ${turn.cutMidClause ? 'mid-clause' : 'boundary'}`,
    );
    if (addBubble) {
      // The trailing fragment of the line he HAD heard, then the part that was
      // cut — the "context" half of his ask. Only `spoken` is synthesized: the
      // fragment was already heard, and re-speaking it is the no-repeat defect
      // the poke suite pins.
      const context = resumeContextFragment(turn);
      const bubble = context ? `${context} … ${spoken}` : spoken;
      const next = [...historyRef.current, { role: 'assistant' as const, content: bubble, id: newMessageId('assistant') }];
      historyRef.current = next as Msg[];
      setHistory(next as Msg[]);
    }
    speechSourceRef.current = spoken;
    setSpeechSource(spoken);
    feedUtterance(spoken);
    speak(spoken, characterId, lang, undefined, undefined, 1);
    lastSpokenRef.current = spoken;
    lastActivityRef.current = Date.now();
    touchIdle();
    return true;
  };

  /**
   * 「繼續」 — bring back the thing he cut (owner 2026-12-14).
   *
   * One record, one resume: `takeInterruptedTurn()` consumes it, so a second
   * 「繼續」 finds nothing instead of replaying. Three kinds, all rewound a
   * little earlier than the stop point (`lib/interrupted-turn.ts` owns the
   * numbers):
   *
   *   answer → speak the reply again from one boundary BEFORE the cut, and put
   *            that in the log as her line;
   *   song   → seek the SAME clip to `resumeSec` and keep playing.
   *
   * Owner correction (2026-12-15): continue is VOICE-ONLY — 「繼續」 / keep going
   * / resume the song spoken to her. There is no continue button or chip; the
   * spoken intent is the primary (and only) path.
   *
   * Returns false when there is nothing to resume, so the caller can treat the
   * word as an ordinary turn instead.
   */
  const resumeInterrupted = (said: string): boolean => {
    const target = resumeTargetOf(said);
    if (!target) return false;
    // Resolve WHAT will happen before consuming the record, so a record can
    // never be spent on a resume that then fails to produce anything.
    const peek = loadInterruptedTurn();
    if (!peek) return false;
    if (target === 'song' && peek.kind !== 'song') return false;
    if (target === 'answer' && peek.kind !== 'answer') return false;
    if (peek.characterId !== characterId) return false;
    const spoken = peek.kind === 'answer' ? answerRemainder(peek) : '';
    if (peek.kind === 'answer' && !spoken) return false;
    // From here the resume WILL happen: spend the record (single use).
    const turn = takeInterruptedTurn({ characterId, target });
    if (!turn) return false;
    const userTurn = appendUserTurn(historyRef.current, said) as Msg[];
    historyRef.current = userTurn;
    setHistory(userTurn);
    setLiveText('');
    /**
     * His explicit resume supersedes whatever she is saying at this moment, with
     * the same authority any new turn has — but it is NOT recorded as an
     * interrupted thing: he chose to replace that line, so a second 「繼續」must
     * not resurrect it (the record was already consumed above).
     */
    stopSpeakingForInterrupt();
    if (turn.kind === 'song') {
      const point: BedResumePoint = {
        clipId: turn.clipId,
        clipKind: turn.clipKind,
        style: turn.style,
        listenFocus: turn.listenFocus,
        characterId: turn.characterId,
      };
      const started = resumeLibraryBedAt(point, turn.resumeSec);
      recordMicTrace(
        'resume:song',
        `${turn.clipId} · ${turn.offsetSec.toFixed(1)}s → ${turn.resumeSec.toFixed(1)}s · ${started ? 'playing' : 'failed'}`,
      );
      const clip = resolveResumableBed(point);
      if (started && clip) {
        showTrack(clip, Math.max(600, clip.durationMs - turn.resumeSec * 1000));
        setClipState('starting');
        pendingMusicFallbackRef.current = null;
        dispatchMusicRailNotice({ type: 'clear' });
      } else {
        // Honest: a resume that could not sound is never silently dropped.
        dispatchMusicRailNotice({ type: 'show', text: railFailedNote(lang), now: Date.now() });
      }
      lastActivityRef.current = Date.now();
      touchIdle();
      return true;
    }
    // `spoken` was resolved from the peeked record before it was consumed.
    return speakAnswerResume(turn, true);
  };

  const startAlwaysOn = async (auto = false) => {
    // ONE STARTER (J-138). An engine that exists — opening or armed — IS the
    // session, so a second start must neither take a second lease (it would be
    // refused `busy`) nor retire the one already in flight. The old code
    // bumped `alwaysOnGenRef` BEFORE trying for the lease, so a loser of that
    // race cancelled the winner's pending start and then failed itself: both
    // starters died and the orb was left asking forever.
    if (alwaysOnRef.current) return true;
    // ONE capture lease for the held stream. `lib/voice-session.ts` refuses a
    // second capture while this is live, so a probe/VAD can never open beside
    // the room's one capture on the phone that only has one session.
    const lease = tryBeginCapture('recorder', 'chat-always-on');
    if (!lease) {
      recordMicTrace('always-on:busy');
      if (!auto) {
        dispatchMic({ type: 'fail', issue: 'busy' });
        setMicDetail(formatMicDetail('always-on', 'capture-busy'));
      }
      return false;
    }
    // Only a starter that OWNS the device may retire the session before it.
    let engine: AlwaysOnCapture | null = null;
    alwaysOnLeaseRef.current = lease;
    const gen = ++alwaysOnGenRef.current;
    const partialSchedule = iphonePartialSchedule(readDeviceProfile(), {
      appleTouch: isAppleTouchDevice(),
    });
    const built = createAlwaysOnCapture({
      // Echo cancellation is what makes a held microphone viable: without it
      // her own playback is indistinguishable from his voice. (mic-check.html
      // used bare `audio: true`, which is why the lab could not settle this.)
      // The stream is requested through lib/voice-session.ts, the app's one
      // capture owner, under the lease above — never called directly here.
      getStream: () => requestAlwaysOnStream(lease),
      /**
       * ONE OWNER OF THE DEVICE (J-138). Whichever way the session ends — a tap,
       * a page-hide, the platform ending the track, a failed start — the ref
       * and the capture lease are given back HERE. The old code released them
       * only in `stopAlwaysOn()`, which the `track-ended` and `endVoiceMode`
       * paths never reached: one transient iOS hiccup left the lease held and
       * the handle dropped, so every later capture was `busy` until a reload.
       */
      onClosed: (cause) => {
        recordMicTrace('always-on:closed', cause);
        if (engine && alwaysOnRef.current === engine) alwaysOnRef.current = null;
        if (alwaysOnLeaseRef.current === lease) alwaysOnLeaseRef.current = null;
        if (!lease.released) lease.release();
      },
      isCompanionSpeaking: () => companionOutputActive({
        speaking: isSpeaking(),
        speechPending: speechPending(),
        musicPlaying: musicPlaying(),
        libraryClip: isLibraryClipAudible(),
      }),
      // J-228: guard the echo beat from the REAL audio start, not only from
      // reply-text commit (TTS fetch used to outlast the 350 ms guard).
      companionAudioSeq: () => speechAudioStartSeq(),
      onBargeIn: () => {
        // His voice started. The table decides whether that stops her AT ALL:
        // music keeps playing, news/story run to the end, conversation yields.
        //
        // The row is read HERE, before anything is cut: the cut itself sets a
        // speech hold, `speechPending()` turns true, and a story session that
        // was merely LOADED would then look like a story being told. What was
        // audible at this instant is the only honest answer.
        const cls = playingClassNow();
        voiceIoRef.current.armBarge(cls);
        if (cls !== 'conversation') {
          recordMicTrace(`barge-in:keep:${cls}`);
          return;
        }
        voiceIoRef.current.onConversationBarge();
        markMicTrace('barge-in');
        // J-175 / ChatGPT·Grok §3: CANCEL playback on barge — hard stop, never
        // duck under him. Snapshot for 「繼續」, then stopSpeakingForInterrupt
        // (same as the PC recognizer lane). Continue-later is spoken after STT
        // confirms a real turn — not here, so we do not talk over him.
        preserveCutNow();
        speechHoldTokenRef.current = null;
        cancelRoleTurnRef.current?.();
        stopSpeakingForInterrupt();
        showTrack(null);
      },
      onPhase: (phase, note) => {
        markMicTrace(`always-on:${phase}`, note);
        if (phase === 'armed') {
          dispatchMic({ type: 'opened' });
          setMicDetail(null);
        } else if (phase === 'failed') {
          // WHAT A DEAD SESSION MEANS IS A TABLE, NOT AN `if` (J-138).
          // `lib/mic-capture-recovery.ts` decides; this branch only performs.
          // The engine has already closed its session before the deferred
          // restart runs (`onClosed` lands right after this phase), so the
          // capture lease is free for the new attempt.
          //
          // J-101's answer — latch OFF for the whole load on the first
          // `track-ended` — turned one transient iOS hiccup into "this phone's
          // mic is broken", and only a reload (or a tap the owner had to guess
          // at) cleared it. A restarted session is what his voice needs.
          const decision = decideCaptureRecovery({
            note: note ?? '',
            restartsSoFar: alwaysOnLossesRef.current,
          });
          if (decision.action === 'restart') {
            alwaysOnLossesRef.current += 1;
            recordMicTrace('always-on:restart', `${decision.cause}#${decision.attempt}`);
            setMicDetail(null);
            window.setTimeout(() => {
              // A tap-off, a page-hide, or a spent latch in between wins.
              if (alwaysOnBrokenRef.current || alwaysOnRef.current) return;
              // Automatic, exactly like the start it replaces: a background
              // retry must never paint the "mic not working" panel.
              micUserAttemptRef.current = false;
              dispatchMic({ type: 'request' });
              void startAlwaysOn(auto);
            }, 0);
            return;
          }
          // Nothing a retry can cure: a permission verdict, a graph no gesture
          // has unlocked, or a spent restart budget. Give the device back and
          // turn the orb OFF — never a lit orb over a capture that cannot hear.
          dropHeldCapture();
          alwaysOnBrokenRef.current = true;
          if (!auto) setMicDetail(formatMicDetail('always-on', note || decision.cause));
          dispatchMic({ type: 'turn-off' });
        }
      },
      // J-210: ROLLING provisional captions on iPhone Safari. One partial at
      // 500 ms used to be the whole utterance's only chance — after it, no
      // words until the final Whisper RTT. The phone now gets an early cut
      // (~200 ms, audio includes the 500 ms preroll) and a fresh cut every
      // 320 ms (cap 12), while `lib/mic-stt-queue.ts` keeps ONE partial in
      // flight and coalesces newer audio. Final `/stt` stays the authority;
      // PC Chrome keeps one partial / 500 ms / 700 ms exactly as before.
      partialMinMs: partialSchedule.minMs,
      partialEveryMs: partialSchedule.everyMs,
      partialMaxPerSegment: partialSchedule.maxPerSegment,
      onRoute: (label) => {
        setMicRoute(label);
        micTraceRef.current?.route(label);
      },
      onSpeechStart: ({ duringCompanion }) => {
        // J-225: speech-start is the end of `lead` in the close ledger.
        if (closeTimelineRef.current.tapAt === null) closeTimelineRef.current = createCloseTimeline();
        markCloseSpeech(closeTimelineRef.current, micClock());
        // A newer utterance always supersedes the previous segment's
        // speculative cut (J-198); a finished segment already handed its
        // promise to `onSegment`, so only an orphaned cut is aborted here.
        try { settleSttRef.current?.abort?.abort(); } catch { /* ignore */ }
        settleSttRef.current = null;
        // Which row of the table applies is fixed when he starts talking, not
        // when the transcript arrives (she may have been stopped meanwhile).
        // When she was speaking, the row was already read before the cut (see
        // `onBargeIn`); this is that snapshot, never a re-read after the hold.
        voiceIoRef.current.onOwnerSegmentOpen({
          duringCompanion,
          playingClass: playingClassNow(),
        });
        // J-210: a new utterance starts its own partial sequence; a recycled
        // generation number after a stop/start must not reject its first cut.
        partialPaintedRef.current = { gen: -1, seq: 0 };
        setLiveText('');
        clearMissHint();
        markMicTrace('segment:start', duringCompanion ? 'during:companion' : 'during:silence');
        lastActivityRef.current = Date.now();
        touchIdle();
        reengageStageRef.current = 0;
      },
      // J-101: WORDS WHILE HE IS STILL TALKING. The owner's 「It should show my
      // words immediately and no delay」 cannot be met by waiting for the
      // utterance to end plus the end-of-speech silence plus Whisper: on a
      // phone that is three to six seconds of blank room. So the audio recorded
      // SO FAR is sent to the same `/stt` a few times inside the segment and
      // painted in the room's existing live slot (`liveText` — the italic,
      // dimmed line PC's recogniser already uses). It is display only: the
      // final `onSegment` transcript is the one that becomes a chat turn, and a
      // late partial is dropped by its generation.
      //
      // Honest iOS note (J-145): true word-by-word captions need the browser
      // SpeechRecognition interim stream. Safari will not run that for a
      // continuous chat session. J-210: iPhone rolls several provisional
      // MediaRecorder → `/stt` cuts per utterance (single in-flight, newer cut
      // coalesced) so the live slot updates while he speaks; the final
      // transcript stays the authority. A lower-seq late response is ignored.
      onPartial: (partial) => {
        if (!partial.blob.size) return;
        const gen = voiceIoRef.current.stt.snapshot().segmentGen;
        // J-225: once the close cut is in flight nothing provisional may start
        // beside it; the worker/phone socket belongs to the final upload.
        if (settleSttRef.current && settleSttRef.current.gen === gen) return;
        voiceIoRef.current.stt.requestPartial(gen, async () => {
          try { partialSttAbortRef.current?.abort(); } catch { /* ignore */ }
          const ac = typeof AbortController === 'function' ? new AbortController() : null;
          partialSttAbortRef.current = ac;
          const result = await transcribeAudio(partial.blob, {
            lang,
            // J-199: a provisional cut is display only — never let it hold a
            // socket for 12s behind the final upload.
            timeoutMs: 8_000,
            peak: partial.peak,
            skipNormalize: true,
            ...(ac ? { signal: ac.signal } : {}),
          });
          if (!voiceIoRef.current.partialAllowed(gen)) return;
          // J-198: a finished settle cut supersedes older live partials.
          if (settleSttRef.current?.gen === gen && settleSttRef.current.painted) return;
          // J-210: ignore a stale lower-seq partial for this same utterance.
          const painted = partialPaintedRef.current;
          if (painted.gen === gen && partial.seq <= painted.seq) return;
          if (!result.ok || !result.text.trim()) return;
          const heard = result.text.trim();
          if (isCompanionEcho(heard, companionLinesForEcho())) return;
          // J-210: provisional cuts are display-only and often tiny fragments;
          // keep hallucination/loop/mash guards, but do not drop the short
          // single-letter or repeated-phrase fragments the turn gate rejects.
          const partialVerdict = assessPartialTranscript({ text: heard, lang });
          if (!partialVerdict.accept) return;
          partialPaintedRef.current = { gen, seq: partial.seq };
          clearMissHint();
          setLiveText(preferSelectedScript(commitHeardCaption(partialVerdict.text), lang));
          setUserSpeaking(true);
          lastActivityRef.current = Date.now();
          touchIdle();
          reengageStageRef.current = 0;
          followLiveChatScroll();
          // Provisional paint only. Closing the trace here froze the phone
          // line on `partial:spoke` (owner mic#2, 11141 ms) and hid the real
          // final rule (`segment:spoke` / empty / fail).
          markMicTrace(
            'partial:spoke',
            `ms:${partial.ms} · seq:${partial.seq} · peak:${(result.peak ?? partial.peak).toFixed(4)}`,
          );
        });
      },
      // J-198: the quiet tail has reached RECORDER_SETTLE_MS — start the FINAL
      // `/stt` upload now while the commit trail is still open. If voice
      // resumes, `onSettleCancel` drops this speculative result and the same
      // segment continues; if the segment commits, `onSegment` awaits/reuses
      // this exact promise. Whisper RTT overlaps the tail instead of queueing
      // behind it (owner `.512`: `tap→close 10312ms · ms:4586 · voiced:20/47`).
      onSettle: (cut) => {
        if (!cut.blob.size) return;
        markCloseCut(closeTimelineRef.current, micClock());
        // J-225: the close cut is the SINGLE final request from here on.
        // Close the partial queue (drops coalesced cuts and refuses new ones)
        // and abort the live partial, so Whisper's final RTT never races a
        // provisional `/stt` for the phone's one socket / Worker slot.
        markMicTrace('close:partials-off');
        voiceIoRef.current.onOwnerCloseCut();
        // The full-segment cut supersedes any live partial request.
        try { partialSttAbortRef.current?.abort(); } catch { /* ignore */ }
        partialSttAbortRef.current = null;
        try { settleSttRef.current?.abort?.abort(); } catch { /* ignore */ }
        const gen = voiceIoRef.current.stt.snapshot().segmentGen;
        const ac = typeof AbortController === 'function' ? new AbortController() : null;
        const slot = {
          key: cut.key,
          gen,
          abort: ac,
          painted: false,
          promise: Promise.resolve<SttResult>({ ok: false, error: 'network' }),
        };
        slot.promise = transcribeAudio(cut.blob, {
          lang,
          timeoutMs: 12_000,
          peak: cut.peak,
          skipNormalize: true,
          ...(ac ? { signal: ac.signal } : {}),
        });
        settleSttRef.current = slot;
        markMicTrace(
          'segment:settle',
          `at:${cut.quietMs}ms · ms:${cut.ms} · peak:${cut.peak.toFixed(4)}`,
        );
        void slot.promise.then((result) => {
          if (settleSttRef.current !== slot) return;
          if (!result.ok || !result.text.trim()) return;
          if (!voiceIoRef.current.partialAllowed(gen)) return;
          const heard = result.text.trim();
          if (isCompanionEcho(heard, companionLinesForEcho())) return;
          const settleVerdict = assessTranscript({
            text: heard,
            recent: sttRecentRef.current,
            lang,
          });
          if (!settleVerdict.accept) return;
          slot.painted = true;
          setMissHint(null);
          setLiveText(commitHeardCaption(settleVerdict.text));
          setUserSpeaking(true);
          lastActivityRef.current = Date.now();
          touchIdle();
          reengageStageRef.current = 0;
          followLiveChatScroll();
          markMicTrace(
            'partial:spoke',
            `ms:${cut.ms} · seq:settle · peak:${(result.peak ?? cut.peak).toFixed(4)}`,
          );
        });
      },
      onSettleCancel: () => {
        // J-225: voice returned inside the close window — same segment, so
        // provisional words may roll again until the next close cut.
        voiceIoRef.current.onOwnerCloseCutCancel();
        const slot = settleSttRef.current;
        if (!slot) return;
        // Voice returned before the commit trail: drop the speculative cut.
        try { slot.abort?.abort(); } catch { /* ignore */ }
        settleSttRef.current = null;
      },
      onSegment: (segment) => {
        // Snapshot BOTH facts when the segment CLOSES, not when the async
        // transcript returns: he can start a new segment while Whisper is
        // decoding, and that newer segment must not rewrite the row this one
        // is judged by.
        const segmentGenAtClose = voiceIoRef.current.stt.snapshot().segmentGen;
        const segmentClosedAt = micClock();
        markCloseClosed(closeTimelineRef.current, segmentClosedAt);
        const { duringCompanion, playingClass: cls } = voiceIoRef.current.segmentSnapshot();
        // J-225: one decision table (lib/mic-close.ts) for reusing the close
        // cut. Only a cut from THIS segment generation and key is reused; a
        // tap-finish before any quiet cut or a resumed/replaced cut uploads
        // the committed segment fresh.
        const previousSettle = settleSttRef.current;
        const uploadPlan = planFinalUpload({
          segmentSettleKey: segment.settleKey,
          segmentGen: segmentGenAtClose,
          candidate: previousSettle
            ? { key: previousSettle.key, gen: previousSettle.gen }
            : null,
        });
        const settleSlot = previousSettle && uploadPlan.kind === 'reuse-settle'
          ? previousSettle
          : null;
        settleSttRef.current = null;
        if (previousSettle && previousSettle !== settleSlot) {
          try { previousSettle.abort?.abort(); } catch { /* ignore */ }
        }
        try { partialSttAbortRef.current?.abort(); } catch { /* ignore */ }
        partialSttAbortRef.current = null;
        voiceIoRef.current.onOwnerSegmentClose();
        // J-164: keep the last provisional words on screen while Whisper runs.
        // Clearing here left a blank room for seconds (owner: 「very long time」).
        // Final transcript / reject paths clear or replace liveText below.
        setUserSpeaking(false);
        // J-181: a `stop` clip is the session being torn down, not a finished
        // sentence. 756 ms of truncated audio is what Whisper turned into
        // English/Mandarin junk on live `.496`.
        if (!alwaysOnSegmentMayUpload(segment)) {
          try { settleSlot?.abort?.abort(); } catch { /* ignore */ }
          markMicTrace('segment:truncated', `ms:${segment.ms} · cause:${segment.cause}`);
          setLiveText('');
          return;
        }
        if (segment.fromPlayback) {
          try { settleSlot?.abort?.abort(); } catch { /* ignore */ }
          // LOCAL ATTRIBUTION, BEFORE THE UPLOAD (J-079). Her own echo cleared
          // the bar by a hair — no frame inside this segment reached it with
          // room to spare — so it is HER playback and must not leave the
          // device. `isCompanionEcho` below stays the second line of defence
          // for the part a local level cannot prove.
          recordMicTrace(
            'segment:echo-local',
            `ms:${segment.ms} · peak:${segment.peak.toFixed(3)}${duringCompanion ? ' · during:companion' : ''}`,
          );
          setLiveText('');
          speechHoldTokenRef.current = null;
          // J-175 hard-stops on barge (no hold token). False echo must still
          // continue the cut reply from interrupted-turn storage — keep the
          // record so 「繼續」 still works (do not take()).
          const cut = loadInterruptedTurn();
          if (cut?.kind === 'answer') {
            speakAnswerResume(cut, false);
          }
          return;
        }
        // J-145 evidence: peak rides on the upload AND the mic trace so the
        // next phone check answers "was there audio?" without guessing.
        const peakNote = `ms:${segment.ms} · peak:${segment.peak.toFixed(3)} · voiced:${segment.voicedFrames}/${segment.totalFrames} · pcm:${segment.pcm}`;
        // iPhone: record → /stt, no AAC decode/gain hop. ChatGPT/Grok upload
        // the captured clip for transcription, then paint that transcript.
        // Quiet-but-real gain stays on non-Apple recorder paths.
        const uploadFinal = () => transcribeAudio(segment.blob, {
          lang,
          // J-199: a hung /stt must not hold the turn for 20s. 12s is long
          // enough for a real Whisper pass on a phone upload and short enough
          // to surface the retry hint instead of an endless loading state.
          timeoutMs: 12_000,
          peak: segment.peak,
          skipNormalize: isAppleTouchDevice(),
        });
        // J-198: if the settle cut survived, its request IS the final upload.
        // Wait on it (it started RECORDER_SETTLE_MS into the tail) instead of
        // paying the tail + a fresh Whisper round trip; fall back to a fresh
        // upload only if the speculative cut failed.
        const finalResult: Promise<SttResult> = settleSlot
          ? settleSlot.promise.then((early) => (early.ok ? early : uploadFinal()))
          : uploadFinal();
        void finalResult
          .then((result) => {
            if (!voiceIoRef.current.finalAllowed(segmentGenAtClose)) return;
            const resolvedAt = micClock();
            markCloseResolved(closeTimelineRef.current, resolvedAt);
            const sttMs = Math.max(0, Math.round(resolvedAt - segmentClosedAt));
            // J-225: the note now accounts for tap→close = lead + talk + tail +
            // sttWait, so the next live phone trace cannot hide its own lead.
            const timingTail = formatCloseTail(closeTimelineRef.current, {
              talkMs: segment.talkMs,
              tailMs: segment.tailMs,
            });
            const timedNote = `${peakNote} · sttWait:${sttMs}ms${timingTail}`;
            if (result.ok && result.text.trim()) {
              const heard = result.text.trim();
              // HER OWN VOICE IS NOT HIS (the echo trap). The measured-echo
              // bar is the first defence; this is the second, and the same
              // filter the recogniser path already uses. A segment that turns
              // out to be her own line must never become a chat turn — the
              // room would answer itself.
              if (isCompanionEcho(heard, companionLinesForEcho())) {
                recordMicTrace('segment:echo', `${timedNote}${duringCompanion ? ' · during:companion' : ''}`);
                setLiveText('');
                speechHoldTokenRef.current = null;
                const cut = loadInterruptedTurn();
                if (cut?.kind === 'answer') {
                  speakAnswerResume(cut, false);
                }
                return;
              }
              // THE FABRICATION GATE (J-080 / J-145). Local evidence and a
              // maintained artifact set decide whether this is really a turn —
              // never the recogniser alone. `voiced:0/N` cannot be turned into
              // a chat turn by any transcript, and the canonical Whisper
              // silence artifacts (「字幕志愿者 ?茜茜」, 「感??看」) are
              // dropped WHOLE. Silence is the correct behaviour: she must not
              // answer a sentence nobody said.
              const verdict = assessTranscript({
                text: heard,
                evidence: { voicedFrames: segment.voicedFrames, totalFrames: segment.totalFrames },
                recent: sttRecentRef.current,
                lang,
              });
              if (!verdict.accept) {
                // Honest UI: never paint the filtered fabrication. Always-on
                // stays live — a `fail` would kill the room's capture for a
                // quiet/ghost segment (J-102: heard-nothing is transient).
                // Calm inline miss only when local evidence says he tried
                // (J-161: idle ambient must not accuse "didn't hear you").
                sttRejectedTrace(verdict.reason, `${verdict.detail} · ${timedNote}`);
                setLiveText('');
                if (shouldPaintMicMissHint({
                  voicedFrames: segment.voicedFrames,
                  totalFrames: segment.totalFrames,
                  peak: segment.peak,
                })) {
                  paintMissHint();
                }
                speechHoldTokenRef.current = null;
                if (duringCompanion && cls === 'conversation') {
                  recordMicTrace('barge:continue-later', 'stt-reject');
                  sayLocal(continueLaterLine(lang), undefined, undefined, { history: false });
                }
                return;
              }
              sttRecentRef.current = rememberTranscript(sttRecentRef.current, verdict.normalised);
              clearMissHint();
              // Final Whisper is the authority: replace any provisional caption
              // with the same string send() will commit and the LLM will see.
              setLiveText(preferSelectedScript(commitHeardCaption(verdict.text), lang));
              recordMicTrace('segment:spoke', `${timedNote}${duringCompanion ? ' · during:companion' : ''}`);
              applyInterruption(verdict.text, cls, duringCompanion);
              return;
            }
            // Empty / no-speech from the Worker (silence peak or filtered
            // credits). Peak is in the trace so the phone check can answer
            // "was there audio?" without guessing. Always-on stays live.
            recordMicTrace(
              result.ok === false && result.error !== 'empty' ? 'segment:fail' : 'segment:empty',
              `${timedNote}${result.ok === false ? ` · stt:${result.error}` : ''}${result.rms != null ? ` · rms:${result.rms.toFixed(4)}` : ''}`,
            );
            setLiveText('');
            // J-161: ambient / idle VAD opens must not paint "didn't hear you"
            // when he never spoke. Only escalate when local frames show voice.
            if (shouldPaintMicMissHint({
              voicedFrames: segment.voicedFrames,
              totalFrames: segment.totalFrames,
              peak: segment.peak,
            })) {
              paintMissHint();
            }
            // J-175: after a conversation barge we hard-stopped (no hold). A
            // failed/empty STT must not silently resume the cut reply — offer
            // continue-later instead (owner: stop + ask continue later).
            speechHoldTokenRef.current = null;
            if (duringCompanion && cls === 'conversation') {
              recordMicTrace('barge:continue-later', 'stt-empty');
              sayLocal(continueLaterLine(lang), undefined, undefined, { history: false });
            }
          })
          .catch(() => {
            recordMicTrace('segment:threw', peakNote);
            setLiveText('');
          });
      },
    });
    engine = built;
    alwaysOnRef.current = built;
    // J-225: ARM THE CAPTURE NOW — NEVER WAIT FOR THE 3D MODEL.
    // J-198 only let a manual tap skip the model wait, so an auto start that
    // landed on the chat room still arming stayed silent: the owner tapped
    // (releasing the wait) and then spent ~2.5 s of `tap→close` before the
    // first voiced frame while the stream/worklet opened after the tap. The
    // held capture now opens in parallel with the model, already armed (with
    // its preroll) when he decides to speak. This removes the model wait from
    // `lead`; it does not shorten the anti-cut trail or the speech segment.
    const ok = await built.start();
    // A tap-off during either wait superseded this start: never arm a stream
    // the owner already turned off. (`stop()` retires an in-flight grant too —
    // see `sessionSeq` in lib/mic-always-on.ts.)
    if (gen !== alwaysOnGenRef.current) {
      built.stop();
      if (alwaysOnRef.current === built) alwaysOnRef.current = null;
      if (alwaysOnLeaseRef.current === lease) alwaysOnLeaseRef.current = null;
      if (!lease.released) lease.release();
      return false;
    }
    if (!ok) {
      recordMicTrace('always-on:failed');
      if (alwaysOnRef.current === built) alwaysOnRef.current = null;
      if (alwaysOnLeaseRef.current === lease) alwaysOnLeaseRef.current = null;
      if (!lease.released) lease.release();
      if (auto) dispatchMic({ type: 'turn-off' });
      return false;
    }
    return true;
  };

  const stopAlwaysOn = () => {
    const hadSession = Boolean(alwaysOnRef.current || alwaysOnLeaseRef.current);
    dropHeldCapture();
    if (hadSession) dispatchMic({ type: 'turn-off' });
  };

  /**
   * Bound the turn (lib/mic-tap.ts owns the numbers): a tap must always end in
   * a state the owner can see and act on. Without this, a capture that never
   * settles left the orb in `requesting` — no glow, no notice, no retry, i.e.
   * exactly the "completely dead button" he reported while the microphone was
   * fine. The timer cancels the wedged turn and says what happened; the next
   * tap is then a normal fresh attempt.
   */
  const clearTurnBounds = () => {
    if (turnBoundsRef.current) {
      clearTimeout(turnBoundsRef.current);
      turnBoundsRef.current = null;
    }
  };

  const armTurnBounds = () => {
    clearTurnBounds();
    turnStartedAtRef.current = Date.now();
    const tick = () => {
      turnBoundsRef.current = null;
      if (!recorderRef.current) return;
      const over: MicTurnWatchdog | null = micTurnOverrun(
        Date.now() - turnStartedAtRef.current,
        recorderPhaseRef.current === 'recording',
      );
      if (!over) {
        // Re-check on the shorter budget's granularity, not in a tight loop.
        turnBoundsRef.current = setTimeout(tick, 500);
        return;
      }
      // The turn is wedged: give the device back, drop the handle, and say so.
      // `onResult` is never coming, so this is the only place the ref can be
      // released — the bug this file shipped with.
      try { recorderRef.current?.cancel(); } catch { /* already gone */ }
      recorderRef.current = null;
      recorderPhaseRef.current = 'idle';
      recordMicTrace(`watchdog:${over}`);
      setMicDetail(formatMicDetail('recorder', over === 'open' ? 'open-timeout' : 'turn-timeout'));
      dispatchMic({ type: 'fail', issue: 'error' });
    };
    turnBoundsRef.current = setTimeout(tick, MIC_OPEN_TIMEOUT_MS);
  };

  const mic = () => {
    // Every tap is a fresh attempt: the previous raw detail and any old miss
    // hint must not linger over an attempt that has not run yet (J-197).
    setMicDetail(null);
    setMicRoute(null);
    clearMissHint();
    // J-215: a mic tap is a fresh turn/attempt — retire any stale silent-line
    // replay chip so it cannot sit over the mic after the user has recovered.
    dismissReplayHint();
    // J-102: THIS attempt was asked for by the owner. It is what earns the
    // failure notice if it fails; an automatic start never does.
    micUserAttemptRef.current = true;
    // ---- ALWAYS-ON (Apple touch): the held session is not a turn ----------
    // J-181: a tap never closes always-on. On live `.496` a press while the
    // engine existed and `isOn()` (true during getUserMedia as well as armed)
    // turned the held session off. iPhone arming is ~0.5–2 s, so a second
    // press could tear capture down before a sentence existed. Owner line:
    // mic#10 · tap→close 756ms · rule:always-on:closed · stop
    // Leaving the room still ends the session (`alwaysOnSessionMayClose`).
    //
    // A TAP IS ALWAYS A FRESH ATTEMPT (J-138). `track-ended` suspends the held
    // capture for the load so an automatic start cannot retry-loop, but iOS
    // ends a track for transient reasons too (a route change, an interruption,
    // the screen locking). Those must not cost him a reload, so the latch is
    // cleared here — one tap recovers the microphone.
    alwaysOnBrokenRef.current = false;
    // J-138: a tap is a fresh budget too. A restart that died twice is not a
    // reason for the NEXT attempt to refuse to try once.
    alwaysOnLossesRef.current = 0;
    if (alwaysOnSupported()) {
      const engine = alwaysOnRef.current;
      const tap = decideAlwaysOnTap({
        hasEngine: Boolean(engine),
        isOn: Boolean(engine?.isOn()),
      });
      if (tap === 'keep') {
        // Preparing, opening, or armed: he is pressing to be heard, not to
        // kill a capture that takes ~0.5–2 s to arm on iPhone.
        markMicTrace(engine?.isOn() ? 'always-on:keep' : 'always-on:preparing');
        if (!micTraceRef.current?.isOpen()) startMicTrace('tap:always-on');
        // J-225: a tap while a sentence is open CLOSES that utterance now
        // (tap-to-close) without tearing the held session down. There is no
        // model wait to release any more — the capture arms at entry.
        if (engine?.inSpeech?.() && engine.finishNow?.()) {
          markMicTrace('tap:finish');
        }
        return;
      }
      startMicTrace('tap:always-on');
      dispatchMic({ type: 'request' });
      try { primeAudioForChatEnter(); } catch { /* ignore */ }
      void startAlwaysOn();
      return;
    }
    // ONE decision table for every path (lib/mic-tap.ts). The old code had a
    // silent `return` here for a non-live recorder handle; that single branch
    // is what turned a repeated press into a permanently dead button.
    const plan = planMicTap({
      path: micPath === 'none' ? 'none' : micPath === 'recorder' ? 'recorder' : 'speech-recognition',
      captureBlocked: audioCap.captureBlocked,
      hasHandle: Boolean(recorderRef.current),
      recorderPhase: recorderPhaseRef.current,
    });
    // ---- iPhone Safari: record → /stt → transcript -------------------------
    if (plan.kind === 'stop') {
      // A turn IS recording: this tap ends it. One turn per tap, always.
      markMicTrace('tap:stop');
      recorderRef.current?.stop();
      return;
    }
    if (plan.kind === 'start') {
      // THE TRACE STARTS AT THE TAP, so every ending is measured from here and
      // names its rule. Nine reports said "it turns off"; this line answers
      // "which rule, and how many milliseconds after the tap".
      if (plan.discardHandle) recordMicTrace('tap-superseded');
      startMicTrace('tap:start');
      if (plan.discardHandle) {
        // A stale / never-settled / cancelled turn. Release it AND clear the
        // ref: a cancelled turn fires no `onResult`, so leaving the ref set is
        // what made every later tap do nothing at all.
        try { recorderRef.current?.cancel(); } catch { /* already gone */ }
      }
      recorderRef.current = null;
      recorderPhaseRef.current = 'idle';
      clearTurnBounds();
      dispatchMic({ type: 'reset' });
      // This tap is also the speaker's gesture on a phone that came back from
      // the background: prime the pooled element before we start recording.
      try { primeAudioForChatEnter(); } catch { /* ignore */ }
      // The settle wait can be awaited now; a newer tap supersedes it.
      void beginRecorderTurn();
      return;
    }
    if (plan.kind === 'unavailable') {
      // No recogniser AND no recorder: never light a dead button.
      startMicTrace('tap:unavailable');
      recordMicTrace('unavailable', plan.issue);
      setMicDetail(formatMicDetail('capability', plan.issue));
      dispatchMic({ type: 'fail', issue: plan.issue });
      return;
    }
    startMicTrace('tap:voice-mode');
    if (isMicLive(micStateRef.current)) {
      endVoiceMode('tap-toggle');
      return;
    }
    // Every tap is a fresh attempt. Moving to `requesting` clears any stale
    // `failed`/`off` state, so this control can never latch off with no action.
    dispatchMic({ type: 'request' });
    // After a mid-chat refresh this tap is the iPhone audio + mic gesture.
    try { primeAudioForChatEnter(); } catch { /* ignore */ }
    // Manual on must re-probe getUserMedia in THIS click — the gate gesture is
    // gone, and off left stopped tracks / play-and-record that block a bare
    // start. `reacquireMicForVoiceMode()` stops the previous Silero capture and
    // calls getUserMedia synchronously, before its first await, so the call
    // still belongs to the tap (Chrome/WebKit deny a post-await call).
    void (async () => {
      let probe: Awaited<ReturnType<typeof reacquireMicForVoiceMode>>;
      try {
        probe = await reacquireMicForVoiceMode();
      } catch {
        // The probe itself failed — stay tappable and say so.
        setMicDetail(formatMicDetail('permission-probe', 'threw'));
        dispatchMic({ type: 'fail', issue: 'error' });
        return;
      }
      if (probe.outcome === 'unsupported') {
        const issue = probe.issue ?? 'no-speech-api';
        setMicDetail(probe.detail ?? formatMicDetail('permission-probe', probe.errorName || issue));
        dispatchMic({ type: 'fail', issue });
        return;
      }
      if (probe.outcome === 'denied') {
        const issue = probe.issue ?? 'denied';
        dispatchMic({ type: 'fail', issue });
        // Actionable notice + retry; desktop Chrome gets the real
        // chrome://settings path, iPhone gets the Safari path. The raw detail
        // is recorded beside it so the notice can name the failing layer.
        setMicDetail(probe.detail ?? formatMicDetail('permission-probe', probe.errorName || issue));
        return;
      }
      try {
        if (!isMicLive(micStateRef.current)) await beginVoiceMode();
      } catch {
        setMicDetail(formatMicDetail('recognizer-direct', 'threw'));
        dispatchMic({ type: 'fail', issue: 'error' });
      }
    })();
  };

  // Copy for the failure notice is derived here so the render stays tiny.
  const micCopy = micIssue ? micIssueCopy(micIssue, lang, { device: micRoute }) : null;
  /**
   * J-102: the notice has to be EARNED (see `lib/mic-notice-policy.ts`). A
   * transient blip, or a failure the owner never asked for, stays quiet instead
   * of flashing an amber "mic not working" panel on arrival.
   */
  const micNoticeAllowed = micIssue
    ? micNoticeWanted(micIssue, {
        fromUserTap: micUserAttemptRef.current,
        consecutiveFailures: micFailStreakRef.current,
        envFact: micEnvFactRef.current,
      })
    : false;

  // A browser with NO way to hear at all must say so on arrival — never render
  // an inviting orb over a path that does not exist. iPhone Safari is NOT that
  // browser any more: its `recorder` path is real, so the notice stays away
  // until a recording actually fails (2026-12-07 owner report).
  useEffect(() => {
    if (micPath !== 'none') return;
    // J-102: this is a FACT about the browser, not a failed attempt, so it may
    // be reported without a tap (the one honest arrival notice that remains).
    micEnvFactRef.current = true;
    dispatchMic({
      type: 'fail',
      issue: audioCap.captureBlocked === 'no-capture' ? 'no-media-devices' : 'no-speech-api',
    });
  }, [dispatchMic, micPath, audioCap.captureBlocked]);

  // ---- a refused line becomes a TAP, never a banner (J-102) --------------
  // Owner: 「Still have those mic not working pop up. Delete them if they are
  // useless. Keep them or modify them if useful.」
  //
  // This used to be a second amber banner (the 「要撳一下先有聲」 sky panel)
  // claiming the slot beside the mic and sound notices. It was
  // TRUE but useless as a panel: the fix is one tap ANYWHERE, which the room
  // already has in `armReplayForGesture()` — the same path the 8 s no-audio
  // watchdog uses, painted by the small `replayHint` chip above the mic. So a
  // refused `play()` now arms that chip IMMEDIATELY (instead of a separate
  // paragraph), and the chip retires on a real playback start (`noteAudioPlayed`
  // → `dismissReplayHint`, both from `lib/voice.ts`). One cause, one surface.
  useEffect(() => {
    if (!isAppleTouchDevice()) return;
    const sync = (state: UnlockState) => {
      if (state.phase !== 'blocked') return;
      // 'unsupported' is a different failure (no <audio> at all) and cannot be
      // fixed by a tap, so it must not promise one.
      if (state.reason === 'unsupported') return;
      armReplayForGesture('speaker refused a line');
    };
    sync(audioUnlockState());
    return subscribeAudioUnlock(sync);
  }, []);

  // Grok-style: mic opens as soon as you enter chat (default ON). Do not wait
  // for the open cheer — cutCompanion:false keeps her greeting while listening.
  useEffect(() => {
    const scope = `${characterId}:${lang}`;
    if (micAutoScopeRef.current !== scope) {
      micAutoScopeRef.current = scope;
      if (!isMicLive(micStateRef.current)) {
        micAutoArmedRef.current = false;
        micOpenedThisMountRef.current = false;
      }
    }
    if (micAutoArmedRef.current) return;
    // ---- J-101: iPhone listens WITHOUT a tap -----------------------------
    // The owner (2026-12-12): 「no need to press the mic button since we have
    // turned on the mic at the settings page before go to chat room」. The mic
    // was granted in-gesture at the door (`micPreflightGrantedThisSession()`),
    // so the permission prompt is already answered for this session; a room
    // that still demanded a tap for every utterance was a policy, not a
    // platform limit. The ONE held capture now opens by itself once the model
    // is ready (`startAlwaysOn()` waits for it, so this cannot fight the load).
    if (alwaysOnSupported()) {
      if (!micPreflightGrantedThisSession()) return;
      micAutoArmedRef.current = true;
      const t = window.setTimeout(() => {
        if (alwaysOnRef.current) return;
        // J-102: an automatic capture is NOT the owner's attempt, so if it
        // fails it must not paint a "mic not working" panel.
        micUserAttemptRef.current = false;
        dispatchMic({ type: 'request' });
        void startAlwaysOn(true);
      }, 0);
      return () => clearTimeout(t);
    }
    // PC Chrome keeps the auto-open recogniser session exactly as shipped. The
    // per-turn recorder path NEVER auto-opens: a phone microphone must not start
    // without a tap, and a gesture-less getUserMedia can be refused silently by
    // WebKit.
    if (micPath !== 'speech-recognition') return;
    if (!listenSupported()) return;
    const preflight = micPreflightGrantedThisSession();
    if (!preflight) {
      const rec = getEntryGateRecord();
      // Stale "denied" must not permanently block default-open — Start re-probes
      // mic in-gesture; only skip when the device genuinely has no capture.
      // The stored "unsupported" is re-checked against THIS load's environment
      // (micEnvIssue), so an old non-secure/blocked probe can never latch the
      // mic off forever after a reload.
      if (rec?.mic === 'unsupported' && micEnvIssue()) return;
      // Hard refresh clears the in-memory Start gesture. Auto-opening on a
      // timeout is not a tap — iPhone then denies the mic and can wedge the button.
      if (isAppleTouchDevice()) return;
    }
    micAutoArmedRef.current = true;
    // Always open immediately once listen is supported. Never stall behind
    // OPEN_CHEER_MS — that felt like “mic not open at start”.
    const micDelay = 0;
    const t0 = window.setTimeout(() => {
      // J-102: automatic — a failure here is not something he asked for.
      micUserAttemptRef.current = false;
      if (!isMicLive(micStateRef.current)) void beginVoiceMode({ cutCompanion: false });
    }, micDelay);
    // One retry if listen never stuck (permission race after gate Allow).
    const t1 = window.setTimeout(() => {
      if (!micOpenedThisMountRef.current && !isMicLive(micStateRef.current)) {
        micUserAttemptRef.current = false;
        void beginVoiceMode({ cutCompanion: false });
      }
    }, micDelay + 700);
    return () => {
      clearTimeout(t0);
      clearTimeout(t1);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, characterId]);

  // ---- the room OWNS the audio session on Apple touch -------------------
  //
  // THE FIX FOR THE MIC DYING WHENEVER SHE SPEAKS (owner 2026-12-09).
  //
  // iOS gives a page one exclusive session, and `lib/audio-session.ts` already
  // refuses to write `playback` while a capture hold exists — it *remembers*
  // the request. But the hold it protects only lasted for ONE TURN, so between
  // turns the app wrote `playback` again (and applied any deferred request at
  // release). Per the W3C audio-session spec, setting a type other than
  // `play-and-record`/`auto` ENDS the microphone track, so every boundary was
  // a chance to lose the capture.
  //
  // So the room takes its own hold for as long as it is mounted. One session
  // type for the whole chat room, chosen once: her voice and the capture
  // coexist under `play-and-record`, which is exactly what the type is for.
  // Routing is solved in `lib/audio-output.ts` (latch + pin-before-play), NOT
  // by flipping the session type — that trade is what killed the mic.
  useEffect(() => {
    if (typeof navigator === 'undefined') return;
    if (!isAppleTouchDevice()) return;
    const hold = holdCaptureAudioSession('chat-room');
    return () => {
      if (alwaysOnSessionMayClose('leave-room')) stopAlwaysOn();
      releaseCaptureAudioSession(hold);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- a route change is a new acoustic world ---------------------------
  //
  // With the capture held while she speaks, the level her own voice leaks into
  // the microphone depends on the CURRENT route (earpiece vs speaker vs a
  // Bluetooth set that just connected). After a route change the old echo bar
  // and the old level are both stale, so the analyser is ignored for one guard
  // beat (`holdEchoGuard`) instead of that transition being read as his voice.
  useEffect(() => {
    if (typeof navigator === 'undefined') return;
    const md = navigator.mediaDevices as MediaDevices | undefined;
    if (!md || typeof md.addEventListener !== 'function') return;
    const onDeviceChange = () => {
      markMicTrace('route:changed');
      alwaysOnRef.current?.holdEchoGuard?.();
    };
    md.addEventListener('devicechange', onDeviceChange);
    return () => md.removeEventListener('devicechange', onDeviceChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- one audio problem, one message -----------------------------------
  // The room's mic notice wins the shared slot; the "sound is off" banner
  // (`RequireChatAudio`) yields while it is up, so a single failure produces a
  // single surface instead of the two the owner saw (top and bottom).
  useEffect(() => {
    if (!micIssue) return;
    claimAudioAttention('mic');
    return () => releaseAudioAttention('mic');
  }, [micIssue]);

  // J-215: the tap-to-replay hint lives in the SAME one-attention-slot store
  // (mic > replay > speaker > sound), so it can never float over the mic button
  // or stack beside the mic/sound notices. A genuine silent line still earns
  // it; a cut reply or hidden tab no longer does (see lib/replay-notice.ts).
  useEffect(() => {
    if (!replayHint) return;
    claimAudioAttention('replay');
    return () => releaseAudioAttention('replay');
  }, [replayHint]);

  // iOS/WebKit kills a live speech session when the page is backgrounded, the
  // screen locks, or the tab is hidden. Nothing reconciled that: the machine
  // stayed armed over a recognizer that no longer existed, so the next tap ran
  // endVoiceMode() (OFF) instead of turning the mic on — the mic could not be
  // turned back on. Owner 2026-12-05: "The mic button and mic still does not
  // work".
  //
  // BUT A HIDDEN BLIP IS NOT A DEAD SESSION (owner 2026-12-09:
  // 「我再開他又自己關掉」 — it closes again on every re-open). The old handler
  // ended the turn the instant `document.hidden` was true. On a phone that flag
  // flips for a single frame for reasons that do not kill a capture (the
  // permission sheet, an app-switcher preview, a call banner, WebKit's own
  // backgrounding). The rule now lives in `lib/mic-lifecycle.ts`: a hide must
  // PERSIST for `MIC_HIDDEN_GRACE_MS`, a `visible` cancels it, a late timer
  // re-reads the document instead of trusting its own lateness, and `pagehide`
  // still ends immediately.
  const micLifecycleRef = useRef<MicLifecycleWatch | null>(null);
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const watch = createMicLifecycleWatch({
      isHidden: () => document.hidden === true,
      now: () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
      graceMs: MIC_HIDDEN_GRACE_MS,
      onEvent: (tag, note) => markMicTrace(`lifecycle:${tag}`, note),
      onHiddenSettled: (hiddenMs) => {
        if (isMicLive(micStateRef.current)) {
          endVoiceMode('lifecycle-hidden', `hidden:${Math.round(hiddenMs)}ms`);
        }
      },
      onPageHide: () => {
        if (isMicLive(micStateRef.current)) endVoiceMode('lifecycle-pagehide');
      },
    });
    micLifecycleRef.current = watch;
    const onVis = () => watch.visibility();
    const onHide = () => watch.pageHide();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', onHide);
      watch.stop();
      micLifecycleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => subscribeMiniGameOpen(beginActionGame), [beginActionGame]);
  // ---- star screen quit ? full teardown ----------------------------------
  // The only place the observing-star bed is taken down. Owner 2026-12-01:
  // "it will not jump back to normal chat room". `endPerformanceMusic()` halts
  // the clip bed (`bed-observing-star`) AND ends the performance session, so
  // nothing can restart it; `showTrack(null)` drops the now-playing chip;
  // `stopSpeaking()` cuts her intro line if it is still talking; the clearMove
  // pair hands the body back to the normal chat idle.
  useEffect(
    () =>
      subscribeStarSceneExit(() => {
        stopSpeaking();
        endPerformanceMusic();
        showTrack(null);
        clearMove();
        clearPerfMotionProfile();
      }),
    [],
  );
  useEffect(() => {
    setMiniGameChromeHidden(actionGame != null);
    return () => setMiniGameChromeHidden(false);
  }, [actionGame]);

  // Title screen and play replace the chat room: no history, no mic orb, no input.
  if (actionGame) {
    return (
      <MiniGameOverlay
        key={actionGame}
        kind={actionGame}
        lang={lang}
        onEmotion={(ev) => applyContentMood(ev.hints)}
        onExit={(result) => {
          actionGameRef.current = false;
          setActionGame(null);
          sayLocal(result.line, result.hints);
        }}
      />
    );
  }

  // Star screen parity with the minigames: the stage owns the room, so the
  // history, mic orb and composer must not be rendered into the star field
  // (owner: "hide other functions buttons or will have mixed"). This component
  // stays mounted so the quit teardown effect above still runs.
  if (starSceneActive) return null;

  /**
   * MOVIE SUBTITLES, ONE SOURCE, ONE TEXT (owner 2026-12-11: "the speech should
   * sync with the chat history. Like a caption of movie"). Whatever is painted
   * under the history is the clause she is on RIGHT NOW:
   *   · the clause a tier dispatched when its audio started (per gTTS chunk,
   *     per synth clause, or the neural clause clock);
   *   · before the first clause lands (a chunk still downloading, a queued job,
   *     a slow tier) the opening clause of the line she is speaking;
   *   · a live stream draft only while she is actually talking.
   * The bubble body is hidden only when there IS this text to stand in for it —
   * an empty history with her voice running was the owner's whole report.
   */
  // J-170 / Bible 39: caption = what is audible now (speechCaption on audio start).
  const liveSubtitleText = speechCaption.trim();

  return (
    <div
      ref={dockRef}
      data-testid="chat-dock"
      className="pointer-events-auto relative mx-auto flex w-full max-w-2xl flex-col items-center gap-1.5 px-4 pb-4"
    >
      {/* Owner 2026-12-08: "Please show the app version at chat room as well",
          placement "Middle top", size "tiny". Pinned to the panel root (not the
          history scrim, not either rail column), so scrolling the log or the
          idle/poke chips can never carry it away. Safe-area top padding keeps
          it clear of the iPhone notch / dynamic island. Tap copies the build
          string (LiveRevisionBadge owns that). */}
      <div
        data-testid="chat-room-revision"
        className="pointer-events-none absolute left-1/2 top-2 z-20 flex -translate-x-1/2 justify-center"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <LiveRevisionBadge
          id="amoji-chat-revision"
          className="pointer-events-auto rounded-full bg-black/30 px-1 font-mono text-[11px] leading-none text-white/35 [&>button]:text-[11px]"
          lang={lang}
        />
      </div>
      {/* boxless history — fully opaque messages; only the on-screen height
          fades (bottom line 100%, each line a step dimmer). Scrolling an
          old line DOWN into the bright zone makes it crisp and readable. */}
      {/* Scrim plate (.chat-history-scrim in globals.css): ONE continuous
          bottom-strong grey behind the whole log. It must live on this
          wrapper — the scroll box's own mask-image (the word fade) would
          erase the grey along with the words. */}
      <div className="chat-history-scrim">
      <div
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
          nearBottomRef.current = atBottom;
          setPinnedBottom(atBottom);
        }}
        className="pointer-events-auto w-full touch-pan-y select-text space-y-2.5 overflow-y-auto overscroll-contain px-2 pb-1 pt-6 [-webkit-user-select:text] [user-select:text] [-webkit-mask-image:linear-gradient(to_bottom,transparent_0%,rgba(0,0,0,0.2)_22%,rgba(0,0,0,0.4)_40%,rgba(0,0,0,0.6)_56%,rgba(0,0,0,0.8)_72%,black_90%)] [mask-image:linear-gradient(to_bottom,transparent_0%,rgba(0,0,0,0.2)_22%,rgba(0,0,0,0.4)_40%,rgba(0,0,0,0.6)_56%,rgba(0,0,0,0.8)_72%,black_90%)]"
        style={{ maxHeight: '17vh' }}
      >
        {history.length === 0 && <p className="text-center text-white/40">{t(lang, 'sayHi', { name: characterName })}</p>}
        {/* J-134: real turns only. The transient '…' wait row still exists in
            state (commitReply swaps it in place), but it is never a message in
            the box — see `visibleChatTurns()`. */}
        <ChatHistoryRows
          turns={history}
          lang={lang}
          accent={accent}
          characterName={characterName}
          pinnedBottom={pinnedBottom}
          voicedRowId={voicedRowId}
          instantFullRowId={instantFullRowId}
          spokenLines={spokenClauses}
        />
        {/* J-211: when a committed reply row owns the voice, its progressive
            spoken lines are painted inside that row — do not paint the same
            caption again in the separate live blocks. Lines spoken without a
            row (e.g. continue-later) still use the live blocks below. */}
        {!voicedRowId && captionLadder.map((line, i) => (
          <div key={`cap-settled-${i}-${line.slice(0, 12)}`} className="text-left" data-testid="speech-caption-settled">
            <p className="text-white/70">{line}</p>
          </div>
        ))}
        {!voicedRowId && liveSubtitleText ? (
          <div className="text-left" data-testid="speech-caption-front">
            <p
              className="text-white/95 italic"
              data-testid="speech-caption"
              aria-live="polite"
              aria-atomic
            >
              {liveSubtitleText}
            </p>
          </div>
        ) : null}
        {/* r81 — the words you're speaking RIGHT NOW: italic + slightly dimmed
            in your accent colour, replaced by the committed message the
            instant the ~1s silence endpoint sends it, exactly like ChatGPT. */}
        {liveText.trim() && (
          <div className="text-right">
            <p className="italic opacity-75" style={{ color: accent }}>{liveText}</p>
          </div>
        )}
        {/* J-145 — calm miss only. Never a fabricated Whisper credit line. */}
        {!liveText.trim() && missHint ? (
          <div className="text-right" data-testid="mic-miss-hint">
            <p className="italic opacity-60 text-white/70">{missHint}</p>
          </div>
        ) : null}
        {waitBarVisible && (
          /* J-134 / J-211: the box shows the wait BAR only, and it is ONE
             stable element from wait start through the gap before the first
             voiced clause. No loading/status words are painted here; the
             phase line survives only as the status region's aria-label. The
             wait audio is pre-recorded clips (waiting-phase.ts) cut the
             instant real reply speech starts. */
          <ChatWaitStatus lang={lang} characterName={characterName} label={waitPhaseLabel} />
        )}
        {/* Crisis guard fired on the last turn: the fixed reply is above, and
            this card carries the tap-through to the helplines. It stays until
            the next message so it cannot be missed by a scroll. */}
        {crisisCard && (
          <div
            data-testid="crisis-card"
            className="rounded-2xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-left"
          >
            <p className="text-xs font-semibold text-rose-50">{t(lang, 'safetyCrisisTitle')}</p>
            <Link
              href="/rules#setup-safety-helplines"
              className="mt-1 inline-block text-xs text-pink-200 underline-offset-4 hover:underline"
            >
              {t(lang, 'safetyOpenPage')}
            </Link>
          </div>
        )}
      </div>
      </div>

      {/* input row — ChatGPT-style hero mic with the living emotion orb.
          r136: z-10 — the lower-third scroll pad below is absolute + z-0 and
          renders AFTER this row; at equal stacking level the later DOM node
          wins, so the pad used to paint over and swallow every tap on the
          mic and the text field. z-10 puts the row back on top. */}
      {nowPlaying && (
        <div
          data-now-playing={nowPlaying}
          data-clip-state={clipState ?? 'starting'}
          className="pointer-events-none z-20 flex items-center gap-1.5 self-start rounded-full border border-white/20 bg-black/80 px-3 py-1 text-xs font-medium text-white shadow-[0_8px_24px_-10px_rgba(0,0,0,0.9)]"
        >
          <span aria-hidden>{'\u266A'}</span>
          <span>{nowPlaying.replace(/^\u266A\s*/, '')}</span>
        </div>
      )}
      {/* J-022 — owner's phase button (owner 2026-12-31, verbatim):
          "use both A and B, give me a phase button in the chat room and let me
           select which one is better".
          Phase A = streaming handoff (character stays still); Phase B = CORS
          files (dance / lip-sync / sing, the default). Choice persists in Prefs. */}
      <ChatMusicPhaseBar
        lang={lang}
        phase={musicPhase}
        streamQuery={streamQuery}
        onToggle={toggleMusicPhase}
        onStreamQueryChange={setStreamQuery}
      />
      {/* Owner 2026-12-07: one numbered chip per owner song / listen track /
          dance move, always in the chat room. The ≡ chip opens the full list.
          Nothing is pre-deleted — he decides by number. */}
      <ChatMusicRail
        lang={lang}
        phase={musicPhase}
        activeId={activeMusicRailId}
        disabled={busy}
        notice={musicRailNotice ? musicRailNotice.text : null}
        onDismissNotice={() => dispatchMusicRailNotice({ type: 'dismiss' })}
        onPick={playMusicRailEntry}
      />
      {musicPicks && musicPicks.length > 0 && (
        <div
          data-testid="music-pick-rail"
          role="list"
          aria-label="Song picks"
          className="relative z-20 flex w-full min-w-0 gap-1.5 overflow-x-auto overscroll-x-contain pb-0.5 [scrollbar-width:none] [touch-action:pan-x] [-webkit-overflow-scrolling:touch] [&::-webkit-scrollbar]:hidden"
        >
          {musicPicks.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="listitem"
              data-music-pick={opt.id}
              disabled={busy}
              onClick={() => playMusicPick(opt)}
              className="shrink-0 rounded-full border border-white/25 bg-black/70 px-3 py-1.5 text-left text-xs font-medium text-white/95 shadow-[0_6px_18px_-10px_rgba(0,0,0,0.85)] transition active:scale-95 disabled:opacity-40"
            >
              <span className="block max-w-[10rem] truncate">{opt.title}</span>
              <span className="block text-[10px] font-normal text-white/55">{opt.genre}</span>
            </button>
          ))}
        </div>
      )}
      {/* Time-ask location consent (owner 2026-11-26). Shown before the
          browser geolocation prompt; Skip still answers from the device zone. */}
      {timeGeoAsk && (
        <div
          data-testid="time-geo-ask"
          role="group"
          aria-label={t(lang, 'timeGeoAskBody')}
          className="relative z-20 w-full rounded-2xl border border-white/20 bg-black/80 p-3 text-white shadow-[0_10px_30px_-12px_rgba(0,0,0,0.9)]"
        >
          <p className="text-xs leading-relaxed text-white/85">{t(lang, 'timeGeoAskBody')}</p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              data-testid="time-geo-allow"
              className="ui-btn h-9 flex-1 rounded-full bg-white text-xs font-semibold text-black"
              onClick={() => {
                const pending = timeGeoAsk;
                setTimeGeoAsk(null);
                if (!pending) return;
                // Browser geolocation is only ever called from this Allow tap.
                void (async () => {
                  try {
                    await probeLocationForLocalTime();
                  } catch {
                    markTimeLocationAsked();
                  }
                  answerTimeAsk({ prompt: pending.prompt, facet: pending.facet });
                })();
              }}
            >
              {t(lang, 'timeGeoAllow')}
            </button>
            <button
              type="button"
              data-testid="time-geo-skip"
              className="ui-btn h-9 flex-1 rounded-full border border-white/25 bg-white/10 text-xs font-semibold text-white"
              onClick={() => {
                const pending = timeGeoAsk;
                setTimeGeoAsk(null);
                // Remember the decline this tab — never ask again.
                markTimeLocationAsked();
                if (pending) answerTimeAsk({ prompt: pending.prompt, facet: pending.facet });
              }}
            >
              {t(lang, 'timeGeoSkip')}
            </button>
          </div>
        </div>
      )}
      {/* Demo-phase chips: one-tap tutorials (weather / dance / sing…) for
          users who would rather not talk or type — especially on iPhone.
          Hidden in Story Mode so the room does not feel like chat skill chrome. */}
      <div className="relative z-10 flex w-full flex-col gap-1.5">
        {!loadStorySession() && !musicPicks?.length && (
          <DemoPhaseRail
            lang={lang}
            orderSeed={demoPhaseOrderSeed}
            disabled={busy}
            onWarmStory={() => {
              void warmClassicFairyTaleCache();
            }}
            onPick={(prompt, id) => {
              // Demo chips are one-topic tutorials — never carry a pending
              // showcase/tutorial offer into the same beat as the chip reply.
              pendingOfferRef.current = null;
              // A new chip tap retires any unanswered Time location card.
              setTimeGeoAsk(null);
              // Stars hide the chat chrome. Any other chip must leave that
              // scene first, or the next tap has nowhere to answer.
              if (id !== WATCHING_STARS_DEMO_ID) onWatchingStarsActive?.(false);
              // A new chip owns the turn. A slow weather/news fetch from the
              // previous chip must not land on yoga, kung fu, or stretch.
              const chipGen = ++sendGenRef.current;
              pendingDemoPhaseRef.current = id;
              // Advance library rotation so repeat music/dance/sing taps
              // keep changing beds even when a facet wraps around.
              if (
                id === 'music' ||
                id === 'listenMusic' ||
                id === 'listenSong' ||
                id === 'singSong' ||
                id === 'dance' ||
                id === 'sing'
              ) {
                laughCountRef.current += 1;
              }
              if (id === 'listenMusic' || id === 'listenSong' || id === 'singSong') {
                lastActivityRef.current = Date.now();
                touchIdle();
                userHasSpokenRef.current = true;
                reengageStageRef.current = 0;
                idleAutoAfterUserRef.current = true;
                setHistory((h) => [...h, { id: newMessageId('user'), role: 'user', content: prompt }]);
                feedUtterance(prompt);
                stopSpeaking();
                const ask = resolveMusicAsk(prompt);
                // J-022 Phase A: a demo chip tap routes to the streaming
                // handoff (new tab) and keeps the character still.
                if (planMusicPhase(musicPhaseRef.current, ask.kind).route === 'stream') {
                  routeStreamingMusic(prompt, {
                    kind: ask.kind,
                    openTab: true,
                    fallback: ask.style ?? null,
                  });
                  return;
                }
                if (ask.mode === 'random' && (ask.kind === 'music' || ask.kind === 'song' || ask.kind === 'dance')) {
                  setMusicPicks(null);
                  perfCountRef.current += 1;
                  musicRailTapAtRef.current = Date.now();
                  pendingMusicFallbackRef.current = null;
                  dispatchMusicRailNotice({ type: 'clear' });
                  const styleForBed = ask.style ?? musicAskStyleWithContext(prompt);
                  const showKind = musicAskShowKind(ask.kind);
                  // J-221: a chip tap is the SAME rotation contract as the typed
                  // ask below — consecutive taps never replay the same song /
                  // music track. A voice with one recording sings a fresh live
                  // ditty on the next tap instead of replaying it.
                  if (
                    ask.kind === 'song'
                    && songRotationExhausted({
                      gender: characterGender,
                      previousId: lastSongClipIdRef.current,
                      played: playedSongClipIdsRef.current,
                    })
                  ) {
                    const ditty = nextSingDitty(characterId, lang);
                    const sung = fitAssistantReply(ditty.lyrics.join(' '), lang);
                    musicRailTapAtRef.current = 0;
                    startPerformanceMusic('band', characterId, 24_000);
                    sayLocal(ditty.line, { joy: 0.62 });
                    sing(sung, characterId, lang);
                    notifySpeaking(sung);
                    feedUtterance(sung);
                    startLiveSingShow(24_000);
                    setHistory((h) => [...h, { role: 'assistant', content: sung }]);
                    return;
                  }
                  const songPick = ask.kind === 'song'
                    ? nextSongPick({ gender: characterGender, previousId: lastSongClipIdRef.current, seed: 0 })
                    : null;
                  if (!songPick && ask.kind === 'song') {
                    musicRailTapAtRef.current = 0;
                    sayLocal(musicAskCannotPlayLine(lang), { sadness: 0.2 });
                    return;
                  }
                  if (songPick?.clipId) {
                    lastSongClipIdRef.current = songPick.clipId;
                    playedSongClipIdsRef.current.add(songPick.clipId);
                  }
                  beginShow(
                    showKind,
                    18_000,
                    undefined,
                    nextMusicAskSeed(ask.kind),
                    ask.kind === 'music',
                    styleForBed,
                    undefined,
                    songPick
                      ? { clipId: songPick.clipId, title: songPick.title, genre: songPick.genre, immediate: true, textIntro: true }
                      : ask.kind === 'music'
                        ? { listenFocus: true, immediate: true, textIntro: true }
                        : { immediate: true, textIntro: true },
                    musicAskListenOnly(ask.kind, ask),
                    undefined,
                    ask.kind === 'song' ? 'sing' : ask.kind === 'dance' ? 'dance' : 'listen',
                  );
                  return;
                }
              }
              if (id === 'story') {
                // Classic public-domain bank — vary length; skip thin LLM stub.
                void warmClassicFairyTaleCache();
                lastActivityRef.current = Date.now();
                touchIdle();
                userHasSpokenRef.current = true;
                reengageStageRef.current = 0;
                lastTopicalContentAtRef.current = Date.now();
                idleAutoAfterUserRef.current = true;
                setHistory((h) => [...h, { id: newMessageId('user'), role: 'user', content: prompt }]);
                feedUtterance(prompt);
                const n = demoPhaseFacetIndex('story', lang, prompt);
                const tale = pickClassicFairyTaleForIntent(lang, n, prompt, resolvedClassicFairyTales());
                sayLocal(
                  formatTaleForSpeech(tale, lang),
                  { ...STORY_SPEECH_HINTS },
                  undefined,
                  { rateBias: STORY_SPEECH_RATE_BIAS },
                );
                return;
              }
              if (id === 'time') {
                lastActivityRef.current = Date.now();
                touchIdle();
                userHasSpokenRef.current = true;
                reengageStageRef.current = 0;
                lastTopicalContentAtRef.current = Date.now();
                idleAutoAfterUserRef.current = true;
                setHistory((h) => [...h, { id: newMessageId('user'), role: 'user', content: prompt }]);
                feedUtterance(prompt);
                stopSpeaking();
                const facet = demoPhaseFacetIndex('time', lang, prompt);
                const ask = { prompt, facet };
                // Owner 2026-11-26: ask for location in-app FIRST, and only
                // call navigator.geolocation from the Allow tap. A granted
                // permission (or a prior answer this tab) answers at once.
                void (async () => {
                  const permission = await browserGeolocationPermission();
                  if (timeLocationGate({ permission }) === 'ask') {
                    setTimeGeoAsk(ask);
                    return;
                  }
                  answerTimeAsk(ask);
                })();
                return;
              }
              if (id === WATCHING_STARS_DEMO_ID) {
                lastActivityRef.current = Date.now();
                touchIdle();
                userHasSpokenRef.current = true;
                reengageStageRef.current = 0;
                idleAutoAfterUserRef.current = false;
                setHistory((h) => [...h, { id: newMessageId('user'), role: 'user', content: prompt }]);
                feedUtterance(prompt);
                stopSpeaking();
                pendingOfferRef.current = null;
                setMusicPicks(null);
                const starsVariant = demoPhaseFacetIndex(WATCHING_STARS_DEMO_ID, lang, prompt);
                laughCountRef.current += 1;
                onWatchingStarsActive?.(true);
                applyContentMood({ contentment: 0.55, joy: 0.28 });
                beginShow(
                  'dance',
                  90_000,
                  undefined,
                  laughCountRef.current,
                  true,
                  'chill',
                  undefined,
                  { clipId: WATCHING_STARS_BED_CLIP_ID, genre: 'chill' },
                  true,
                  watchingStarsIntroLine(lang, starsVariant),
                );
                return;
              }
              if (id === 'weather' || id === 'news' || id === 'aiNews') {
                // J-199: clientLiveContext calls locate() synchronously in this
                // tap (one getCurrentPosition, not three). `fromGesture` clears
                // a stale deny flag so a granted permission is used again.
                // (No separate primeLocationForChatEnter call here.)
                lastActivityRef.current = Date.now();
                touchIdle();
                userHasSpokenRef.current = true;
                reengageStageRef.current = 0;
                lastTopicalContentAtRef.current = Date.now();
                idleAutoAfterUserRef.current = true;
                setHistory((h) => [...h, { id: newMessageId('user'), role: 'user', content: prompt }]);
                feedUtterance(prompt);
                // J-147: a live-context card (weather / news) cuts her mid-answer
                // too, so it stores the cut like every other user cut — 「繼續」
                // must be able to bring back what this interrupted. Same guard as
                // the recognizer and recorder paths.
                preserveCutNow();
                stopSpeakingForInterrupt();
                void clientLiveContext(prompt, lang, undefined, { fromGesture: true }).then((live) => {
                  if (chipGen !== sendGenRef.current) return;
                  const raw = live.spoken?.trim() ?? '';
                  const line = raw
                    ? scrubLiveFactsSpoken(stripOfftopicAbilityTack(raw, prompt))
                    : '';
                  const fallback = id === 'weather'
                    ? SHOWCASE_START[lang].weather
                    : SHOWCASE_START[lang].news;
                  const spokenRaw = line || fallback;
                  // Weather is a fact read, not a headline. The news disclaimer
                  // made 「今日天氣點呀？」 end with 「呢句係我而家搵到嘅標題…」.
                  const spoken = keepSelectedCharacterName(fitAssistantReply(
                    id === 'weather' ? spokenRaw : newsSpokenHonestTell(lang, spokenRaw),
                    lang,
                  ), characterSpeechName ?? characterName);
                  // A news chip re-dispatch must not say the same story twice.
                  // Weather is allowed to repeat — same numbers, user asked again.
                  if (id !== 'weather' && !claimFactLineOnce(live.newsKey || spoken)) return;
                  noteTurn(prompt, spoken);
                  onMemCountRef.current?.(memorySummaryCount());
                  sayLocal(spoken);
                });
                return;
              }
              if (isTopicalContentTurn(prompt)) {
                lastTopicalContentAtRef.current = Date.now();
                idleAutoAfterUserRef.current = true;
              }
              void send(prompt);
            }}
          />
        )}
      {/* ONE ATTENTION SLOT, IN FLOW (owner 2026-12-09, J-082; J-093 folds the
          speaker gate in). Every "one audio problem, one message" surface lives
          here — speaker gate, mic notice and the sound banner — and each one
          renders through `lib/audio-attention.ts`, so at most one NOTICE is
          visible (the mic trace is a quiet caption, not a notice). They are
          laid out in the dock, never `fixed` over the rail columns, so the
          winning surface pushes the composer down instead of covering a
          control. Its height is what `ChatPanel` measures and publishes as
          `--amoji-chat-clear-bottom`. */}
      <div data-testid="chat-attention-slot" className="flex w-full flex-col items-center gap-1.5">
      {/* J-102: the speaker banner is GONE. A refused line now arms the small
          tap-to-replay chip above the mic (see the effect near `armReplayFor
          Gesture`), because the fix was always one tap anywhere — never a
          second amber paragraph claiming the same slot as the mic and sound
          notices. The chip retires on the next real playback start. */}
      {/* THE ENDING LINE (owner 2026-12-09). One selectable line, phone only:
          `mic#3 · tap→close 1180ms · rule:lifecycle-hidden · hidden:1240ms`.
          Every turn now says which rule ended it and how long it lived, so the
          next report is a measurement instead of an impression. Kept off
          desktop, whose microphone path is not the one under diagnosis.
          J-093: a quiet CAPTION, not a notice — no box, no background and no
          live region, so it cannot inflate the count of audio popups he sees. */}
      {micTraceLine && isAppleTouchDevice() && (
        <p
          data-testid="mic-turn-trace"
          data-mic-turn={micTraceLine}
          className="w-full select-all break-words px-1 text-center text-[10px] leading-tight text-white/40"
        >
          {micTraceLine}
        </p>
      )}
      {/* J-215: a genuinely silent line's tap-to-replay hint. In flow in the
          attention slot (never absolutely positioned over the mic button) and
          pointer-events-none so a tap still reaches the mic/controls; it hides
          behind a real mic failure and outranks the vaguer sound banner. */}
      {replayHint && audioAttentionAllows('replay', audioAttention) && (
        <div
          data-testid="replay-hint"
          role="status"
          aria-live="polite"
          className="pointer-events-none w-full rounded-2xl border border-white/15 bg-black/70 px-3 py-1.5 text-center text-xs font-medium text-white shadow-[0_8px_30px_-8px_rgba(0,0,0,0.9)]"
        >
          {t(lang, 'replayHint')}
        </div>
      )}
      {/* Mic failure notice — the hero mic ALWAYS stays tappable. This says
          why it did not open and offers Retry / Reload (an iPhone denial also
          names the real Settings path). Never rendered from a latch: mic()
          clears it on every tap and a successful open clears it again. */}
      {micIssue && micCopy && micNoticeAllowed && audioAttentionAllows('mic', audioAttention) && (
        <div
          data-testid="mic-issue"
          data-issue={micIssue}
          role="status"
          aria-live="polite"
          className="relative z-20 w-full rounded-2xl border border-amber-300/35 bg-amber-300/10 px-3 py-2 text-left text-xs leading-relaxed text-amber-50"
        >
          <p className="font-semibold">?? {micCopy.title}</p>
          <p className="mt-0.5 text-amber-50/85">{micCopy.body}</p>
          {micCopy.steps.length > 0 && (
            <ol
              data-testid="mic-issue-steps"
              className="mt-1 list-decimal space-y-0.5 pl-4 text-amber-50/85"
            >
              {micCopy.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          )}
          {micDetail ? (
            <p
              data-testid="mic-detail"
              data-mic-detail={micDetail}
              className="mt-1 break-words text-[10px] leading-tight text-amber-50/45"
            >
              {micDetail}
            </p>
          ) : null}
          <div className="mt-2 flex flex-wrap gap-2">
            {micCopy.retry && (
              <button
                type="button"
                data-testid="mic-issue-retry"
                onClick={() => mic()}
                className="ui-btn rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-black"
              >
                {micCopy.retry}
              </button>
            )}
            {micCopy.reload && (
              <button
                type="button"
                data-testid="mic-issue-reload"
                onClick={() => { try { window.location.reload(); } catch { /* ignore */ } }}
                className="ui-btn rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white"
              >
                {micCopy.reload}
              </button>
            )}
          </div>
        </div>
      )}
      {/* The single sound-off surface renders in the SAME slot; precedence
          (`mic > replay > speaker > sound`) is the settled
          `lib/audio-attention.ts` decision, and only one can be visible. */}
      <ChatSoundOffNoticeSlot />
      </div>
      <div className="relative flex w-full items-center gap-2.5">
        {/* J-152 — no resume/continue chip. Owner 2026-12-15: continue is
            triggered by speaking 「繼續」 / keep going / resume the song to the
            LLM, not by a button. `resumeInterrupted(text)` in `send` owns it. */}
        {/* r119/J-215: the replay hint now renders IN FLOW in the attention
            slot above this row (data-testid="replay-hint"), never as an
            absolute chip over the mic button. */}
        {/* r84: NO backdrop-filter on this button. WebKit frosts the whole
            RECTANGULAR border-box of a backdrop-filter element no matter the
            border-radius (r62's overflow:hidden only cured some iOS builds),
            which was the persistent "square behind the circle". Solid
            bg-black/55 keeps the same readability with zero blur — nothing
            rectangular is rendered at all. */}
        <button
          type="button"
          onClick={() => mic()}
          data-mic-issue={micIssue ?? undefined}
          data-mic-state={micState.phase}
          aria-busy={micOpening || undefined}
          title={
            micIssue === 'no-speech-api'
              ? t(lang, 'micVoiceUnavailable')
              : micOpening
                ? t(lang, 'micOpening')
                : listening
                  ? t(lang, 'micTitle')
                  : micDismissed
                    ? t(lang, 'micOff')
                    : t(lang, 'micTitle')
          }
          aria-label={
            micIssue === 'no-speech-api'
              ? t(lang, 'micVoiceUnavailable')
              : micOpening
                ? t(lang, 'micOpening')
                : listening
                  ? t(lang, 'micTitle')
                  : micDismissed
                    ? t(lang, 'micOff')
                    : t(lang, 'micTitle')
          }
          aria-pressed={listening}
          className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-black/55 transition active:scale-95"
          style={
            micOpening
              ? {
                  // The tap landed and the capture is opening. A cool ring that
                  // is clearly NOT the live blue glow — never claim "listening".
                  boxShadow: 'inset 0 0 0 2px rgba(88,166,255,0.45), 0 0 18px -8px rgba(88,166,255,0.7)',
                }
              : listening
              ? {
                  // voice mode ON — ChatGPT-blue glow, no border line
                  boxShadow: '0 0 30px -2px rgba(88,166,255,0.85), 0 0 70px -14px rgba(88,166,255,0.5)',
                }
              : speakingNow
                ? {
                    // she is speaking — soft accent halo, no border line
                    boxShadow: `0 0 26px -4px ${accent}99, inset 0 0 0 1px rgba(255,255,255,0.14)`,
                  }
                : micIssue
                  ? {
                      // A failed attempt is explained above — amber ring, but
                      // the button itself stays fully tappable (never disabled).
                      boxShadow: 'inset 0 0 0 1px rgba(252,211,77,0.55), 0 4px 18px -12px rgba(0,0,0,0.85)',
                    }
                : micDismissed
                  ? {
                      // voice mode OFF — muted ring, unmistakable idle mic
                      boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.08), 0 4px 18px -12px rgba(0,0,0,0.85)',
                    }
                  : {
                      // pre-open idle — a faint circular ring only (inset shadows follow
                      // the border-radius, so this is a circle, never a square)
                      boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.14), 0 6px 24px -10px rgba(0,0,0,0.7)',
                    }
          }
        >
          {speakingNow && !listening && (
            <span
              className="pointer-events-none absolute inset-0 animate-[spin_3s_linear_infinite] rounded-full border-2 border-transparent"
              style={{ borderTopColor: `${accent}d0`, borderRightColor: `${accent}60` }}
            />
          )}
          {micOpening && (
            <span
              data-testid="hero-mic-opening"
              className="pointer-events-none absolute inset-0 animate-[spin_1s_linear_infinite] rounded-full border-2 border-transparent"
              style={{
                borderTopColor: 'rgba(88,166,255,0.95)',
                borderRightColor: 'rgba(88,166,255,0.45)',
              }}
            />
          )}
          {/* live = soft emotion orb; dismissed = crossed mic; else invite mic */}
          {(listening || speakingNow) && <EmotionOrb size={72} accent={accent} listening={listening} userSpeaking={userSpeaking} />}
          {!listening && !speakingNow && micDismissed && (
            <svg
              data-testid="hero-mic-off"
              viewBox="0 0 24 24"
              className="pointer-events-none h-7 w-7 text-white/45"
              fill="none"
              aria-hidden
            >
              <path
                d="M12 15.2a3.7 3.7 0 0 0 3.7-3.7V6.6a3.7 3.7 0 1 0-7.4 0v4.9a3.7 3.7 0 0 0 3.7 3.7Z"
                fill="currentColor"
              />
              <path d="M5.4 11.4a6.6 6.6 0 0 0 13.2 0" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
              <path d="M12 18v3.4" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
              <path d="M4.2 4.2l15.6 15.6" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
            </svg>
          )}
          {!listening && !speakingNow && !micDismissed && (
            <svg
              data-testid="hero-mic-idle"
              viewBox="0 0 24 24"
              className="pointer-events-none h-7 w-7 text-white"
              fill="none"
              aria-hidden
            >
              <path
                d="M12 15.2a3.7 3.7 0 0 0 3.7-3.7V6.6a3.7 3.7 0 1 0-7.4 0v4.9a3.7 3.7 0 0 0 3.7 3.7Z"
                fill="currentColor"
              />
              <path d="M5.4 11.4a6.6 6.6 0 0 0 13.2 0" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
              <path d="M12 18v3.4" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            </svg>
          )}
        </button>
        <input
          id="amoji-chat-composer"
          name="message"
          autoComplete="off"
          aria-label={
            loadStorySession()
              ? t(lang, 'storyContinue')
              : t(lang, 'sayHi', { name: characterName })
          }
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void send()}
          placeholder={
            loadStorySession()
              ? t(lang, 'storyContinue')
              : t(lang, 'sayHi', { name: characterName })
          }
          className="h-11 flex-1 overflow-hidden rounded-full border border-white/10 bg-black/30 px-4 text-[15px] text-white placeholder-white/30 outline-none backdrop-blur-md focus:border-white/40"
        />
        <button
          type="button"
          onClick={() => void send()}
          disabled={busy}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/15 text-white/70 backdrop-blur-md transition hover:bg-white/25 hover:text-white/90 disabled:opacity-40"
          aria-label={t(lang, 'sendBtn')}
        >
          {/* J-188/J-208: SVG up arrow — the old ➤ glyph became a literal ? after J-167; J-188 restored a right arrow on an orange-red accent button, J-208 returns to the old grey translucent circular button with an up arrow per owner. */}
          <svg
            data-testid="chat-send-arrow"
            viewBox="0 0 24 24"
            className="pointer-events-none h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M12 19V6M6 12l6-6 6 6" />
          </svg>
        </button>
        {/* J-114 — one audio-off control, the top-right MuteButton. */}
      </div>
      </div>
      {crisisPopup && (
        <CrisisHelplineDialog
          lang={lang}
          region={crisisPopup}
          onClose={() => setCrisisPopup(null)}
        />
      )}
    </div>
  );
}
