'use client';
// 2D robot-face companion for the chat room.
//
// This is the face2d render path (see lib/robot-character.ts). It is mounted
// instead of <CompanionCanvas> when the selected character says
// `render: 'face2d'`, so the WebGL/VRM loader never runs for it.
//
// Signals are the SAME ones the VRM stage consumes — no parallel emotion
// system was added here:
//   • emotion  → lib/companion.ts tickEngine() (fed by ChatPanel through
//                applyContentMood/feedUtterance, i.e. @amoji/emotion-core's
//                analyzeText lexicon) → EmotionFrame.face → expression hints
//   • mouth    → lib/speech.ts sampleSpeech() (the pseudo-viseme/analyser clock
//                the VRM uses for jaw openness)
//   • status   → ChatStatus from ChatPanel (idle / listening / thinking /
//                speaking), the same value the status plate renders
//   • laugher  → lib/companion.ts lastLaughAt() overlay
//   • movement → lib/companion.ts activeMove() (dance / sing / …): the body
//                motion is replaced with a face-appropriate expression + bounce
//
// Rendering uses the existing SDK: AmojiFace + setExpression/showHints/
// setVoiceLevel/setLook from packages/robot-face.
import { useEffect, useRef, type PointerEvent } from 'react';
import { AmojiFace } from '../lib/robot-face';
import { activeMove, lastLaughAt, tickEngine } from '../lib/companion';
import { sampleSpeech } from '../lib/speech';
import type { ChatStatus } from '../lib/status';
import type { ExpressionState } from '../lib/robot-face';
import type { MoveKind } from '../lib/moves';
import { characterById } from '../lib/prefs';
import { displayNameFor } from '../lib/cast-japanese-names';
import { ROBOT_FACE_ID, faceStyleOf } from '../lib/robot-character';
import { faceHintsFromEmotion } from '../lib/face-emotion';
import SoftFaceCompanion from './SoftFaceCompanion';

/** Face-appropriate substitute for a body-only performance (see .report). */
const MOVE_FACE: Partial<Record<MoveKind, ExpressionState>> = {
  dance: 'excitement',
  sing: 'joy',
  jump: 'excitement',
  cheer: 'excitement',
  clap: 'joy',
  idea: 'pride',
  kungfu: 'pride',
  taichi: 'contentment',
  yoga: 'contentment',
  stretch: 'contentment',
  violin: 'contentment',
  piano: 'contentment',
  dine: 'contentment',
  eat: 'joy',
  jog: 'excitement',
  goodbye: 'sadness',
  blush: 'embarrassment',
};

/** How long an expression hint shown by the emotion engine is held. */
const MOOD_HOLD_MS = 7000;
/** Re-affirm a still-active mood so the SDK hold cannot expire first. */
const MOOD_REFRESH_MS = 2600;
/** Repeat a performance expression while the move is still running. */
const MOVE_REFRESH_MS = 1600;

export interface FaceCompanionProps {
  /** Character id — the face reads its accessible name from prefs. */
  seedKey?: string;
  /** Accent glow behind the face (character accent); the SDK owns face colour. */
  accent?: string;
  /** Same ChatStatus the status plate shows. */
  status?: ChatStatus;
  /** Poke is face-only: an expression + the drawn bob, not a body pose. */
  onPoke?: (zone: string, direction?: string, sectionId?: string) => void;
  /**
   * Attitude for the pose pinned on the chat rail. A 2D face has no body, so
   * the pinned rail row's situation is shown as an expression instead of a
   * dead chip. `undefined` = Auto rotation (no override).
   */
  poseExpression?: ExpressionState;
  /** Hide the face from assistive tech when a text transcript is visible. */
  decorative?: boolean;
}

/**
 * Face dispatcher. Two 2D renderers exist and the choice is a CHARACTER FIELD
 * (`faceStyle`), never an id sniff: a saved pick therefore keeps its exact
 * renderer across reloads. The default path is the original robot face and is
 * untouched — the soft face is a separate component with the same signals.
 */
export default function FaceCompanion(props: FaceCompanionProps) {
  const character = characterById(props.seedKey ?? ROBOT_FACE_ID);
  if (faceStyleOf(character) === 'soft') {
    return <SoftFaceCompanion {...props} moveFace={MOVE_FACE} />;
  }
  return <RobotFaceCompanion {...props} />;
}

function RobotFaceCompanion({
  seedKey = ROBOT_FACE_ID,
  accent = '#7ad7d7',
  status = 'idle',
  onPoke,
  poseExpression,
}: FaceCompanionProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const faceRef = useRef<AmojiFace | null>(null);
  const statusRef = useRef<ChatStatus>(status);
  const onPokeRef = useRef(onPoke);
  const poseRef = useRef<ExpressionState | undefined>(poseExpression);
  statusRef.current = status;
  onPokeRef.current = onPoke;
  poseRef.current = poseExpression;

  const name = displayNameFor(characterById(seedKey));

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const face = new AmojiFace({ canvas, holdMs: MOOD_HOLD_MS });
    faceRef.current = face;
    face.start();
    // Arrive happy — the same greeting the SDK's own robot demo uses.
    face.setExpression('greeting', 1, 1800);

    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    const resize = () => {
      const w = Math.max(1, Math.round(host.clientWidth * dpr));
      const h = Math.max(1, Math.round(host.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(host);

    let raf = 0;
    let last = performance.now();
    let lastStatus: ChatStatus | '' = '';
    let lastSig = '';
    let lastMoodAt = 0;
    let lastMoveAt = 0;
    let lastMoveKind: MoveKind | '' = '';
    let lastPose: ExpressionState | undefined = poseRef.current;
    let laughSeen = -Infinity;

    const loop = (now: number) => {
      const dt = Math.min(100, Math.max(0, now - last));
      last = now;

      // Same engine tick the VRM canvas performs. The face is the only ticker
      // while it is mounted, so the emotion state advances once per frame.
      const frame = tickEngine(dt);

      // Mouth: the exact speech clock/analyser the VRM's visemes use.
      const sp = sampleSpeech();
      face.setVoiceLevel(sp ? sp.mouth : 0);

      // Laughter overlay → a bright face burst.
      const laugh = lastLaughAt();
      if (laugh > laughSeen && Number.isFinite(laugh)) {
        laughSeen = laugh;
        face.setExpression('joy', 1, 900);
      }

      // Transient chat states own the face while they are active.
      const st = statusRef.current;
      if (st !== lastStatus) {
        lastStatus = st;
        if (st === 'thinking') face.setExpression('thinking', 1, 120_000);
        else if (st === 'listening') face.setExpression('listening', 1, 120_000);
        // Returning to idle re-asserts a pinned pose attitude, so a reply does
        // not silently wipe the chip's expression.
        else if (st === 'idle') face.setExpression(poseRef.current ?? 'idle', 1, poseRef.current ? 9000 : 1400);
      }

      // A changed rail pin (chip tap) takes the face immediately while idle.
      if (poseRef.current !== lastPose) {
        lastPose = poseRef.current;
        if (st === 'idle' && poseRef.current) face.setExpression(poseRef.current, 1, 9000);
      }

      // Emotion from the shared engine (never during thinking/listening, where
      // the transient state is the truthful signal).
      if (st !== 'thinking' && st !== 'listening') {
        const hints = faceHintsFromEmotion(frame.face);
        const sig = Object.entries(hints)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([k, v]) => `${k}:${Math.round(v * 20) / 20}`)
          .join('|');
        const hasHints = sig.length > 0;
        if (hasHints && (sig !== lastSig || now - lastMoodAt > MOOD_REFRESH_MS)) {
          lastSig = sig;
          lastMoodAt = now;
          face.showHints(hints, MOOD_HOLD_MS);
        } else if (!hasHints) {
          lastSig = '';
        }

        // Body-only performances have no mesh to drive here. Substitute a face
        // reaction and let the face's own bob carry the beat; a performance is
        // never silently ignored (see MOVE_FACE).
        const mv = activeMove(now);
        if (mv) {
          const expr = MOVE_FACE[mv.kind] ?? 'excitement';
          if (mv.kind !== lastMoveKind || now - lastMoveAt > MOVE_REFRESH_MS) {
            lastMoveKind = mv.kind;
            lastMoveAt = now;
            // A strong reply emotion still wins; dance is the one move that
            // visibly takes over the face even while a mood is active.
            if (!hasHints || mv.kind === 'dance') face.setExpression(expr, 0.9, MOVE_REFRESH_MS + 600);
          }
        } else {
          lastMoveKind = '';
        }
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      ro?.disconnect();
      cancelAnimationFrame(raf);
      face.stop();
      faceRef.current = null;
    };
  }, []);

  const poke = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
    const direction = x < 0.36 ? 'left' : x > 0.64 ? 'right' : 'front';
    // `surprise` is the @amoji/robot-face state name; `surprised` is the VRM
    // preset and would resolve to neutral here (silent no-op).
    faceRef.current?.setExpression('surprise', 1, 700);
    onPokeRef.current?.('head', direction, `poke:head:${direction}`);
  };

  return (
    <div ref={hostRef} className="absolute inset-0 flex items-center justify-center" data-testid="face2d-companion" data-render="face2d">
      <div
        className="relative h-[min(56vh,26rem)] w-[min(calc(100vw-6rem),26rem)] cursor-pointer select-none touch-none"
        onPointerDown={poke}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-full opacity-60 blur-2xl"
          style={{ background: `radial-gradient(circle at 50% 45%, ${accent}55, transparent 68%)` }}
        />
        <canvas ref={canvasRef} role="img" aria-label={name} className="relative h-full w-full" />
      </div>
    </div>
  );
}
