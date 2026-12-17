'use client';
import {
  ensureCompanionPlaybackRoute,
  HTML_AUDIO_READY_FOLLOWUP_MS,
  htmlAudioStartMode,
  startHtmlAudioOnDefaultSpeakers,
} from './audio-output';
import { applyPlaybackVolume } from './playback-volume';
import { acquireTtsAudioElement, notePlayRejected } from './audio-unlock';
// First hop on the free wire-now chain (gtts → edge → synth; tts-chain.ts).
// Unofficial Google Translate MP3 client over plain HTTPS. Edge read-aloud is
// dead-by-default in voice-capability, so this tier runs before synth. Paid Google
// Cloud TTS is a different product and is not called from here.
// r2026-10-04.89 — mid-tier insurance voice path.
// Why it exists: Simon's iPhone hears NOTHING from either previous path.
// (a) the Edge neural socket is frequently blocked on mobile networks, and
// (b) the iPhone hardware silent switch mutes speechSynthesis entirely.
// Google Translate's TTS endpoint serves real MP3 over plain HTTPS, and an
// <audio> media load is neither CORS-blocked nor silenced by the silent
// switch — so this tier guarantees audible speech almost everywhere.
// Emotion is approximated with playbackRate (excited = faster, sad = slower)
// since the endpoint has no prosody control; the lead tic is folded into the
// spoken text. Pitch is NEVER reshaped: the owner's directive (2026-11-23) is
// the ORIGINAL TTS audio, playbackRate 1 with normal pitch preservation. The
// old preservesPitch=false / gender-bias resample made speech sound slurred
// and made male cards play a pitched-down woman. Chunks play one <audio> at a
// time, chained.
// r2026-10-05.99: (a) splitChunks() drops the regex lookbehind — `(?<=…)` is
// a hard SyntaxError on WebKit before Safari 16.4 (iOS 16.4) and killed the
// whole voice chain there; manual char scanner now. (b) Each chunk gets a
// 10s stall watchdog — a wedged Safari media request used to hang the chain
// forever (no error, no end), so tier 3 never ran. (c) New `onPlaying`
// fires the moment the first chunk actually plays (media gate provably open).

import type { Lang } from './prefs';
import { stripVoicedGlyphs } from './speak-text';
import { followAudioElement } from './speech';
import { dispatchSpeechCaption } from './speech-caption';

/**
 * Amoji lang → default Google TTS locale. This is only the DEFAULT: the
 * endpoint's `tl` parameter is the one thing that selects a speaker, so the
 * picker passes its own code through `tl` and this map is the fallback.
 */
const LANG_MAP: Record<Lang, string> = {
  // Google Translate's TTS accepts `yue` and renders actual Cantonese. `zh-HK`
  // also returns audio but is the Mandarin Hong Kong voice, which mispronounces
  // the colloquial Cantonese lines this app speaks.
  yue: 'yue',
  zh: 'zh-CN',
  ja: 'ja-JP',
  en: 'en-US',
};

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/**
 * Pitch processing was REMOVED (owner 2026-11-23). This tier now plays the
 * endpoint's MP3 unchanged: `playbackRate` stays at the emotion rate (1 for
 * normal speech) and `preservesPitch` is never touched, so the browser keeps
 * the speaker's natural timbre.
 *
 * History, so it is not reintroduced: the endpoint serves ONE female speaker
 * per `tl`. The app used to set preservesPitch=false and playbackRate 0.64
 * (male) … 1.72 (female bright) to fake other speakers. That resample shifted
 * formants and tempo together — the "sound badly" report — and a male card
 * was a pitched-down woman, the "male voice is female" report. Real timbre
 * needs a real male source; see voice-capability.ts.
 *
 * Web Audio formant filtering is not a substitute: the MP3 response carries
 * Cross-Origin-Resource-Policy and no ACAO, so MediaElementSource /
 * decodeAudioData silence it on Chrome and iOS Safari.
 */

/**
 * Split a line into one request per clause (the service caps near 200 chars;
 * we stay under 120). Each 。，！？ keeps its own chunk so pauseAfterClause can
 * insert a real breath between them — merging short clauses into one MP3 used
 * to erase those gaps and make her sound breathless.
 * r2026-10-05.99: NO regex lookbehind (SyntaxError on WebKit < iOS 16.4) —
 * manual scanner: cut right AFTER any clause-ending punctuation, trim each.
 * Trailing `\n` / `\n\n` markers record soft vs paragraph breaks for
 * pauseAfterClause (stripped before audio via stripVoicedGlyphs).
 */
const CLAUSE_PUNCT = /[。！？!?；;，,、:：—…\.]/;

/** One clause per pause mark — shared by gTTS, Edge SSML, and speechSynthesis. */
export function splitClauses(text: string): string[] {
  const parts: string[] = [];
  let cur = '';
  const flush = (breakNl: number) => {
    const s = cur.trim();
    cur = '';
    if (!s) {
      // Blank line after a punct-closed clause: upgrade to a paragraph pause.
      if (breakNl >= 2 && parts.length) {
        const prev = parts[parts.length - 1]!;
        if (!/\n\n$/.test(prev)) {
          parts[parts.length - 1] = prev.replace(/\n+$/, '') + '\n\n';
        }
      }
      return;
    }
    if (breakNl >= 2) parts.push(`${s}\n\n`);
    else if (breakNl === 1) parts.push(`${s}\n`);
    else parts.push(s);
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === '\n') {
      let n = 1;
      while (i + 1 < text.length && text[i + 1] === '\n') {
        n++;
        i++;
      }
      flush(n);
      continue;
    }
    // A dot inside a token is part of the token, not a pause: `08400.HK`,
    // `3.14`, `unwire.hk`. Splitting there read the ticker as "08400" … "HK"
    // with a 480 ms pause (owner 2026-11-29).
    if (ch === '.') {
      const prev = text[i - 1] ?? '';
      const next = text[i + 1] ?? '';
      if (/[A-Za-z0-9]/.test(prev) && /[A-Za-z0-9]/.test(next)) {
        cur += ch;
        continue;
      }
    }
    cur += ch;
    if (!CLAUSE_PUNCT.test(ch)) continue;
    // Attach trailing newlines to this clause so pauseAfterClause sees them.
    let j = i + 1;
    while (j < text.length && (text[j] === ' ' || text[j] === '\t')) j++;
    let n = 0;
    while (j < text.length && text[j] === '\n') {
      n++;
      j++;
    }
    if (n > 0) {
      flush(n);
      i = j - 1;
    } else {
      flush(0);
    }
  }
  flush(0);
  return parts;
}

/**
 * J-104: head-chunk budget for the SPOKEN chain (not a cap on `splitChunks`,
 * which keeps its own 120 default and its remnant guard).
 */
export const FIRST_AUDIBLE_CHUNK_MAX = 56;

export function splitChunks(text: string, maxLen = 120): string[] {
  const chunks: string[] = [];
  for (const p of splitClauses(text)) {
    let acc = p;
    // A single clause longer than the cap gets hard-wrapped. Two guards here:
    // never cut a surrogate pair in half, and never leave a 1–2 unit remnant
    // as its own audio chunk — that is how a lone "惠" was spoken after a
    // headline (owner 2026-11-25).
    while (acc.length > maxLen) {
      if (acc.length <= maxLen + 2) break;
      let cut = maxLen;
      const unit = acc.charCodeAt(cut - 1);
      if (unit >= 0xd800 && unit <= 0xdbff) cut -= 1;
      if (cut < 1) cut = maxLen;
      chunks.push(acc.slice(0, cut));
      acc = acc.slice(cut);
    }
    if (acc) chunks.push(acc);
  }
  return chunks;
}

let currentAudio: HTMLAudioElement | null = null;
/** bumped by stopGtts() — any in-flight chain sees a stale gen and cancels */
let generation = 0;
let gapTimer: ReturnType<typeof setTimeout> | null = null;
/**
 * Rejects the in-flight line. Without this, stopGtts() only paused the element:
 * the pending promise stayed unresolved until the 10s stall watchdog fired, so a
 * superseded line reported "chunk stalled" a full 10 seconds later instead of
 * cancelling immediately.
 */
let pendingReject: ((err: Error) => void) | null = null;
/** True while a tab hide owns the pause, so the show seam knows to resume. */
let pausedByHide = false;

/**
 * J-103 — WARM THE TTS ORIGIN (owner 2026-12-13: 「the voice come after the
 * caption for one or two seconds, which is a huge delay」).
 *
 * The caption is painted the moment a line starts (J-096, deliberately), so
 * every millisecond before the first MP3 byte is READ AS a delay between the
 * words on screen and her voice. A cold connection to `translate.google.com`
 * pays DNS + TLS before the request even leaves the phone — on a mobile radio
 * that is often most of the gap. The static `<link rel=preconnect>` in
 * `app/layout.tsx` covers a page load; this covers a reply that lands after a
 * `stopSpeaking()`/in-app navigation cleared nothing but the socket.
 *
 * Idempotent, DOM-optional, and it never fails a line: a browser that refuses
 * the hint simply keeps the old behaviour.
 */
let ttsOriginWarmed = false;
export function prepareTtsOrigin(): void {
  if (ttsOriginWarmed) return;
  ttsOriginWarmed = true;
  try {
    if (typeof document === 'undefined' || !document.head) return;
    for (const rel of ['preconnect', 'dns-prefetch'] as const) {
      if (document.querySelector(`link[rel="${rel}"][href="https://translate.google.com"]`)) continue;
      const link = document.createElement('link');
      link.rel = rel;
      link.href = 'https://translate.google.com';
      document.head.appendChild(link);
    }
  } catch { /* a failed hint must never break a line */ }
}

/** Vitest only — the once-per-page latch is module state. */
export function __resetTtsOriginForTests(): void {
  ttsOriginWarmed = false;
}

/** Pause in-flight chunk when the tab is hidden (chain stays alive). */
export function pauseGttsForTabHide(): void {
  if (!currentAudio) return;
  pausedByHide = true;
  try { currentAudio.pause(); } catch { /* ignore */ }
}

/**
 * Resume the chunk a tab hide paused. Without this the paused <audio> kept the
 * serial speaker and the line only ended when the 10s stall watchdog fired -
 * the phone "she went silent" report after the screen locked or the user
 * checked another app mid-sentence. Playback already started before the pause,
 * so resuming needs no new user gesture.
 */
export function resumeGttsForTabShow(): void {
  if (!pausedByHide) return;
  pausedByHide = false;
  const audio = currentAudio;
  if (!audio) return;
  try {
    if (audio.paused) void audio.play().catch(() => undefined);
  } catch { /* ignore */ }
}

export function stopGtts(): void {
  generation++;
  pausedByHide = false;
  // The caption is NOT cleared here. It used to be, which meant every new
  // sentence job wiped the subtitle of the sentence that had just been read —
  // the room went blank between sentences while she kept talking (owner
  // 2026-12-11). voice.ts owns the caption lifecycle now: it dispatches the
  // opening clause when a job begins and clears only when the last sentence of
  // a reply settles (see performSpeak's `clearCaptionOnSettle`).
  if (gapTimer) { clearTimeout(gapTimer); gapTimer = null; }
  const reject = pendingReject;
  pendingReject = null;
  if (currentAudio) {
    currentAudio.onended = null;
    currentAudio.onerror = null;
    try { currentAudio.playbackRate = 1; } catch { /* ignore */ }
    try { currentAudio.pause(); } catch { /* ignore */ }
    currentAudio = null;
  }
  // Cancel the awaiting caller right away so the chain falls through instead of
  // sitting in a 10-second stall.
  try { reject?.(new Error('canceled')); } catch { /* ignore */ }
}

/**
 * Card / select-board gesture taps: reject the old line and drop its generation
 * without pausing the prior HTMLAudio element in the same turn as the new
 * gesture `play()` — synchronous teardown left every card tap silent (#519).
 */
function beginGttsGestureLine(): number {
  generation++;
  pausedByHide = false;
  if (gapTimer) { clearTimeout(gapTimer); gapTimer = null; }
  const reject = pendingReject;
  pendingReject = null;
  try { reject?.(new Error('canceled')); } catch { /* ignore */ }
  const old = currentAudio;
  currentAudio = null;
  if (!old) return generation;
  old.onended = null;
  old.onerror = null;
  queueMicrotask(() => {
    try { old.playbackRate = 1; } catch { /* ignore */ }
    try { old.pause(); } catch { /* ignore */ }
  });
  return generation;
}

export interface GttsOpts {
  lang: Lang;
  /**
   * Google `tl` code to request, e.g. 'yue' | 'zh-TW' | 'en-GB'. This is the
   * only way to select a speaker on this endpoint — there is no voice id. An
   * unknown value falls back to the language default.
   */
  tl?: string;
  /** 1 = neutral; excitement pushes toward 1.3, sadness toward 0.75 */
  rate?: number;
  /** leading vocal tic, spoken as its own chunk ahead of the line */
  lead?: string;
  /** r99: fired the moment the first chunk actually starts playing (media gate open) */
  onPlaying?: () => void;
  /**
   * Fires as each chunk finishes, with the characters spoken so far. A fallback
   * tier uses this to speak only the remainder, so the line does not restart in
   * a different voice mid-sentence.
   */
  onProgress?: (spokenChars: number) => void;
  /**
   * DEPRECATED and ignored. Kept because lib/voice.ts passes its shared
   * resolver here on every path; that resolver now always returns 1
   * (lib/gtts-timbre.ts). The MP3 is never resampled — see the header.
   */
  pitchBias?: number;
  /**
   * Chat/async TTS: pin default sink before play so mic play-and-record does
   * not leave a silent communications route. Card greet / gesture paths omit
   * this and keep play-first (#424).
   */
  pinSinkBeforePlay?: boolean;
  /** Select-board tap: always play() in the gesture turn — never await pin first. */
  gestureTap?: boolean;
}

/**
 * Speak `text` through Google TTS as a chain of <audio> chunks. Resolves
 * when the whole line has played; rejects with Error('canceled') if
 * stopGtts() cuts it, or with a playback error the caller can fall back on.
 */
/**
 * ms of silence after a clause chunk before the next request starts.
 * Sentence ~250–500ms; paragraph (blank line) ~600–900ms; comma a short breath.
 */
export function pauseAfterClause(chunk: string): number {
  // Paragraph beat between spoken paragraphs (yue/zh/en/ja blank lines).
  if (/\n\n/.test(chunk)) return 750;
  // Soft single newline without a blank line.
  if (/\n/.test(chunk)) return 500;
  const t = chunk.replace(/[^\S\n]+$/g, '');
  // Audible breath: 180/90 was too short once chunks were separate — the next
  // MP3 started before the ear registered a stop at 。 or ，.
  if (/[。！？!?…\.]$/.test(t)) return 480;
  if (/[,，、；;:：—–]$/.test(t)) return 300;
  return 0;
}

/** Edge SSML `<break>` using the same timing table as pauseAfterClause. */
export function ssmlBreakAfterClause(chunk: string, isTail = false): string {
  if (isTail) return '';
  const ms = pauseAfterClause(chunk);
  if (ms <= 0) return '';
  return `<break time='${ms}ms'/>`;
}

export function speakGtts(text: string, opts: GttsOpts): Promise<void> {
  const gen = opts.gestureTap ? beginGttsGestureLine() : (stopGtts(), generation);
  // Mic may have left the session in play-and-record — force speakers first so
  // non-Yue / male pins match the gate sample device (not communications).
  ensureCompanionPlaybackRoute();
  const lang = opts.tl ?? LANG_MAP[opts.lang] ?? 'en-US';
  const rate = clamp(opts.rate ?? 1, 0.88, 1.15);
  // `opts.pitchBias` is intentionally NOT read: original TTS only. Emotion
  // still nudges tempo (pitch preserved by the browser), never timbre.
  // Lead (poke laugh / ouch) is its own chunk. It is not glued on with a
  // comma, and every chunk sets playbackRate itself so the laugh cannot
  // leave the following line fast or pitched.
  // Per piece: `rawEnd` is the index in the ORIGINAL `text` where this piece
  // ends. Progress must be reported in that coordinate space — counting either
  // the spoken (glyph-stripped) length or a running total of chunk lengths made
  // `text.slice(0, spokenChars)` land inside the clause that had already
  // played (`splitClauses` trims whitespace, so chunks do not concatenate back
  // into `text`). A mid-line tier failure then re-said the tail of the previous
  // clause as a fragment — the owner's "repeat the talk". The lead chunk
  // carries no text of the line, so its position stays 0.
  const pieces: { text: string; pauseAfter: number; rawEnd: number }[] = [];
  if (opts.lead) {
    const lead = stripVoicedGlyphs(opts.lead);
    if (lead) pieces.push({ text: lead, pauseAfter: 140, rawEnd: 0 });
  }
  let cursor = 0;
  // J-104 (owner 2026-12-13): 「the poke has delay … the voice come after the
  // caption for one or two seconds」. The chain speaks chunk 0 first, and one
  // gTTS request for a full 120-character clause both synthesises slower and
  // ships a bigger MP3 before a single sample can play. The FIRST clause is
  // therefore cut to a shorter budget: time-to-first-sound is set by the head
  // chunk, while every later chunk keeps the 120 cap (fewer requests, fewer
  // boundaries). `splitChunks` keeps its own remnant/surrogate guards, so a
  // short first clause is returned untouched.
  const chunks = splitChunks(text);
  const head = chunks[0];
  if (head && !opts.lead && head.trim().length > FIRST_AUDIBLE_CHUNK_MAX) {
    chunks.splice(0, 1, ...splitChunks(head, FIRST_AUDIBLE_CHUNK_MAX));
  }
  for (const chunk of chunks) {
    // Locate this clause in the caller's own string (chunks are produced in
    // order and are trimmed, so search forward from the last position).
    const core = chunk.trim();
    const found = core ? text.indexOf(core, cursor) : -1;
    const start = found >= 0 ? found : cursor;
    const end = Math.min(text.length, start + core.length);
    cursor = Math.max(cursor, end);
    const spoken = stripVoicedGlyphs(chunk);
    if (!spoken) continue;
    pieces.push({ text: spoken, pauseAfter: pauseAfterClause(chunk), rawEnd: end });
  }
  return new Promise<void>((resolve, reject) => {
    if (pieces.length === 0) { resolve(); return; }
    let i = 0;
    let reportedPlaying = false;
    /** Characters fully spoken, so a fallback can resume instead of restarting. */
    let spokenChars = 0;
    /** Clears the module-level cancel hook so a later stopGtts() is a no-op. */
    // Only clear the hook if it is still OURS: a newer gesture line installs its
    // own reject, and an old line settling must not null it (rapid card taps).
    function clearPending() {
      if (pendingReject === failLine) pendingReject = null;
    }
    function failLine(err: Error) {
      clearPending();
      reject(err);
    }
    function doneLine() {
      clearPending();
      // Do not clear the caption here: voice.ts clears at the end of the
      // reply (not between its sentences) so the subtitle never blinks out
      // while she is still talking.
      resolve();
    }
    pendingReject = failLine;
    const playNext = () => {
      if (gen !== generation) { failLine(new Error('canceled')); return; }
      if (i >= pieces.length) { doneLine(); return; }
      const piece = pieces[i]!;
      const q = encodeURIComponent(piece.text);
      i++;
      // iOS: reuse the gesture-authorised element (lib/audio-unlock). Chrome
      // keeps `new Audio(url)` byte-for-byte — acquireTtsAudioElement only
      // pools on Apple touch devices.
      const audio = acquireTtsAudioElement(
        `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${lang}&q=${q}`,
      );
      try { audio.dataset.amojiAudio = '1'; } catch { /* non-DOM Audio stubs */ }
      // Do NOT pinDefaultOutput before the first play() OR inside onplay:
      // setSinkId races gesture play and also interrupts live HTMLAudio after
      // onplay (owner: Yue female ok, every other lang/gender mute). Pin only
      // on play() reject-retry. Route via ensureCompanionPlaybackRoute above.
      applyPlaybackVolume(audio);
      audio.preload = 'auto';
      currentAudio = audio;
      try { audio.playbackRate = rate; } catch { /* iOS guard */ }
      // Pitch is deliberately untouched: no preservesPitch=false, no resample.
      // The browser's default (pitch preserved) keeps the endpoint's speaker
      // natural, which is the owner's "original TTS" directive.
      // r99: a stalled Safari media request used to wedge this chain forever
      // (no error event, no ended) — tier 3 never ran. 10s per-chunk
      // watchdog bails the whole line out so the fallthrough can speak.
      let settled = false;
      const settle = (fn: () => void) => {
        if (settled) return;
        settled = true;
        clearTimeout(stall);
        fn();
      };
      const stall = setTimeout(() => {
        settle(() => {
          if (currentAudio === audio) currentAudio = null;
          try { audio.pause(); } catch { /* ignore */ }
          failLine(new Error('gtts chunk stalled'));
        });
      }, 10_000);
      audio.onended = () => {
        settle(() => {
          if (currentAudio === audio) currentAudio = null;
          // Report progress in the caller's own text coordinates (see `rawEnd`).
          spokenChars = piece.rawEnd;
          try { opts.onProgress?.(spokenChars); } catch { /* ignore */ }
          const more = i < pieces.length;
          if (more && piece.pauseAfter > 0 && gen === generation) {
            gapTimer = setTimeout(() => { gapTimer = null; playNext(); }, piece.pauseAfter);
          } else {
            playNext();
          }
        });
      };
      audio.onerror = () => {
        settle(() => {
          if (currentAudio === audio) currentAudio = null;
          failLine(new Error('gtts playback failed'));
        });
      };
      audio.onplay = () => {
        // A retired line must NEVER be heard over the greeting that replaced it.
        // The sink-pin retry can land a task or two after the cancel, so a
        // superseded element can reach play() late (owner 2026-11-25: many
        // "hi"/"hello" at once). Pause it the instant it speaks.
        if (gen !== generation) {
          if (currentAudio === audio) currentAudio = null;
          try { audio.pause(); } catch { /* ignore */ }
          return;
        }
        // Do NOT pinDefaultOutput here — setSinkId mid-stream kills gTTS after
        // onplay on Chrome/Windows (non-Yue / male went silent).
        const last = i >= pieces.length;
        try { dispatchSpeechCaption(piece.text); } catch { /* ignore */ }
        if (!reportedPlaying) {
          reportedPlaying = true;
          try { opts.onPlaying?.(); } catch { /* ignore */ }
        }
        // Later chunks keep the mouth open; only the last one may close it.
        followAudioElement(audio, last);
      };
      // Gesture/card: play-first + pin on reject only (#424).
      // Chat (pinSinkBeforePlay): pin default sink first — play() succeeds under
      // play-and-record while routing to a mute communications device.
      // `gen === generation` is the single-flight guard: a retired card greet
      // refuses the play outright instead of overlapping the newer one.
      // Opening clause keeps the full canplay budget (J-157 head-crop). Later
      // clauses in the same line only need a short ready wait (J-161 delay).
      const readyBudget = reportedPlaying ? HTML_AUDIO_READY_FOLLOWUP_MS : undefined;
      void startHtmlAudioOnDefaultSpeakers(
        audio,
        htmlAudioStartMode(opts.pinSinkBeforePlay, opts.gestureTap),
        () => gen === generation,
        readyBudget,
      ).catch((err: unknown) => {
        // A refusal that is not a stale line means the speaker is gated: record
        // it so the room can offer one gesture instead of a silent reply.
        if (gen === generation) notePlayRejected(err);
        settle(() => {
          if (currentAudio === audio) currentAudio = null;
          failLine(err instanceof Error ? err : new Error(String(err)));
        });
      });
    };
    playNext();
  });
}
