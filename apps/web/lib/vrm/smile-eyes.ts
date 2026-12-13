/**
 * J-123 — the eyes are open by default and while smiling.
 *
 * Owner, verbatim:
 *   「oh, seems most of the time you have make all the character eyes half open,
 *    please try to make their eyes open normally. half open only when big big
 *    laughing, which is seldomlly big laugh, smile can open eye wide.」
 *
 * ROOT CAUSE. A VRoid rig's `Joy` / `Fun` expression is ONE authored morph
 * (`Fcl_ALL_Joy` / `Fcl_ALL_Fun`) that carries the mouth smile, the brows and
 * the eyelid squint in a single blend shape. `capEyeExpression` (eyes.ts) can
 * only scale that whole preset, so any cap that keeps a smile also keeps half
 * of the squint — and the live face is almost never neutral: `mapFrameToVrm`
 * folds cheek-raise into Joy, and its `relaxed` channel lands on `Fun` with a
 * floor of `(1 - mouthOpen) * 0.2` even at rest. That is why every character
 * read as permanently half-lidded.
 *
 * THE FIX. Stop applying the preset; rebuild the smile from the rig's own
 * COMPONENT morphs — `Fcl_MTH_*` (mouth) and `Fcl_BRW_*` (brows) — so the lid
 * channels are never touched by a smile. The authored squint comes back only
 * for a genuine big laugh: gated on a high laugh envelope (LAUGH_LID_MIN) and
 * driven from the rig's own `Fcl_EYE_Joy` / `Fcl_EYE_Fun` squint morph.
 *
 * Discovery is by morph-target NAME, so this works for every cast rig with no
 * per-id tuning (the whole roster is VRoid exports with the standard Fcl_ set).
 * A rig with no component mouth morph (seed-san's atlas demo, plain glTF
 * heads) is not retargetable and keeps its authored preset — there is nothing
 * to split there, and zeroing it would delete its only smile.
 *
 * Blinking is untouched: it writes its own `Blink` preset (Fcl_EYE_Close) and
 * this module never writes that channel, so the BlinkClock keeps working
 * normally while a smile is at full weight.
 */
import type * as THREE from 'three';

export type SmileKind = 'joy' | 'fun';

export type MorphSlot = { mesh: THREE.Mesh; index: number };

/** A lid slot plus how hard a big laugh may drive it (1 = the authored squint). */
export type LidSlot = MorphSlot & { scale: number };

export type SmileRig = {
  mouth: Record<SmileKind, MorphSlot[]>;
  brow: Record<SmileKind, MorphSlot[]>;
  /** authored squint morphs (preferred) + close fallback, for a big laugh only */
  laughLids: LidSlot[];
  /**
   * True when at least one smile kind has a component MOUTH morph. Only then
   * can the preset be dropped without deleting the smile itself.
   */
  retargetable: boolean;
};

export type SmileState = Record<SmileKind, number> & { laugh: number };

export function emptySmileState(): SmileState {
  return { joy: 0, fun: 0, laugh: 0 };
}

/**
 * The six-preset fold (`Joy`, `Fun`, plus the `relaxed`→`Fun` alias on VRoid)
 * in one place. Anything else stays on the old path.
 */
const SMILE_KIND: Readonly<Record<string, SmileKind>> = {
  happy: 'joy',
  joy: 'joy',
  fun: 'fun',
  relaxed: 'fun',
};

export function smileKindOf(expressionName: string): SmileKind | null {
  return SMILE_KIND[expressionName.trim().toLowerCase()] ?? null;
}

const MOUTH_MORPHS: Readonly<Record<SmileKind, readonly string[]>> = {
  joy: ['Fcl_MTH_Joy'],
  fun: ['Fcl_MTH_Fun'],
};

const BROW_MORPHS: Readonly<Record<SmileKind, readonly string[]>> = {
  joy: ['Fcl_BRW_Joy'],
  fun: ['Fcl_BRW_Fun'],
};

/**
 * A big laugh may use the model's authored lid squint. Prefer the full `Joy`
 * morph; split L/R rigs get both halves; `Fun` is the fallback; a rig with no
 * authored squint closes the lids by half a blink so the laugh still reads
 * without sealing the iris.
 */
const JOY_LID_MORPHS = ['Fcl_EYE_Joy', 'Fcl_EYE_Joy_L', 'Fcl_EYE_Joy_R'] as const;
const FUN_LID_MORPHS = ['Fcl_EYE_Fun', 'Fcl_EYE_Fun_L', 'Fcl_EYE_Fun_R'] as const;
const CLOSE_LID_MORPHS = ['Fcl_EYE_Close', 'Fcl_EYE_Close_L', 'Fcl_EYE_Close_R'] as const;

/** Below this laugh level the lids stay fully open: a smile never squints. */
export const LAUGH_LID_MIN = 0.55;

/** The only lid weight a big laugh is allowed to produce (0 for a smile). */
export function laughLidWeight(level: number): number {
  if (!Number.isFinite(level) || level <= LAUGH_LID_MIN) return 0;
  const t = (level - LAUGH_LID_MIN) / (1 - LAUGH_LID_MIN);
  return t > 1 ? 1 : t;
}

function collectMorphSlots(root: THREE.Object3D): Map<string, MorphSlot[]> {
  const byName = new Map<string, MorphSlot[]>();
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    const dict = mesh.morphTargetDictionary;
    const influences = mesh.morphTargetInfluences;
    if (!dict || !influences) return;
    for (const [name, index] of Object.entries(dict)) {
      if (!Number.isInteger(index) || index < 0 || index >= influences.length) continue;
      const key = name.toLowerCase();
      const list = byName.get(key);
      if (list) list.push({ mesh, index });
      else byName.set(key, [{ mesh, index }]);
    }
  });
  return byName;
}

export function buildSmileRig(root: THREE.Object3D): SmileRig {
  const byName = collectMorphSlots(root);
  const pick = (names: readonly string[]): MorphSlot[] => {
    const out: MorphSlot[] = [];
    for (const name of names) out.push(...(byName.get(name.toLowerCase()) ?? []));
    return out;
  };
  const mouth: Record<SmileKind, MorphSlot[]> = {
    joy: pick(MOUTH_MORPHS.joy),
    fun: pick(MOUTH_MORPHS.fun),
  };
  const brow: Record<SmileKind, MorphSlot[]> = {
    joy: pick(BROW_MORPHS.joy),
    fun: pick(BROW_MORPHS.fun),
  };

  const joyLids = pick(JOY_LID_MORPHS);
  const funLids = pick(FUN_LID_MORPHS);
  const authored = joyLids.length ? joyLids : funLids;
  const laughLids: LidSlot[] = authored.length
    ? authored.map((slot) => ({ ...slot, scale: 1 }))
    // No authored squint: half a blink reads as a laugh, never a full seal.
    : pick(CLOSE_LID_MORPHS).map((slot) => ({ ...slot, scale: 0.5 }));

  return {
    mouth,
    brow,
    laughLids,
    retargetable: mouth.joy.length > 0 || mouth.fun.length > 0,
  };
}

function writeSlot(slot: MorphSlot, value: number): void {
  const influences = slot.mesh.morphTargetInfluences;
  if (!influences) return;
  const current = influences[slot.index] ?? 0;
  if (Math.abs(current - value) > 1e-4) influences[slot.index] = value;
}

export type SmileFrame = {
  /** mouth / brow weight this frame (max across the two smile kinds) */
  mouth: number;
  brow: number;
  /** lid weight this frame — 0 for every smile, > 0 only for a big laugh */
  lid: number;
};

const clamp01 = (v: number): number => {
  if (!Number.isFinite(v) || v <= 0) return 0;
  return v >= 1 ? 1 : v;
};

/**
 * Write the current smile / laugh frame. Call AFTER `vrm.update()` — the
 * expression manager clears its own bind targets each frame, and these
 * component morphs are deliberately not bound to any expression we keep lit.
 *
 * Returns the values it wrote so a test can assert on the seam directly.
 */
export function applySmileFrame(rig: SmileRig, state: SmileState): SmileFrame {
  if (!rig.retargetable) return { mouth: 0, brow: 0, lid: 0 };
  const joy = clamp01(state.joy);
  const fun = clamp01(state.fun);
  for (const slot of rig.mouth.joy) writeSlot(slot, joy);
  for (const slot of rig.mouth.fun) writeSlot(slot, fun);
  for (const slot of rig.brow.joy) writeSlot(slot, joy * 0.85);
  for (const slot of rig.brow.fun) writeSlot(slot, fun * 0.85);

  const lid = laughLidWeight(state.laugh);
  for (const slot of rig.laughLids) writeSlot(slot, lid * slot.scale);

  return { mouth: Math.max(joy, fun), brow: Math.max(joy, fun) * 0.85, lid };
}
