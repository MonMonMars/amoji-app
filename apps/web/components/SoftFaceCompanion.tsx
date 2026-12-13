'use client';
// Soft-face companion — the illustrated 2D face for Mira (`faceStyle: 'soft'`).
//
// It consumes the SAME signals as the robot face and the VRM stage — nothing
// here invents a parallel emotion system:
//   • emotion  → tickEngine(dt).face → faceHintsFromEmotion() (the same hint
//                map FaceCompanion feeds to @amoji/robot-face)
//   • mouth    → sampleSpeech().mouth (the same TTS envelope/viseme clock)
//   • status   → ChatStatus (idle / listening / thinking / speaking)
//   • laugher  → lastLaughAt(), movement → activeMove() mapped by the caller
//
// ONE requestAnimationFrame loop per face. It is cancelled on unmount; the
// renderer itself never schedules frames.
import { useEffect, useRef, type PointerEvent } from 'react';
import { activeMove, lastLaughAt, tickEngine } from '../lib/companion';
import { sampleSpeech } from '../lib/speech';
import type { ChatStatus } from '../lib/status';
import type { MoveKind } from '../lib/moves';
import { characterById } from '../lib/prefs';
import { displayNameFor } from '../lib/cast-japanese-names';
import { faceHintsFromEmotion } from '../lib/face-emotion';
import {
  advanceSoftFace,
  createSoftFacePainter,
  createSoftFaceState,
  prefersReducedMotion,
  setSoftFaceReaction,
  softFaceBackingSize,
  watchReducedMotion,
  type SoftFaceInput,
} from '../lib/soft-face';

const MOVE_REFRESH_MS = 1600;
const NO_HINTS: Record<string, number> = Object.freeze({});

export interface SoftFaceCompanionProps {
  /** Character id — the accessible name and voice come from prefs. */
  seedKey?: string;
  /** Accent glow behind the face. */
  accent?: string;
  /** Same ChatStatus the status plate shows. */
  status?: ChatStatus;
  /** Poke is face-only: an expression + the drawn reaction, not a body pose. */
  onPoke?: (zone: string, direction?: string, sectionId?: string) => void;
  /** Body-only performances mapped to a face expression (owned by FaceCompanion). */
  moveFace?: Partial<Record<MoveKind, string>>;
  /**
   * Attitude for the pose pinned on the chat rail (2D faces have no body).
   * `undefined` = Auto rotation.
   */
  poseExpression?: string;
  /**
   * When a text transcript already carries the conversation, the face is
   * decorative: it keeps drawing but is hidden from assistive tech.
   */
  decorative?: boolean;
}

export default function SoftFaceCompanion({
  seedKey = 'mira-face',
  accent = '#e8927c',
  status = 'idle',
  onPoke,
  moveFace,
  poseExpression,
  decorative = false,
}: SoftFaceCompanionProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const statusRef = useRef<ChatStatus>(status);
  const onPokeRef = useRef(onPoke);
  const moveFaceRef = useRef(moveFace);
  const poseRef = useRef<string | undefined>(poseExpression);
  const reducedRef = useRef(false);
  const pokeRef = useRef<(direction: string) => void>(() => {});
  statusRef.current = status;
  onPokeRef.current = onPoke;
  moveFaceRef.current = moveFace;
  poseRef.current = poseExpression;

  const name = displayNameFor(characterById(seedKey));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const state = createSoftFaceState();
    const painter = createSoftFacePainter(ctx);
    const input: SoftFaceInput = {
      hints: NO_HINTS,
      status: statusRef.current,
      voice: 0,
      lookX: 0,
      lookY: 0,
      reducedMotion: prefersReducedMotion(),
    };
    reducedRef.current = input.reducedMotion === true;
    const stopWatchingMotion = watchReducedMotion((reduced) => {
      reducedRef.current = reduced;
      input.reducedMotion = reduced;
    });

    // The buffer follows the CANVAS box (not the wrapper), so the buffer→CSS
    // transform is uniform and every radial gesture stays circular. DPR is
    // capped at 3 so a 3× phone is crisp without a 4× desktop buffer.
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    let lastW = 0;
    let lastH = 0;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const cssW = rect.width || canvas.clientWidth || 1;
      const cssH = rect.height || canvas.clientHeight || 1;
      const size = softFaceBackingSize(cssW, cssH, dpr);
      if (canvas.width !== size.width || canvas.height !== size.height) {
        canvas.width = size.width;
        canvas.height = size.height;
        lastW = size.width;
        lastH = size.height;
        painter.resize(lastW, lastH);
      } else if (lastW === 0) {
        lastW = canvas.width;
        lastH = canvas.height;
        painter.resize(lastW, lastH);
      }
    };
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    // Arrive warm — the same greeting idea as the robot face.
    setSoftFaceReaction(state, 'joy', 0.9, 1800);

    const poke = (direction: string) => {
      // `surprise` is a real table entry; a body-preset name would no-op.
      setSoftFaceReaction(state, 'surprise', 1, 700);
      onPokeRef.current?.('head', direction, `poke:head:${direction}`);
    };
    pokeRef.current = poke;

    let raf = 0;
    let last = performance.now();
    let laughSeen = -Infinity;
    let lastMoveAt = 0;
    let lastMoveKind: MoveKind | '' = '';
    // `undefined` so a pin present on first mount applies on frame 1.
    let lastPose: string | undefined = undefined;

    const loop = (now: number) => {
      const dt = Math.min(100, Math.max(0, now - last));
      last = now;

      const frame = tickEngine(dt);
      const sp = sampleSpeech();
      input.voice = sp ? Math.max(0, Math.min(1, sp.mouth)) : 0;
      input.status = statusRef.current;
      input.reducedMotion = reducedRef.current;

      // Laughter → a bright burst, exactly like the robot face's joy overlay.
      const laugh = lastLaughAt();
      if (laugh > laughSeen && Number.isFinite(laugh)) {
        laughSeen = laugh;
        setSoftFaceReaction(state, 'joy', 1, 900);
      }

      // Transient chat states own the face while active (the hint map is not
      // consulted then — the truthful signal is the status).
      const st = statusRef.current;
      const ownedByStatus = st === 'thinking' || st === 'listening';
      if (ownedByStatus) {
        input.hints = NO_HINTS;
      } else {
        // Straight from the emotion engine, every frame: no parallel emotion
        // state, no timers — the same source the robot face reads.
        input.hints = faceHintsFromEmotion(frame.face);

        // Body-only performance → face expression, never silently ignored.
        const mv = activeMove(now);
        if (mv) {
          const expr = moveFaceRef.current?.[mv.kind] ?? 'excitement';
          if (mv.kind !== lastMoveKind || now - lastMoveAt > MOVE_REFRESH_MS) {
            lastMoveKind = mv.kind;
            lastMoveAt = now;
            setSoftFaceReaction(state, expr, 0.9, MOVE_REFRESH_MS + 600);
          }
        } else {
          lastMoveKind = '';
        }
      }

      // A changed rail pin (chip tap) shows its situation on the face while
      // idle — a pinned pose must never be a dead chip on a 2D companion.
      if (poseRef.current !== lastPose) {
        lastPose = poseRef.current;
        if (st !== 'thinking' && st !== 'listening' && poseRef.current) {
          setSoftFaceReaction(state, poseRef.current, 1, 9000);
        }
      }

      advanceSoftFace(state, input, dt);
      painter.draw(state, { backdrop: 'halo' });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      ro?.disconnect();
      stopWatchingMotion();
      cancelAnimationFrame(raf);
      pokeRef.current = () => {};
    };
  }, []);

  const handlePointer = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
    const direction = x < 0.36 ? 'left' : x > 0.64 ? 'right' : 'front';
    pokeRef.current(direction);
  };

  return (
    <div
      className="absolute inset-0 flex items-center justify-center"
      data-testid="soft-face-companion"
      data-render="soft-face"
    >
      <div
        className="relative h-[min(56vh,26rem)] w-[min(calc(100vw-6rem),26rem)] cursor-pointer select-none touch-none"
        onPointerDown={handlePointer}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-full opacity-60 blur-2xl"
          style={{ background: `radial-gradient(circle at 50% 45%, ${accent}55, transparent 68%)` }}
        />
        <canvas
          ref={canvasRef}
          role={decorative ? 'presentation' : 'img'}
          aria-hidden={decorative || undefined}
          aria-label={decorative ? undefined : name}
          className="relative h-full w-full"
        />
      </div>
    </div>
  );
}
