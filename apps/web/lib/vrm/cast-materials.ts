// Post-load material and texture passes. Every character shares the same
// MToon/matcap/shade path — only wardrobe texture patches stay per-id.

import * as THREE from 'three';
import {
  CAST_MATCAP_COLOR_SCALE,
  CAST_RIM_MIX_SCALE,
} from './cast-lighting-profile';
import {
  addMissingEyeHighlight,
  fillEnclosedHoles,
  paintSolidBlack,
  recolorRedToBrown,
  unifyMToonParams,
} from '../cast-adjust';
import { eyeMaterialKind, isEyeMaterial, stabilizeEyeMaterials } from './eyes';

type Role = 'eye' | 'hair' | 'shoe' | 'cloth' | 'other';

function roleOf(materialName: string, meshName: string): Role {
  if (isEyeMaterial(materialName, meshName) || eyeMaterialKind(materialName, meshName)) return 'eye';
  const n = `${materialName} ${meshName}`.toLowerCase();
  if (/hair|髪/.test(n)) return 'hair';
  if (/shoe|boot|靴/.test(n)) return 'shoe';
  if (/hoodie|jacket|coat|sweater|bottom|top|cloth|wear|onepiece|pants|skirt|shirt|dress|costume|uniform/.test(n)) return 'cloth';
  return 'other';
}

interface MToonLike {
  outlineWidthMode?: string;
  outlineWidthFactor?: number;
  shadingToonyFactor?: number;
  shadingShiftFactor?: number;
  needsUpdate?: boolean;
}

/**
 * Soft-fix thick outline / hard cel toward the shared ref MToon body setup.
 * Runs for every characterId (ref look is already near target → usually no-op).
 */
export function unifyCastMToon(root: THREE.Object3D, _characterId?: string): number {
  let n = 0;
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (roleOf(mat.name || '', mesh.name || '') === 'eye') continue;
      const m = mat as MToonLike;
      const patch = unifyMToonParams(m);
      if (!patch) continue;
      if (patch.outlineWidthFactor !== undefined) m.outlineWidthFactor = patch.outlineWidthFactor;
      if (patch.shadingToonyFactor !== undefined) m.shadingToonyFactor = patch.shadingToonyFactor;
      if (patch.shadingShiftFactor !== undefined) m.shadingShiftFactor = patch.shadingShiftFactor;
      m.needsUpdate = true;
      n += 1;
    }
  });
  return n;
}

/**
 * Universal matcap/rim temper so hair/face do not blow out under key 1.75.
 * three-vrm exposes matcapFactor as a Color (vec3), NOT a float — treating it
 * as a number was a silent no-op in PR #299.
 */
export function dampenCastMatcap(root: THREE.Object3D, _characterId?: string): number {
  let n = 0;
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      const m = mat as THREE.Material & {
        matcapFactor?: THREE.Color | number;
        rimLightingMixFactor?: number;
      };
      let touched = false;
      const cap = m.matcapFactor;
      if (cap && typeof cap === 'object' && typeof (cap as THREE.Color).r === 'number') {
        const c = cap as THREE.Color;
        if (Math.max(c.r, c.g, c.b) > 0.01) {
          c.multiplyScalar(CAST_MATCAP_COLOR_SCALE);
          touched = true;
        }
      } else if (typeof cap === 'number' && cap > 0.01) {
        // Defensive: older/alternate MToon builds may still expose a float.
        (m as { matcapFactor: number }).matcapFactor = Math.min(cap, cap * CAST_MATCAP_COLOR_SCALE);
        touched = true;
      }
      if (typeof m.rimLightingMixFactor === 'number' && m.rimLightingMixFactor > 0.15) {
        m.rimLightingMixFactor = Math.min(
          m.rimLightingMixFactor,
          m.rimLightingMixFactor * CAST_RIM_MIX_SCALE,
        );
        touched = true;
      }
      if (touched) {
        m.needsUpdate = true;
        n += 1;
      }
    }
  });
  return n;
}

/**
 * Floor near-black MToon shade so soft toon (Sendagaya ShadeShift −0.6) never
 * collapses to pure black under grazing key. three-vrm uses shadeColorFactor;
 * the legacy shadeColor alias does not exist on MToonMaterial.
 */
export function floorCastShadeColors(root: THREE.Object3D): number {
  let n = 0;
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (isEyeMaterial(mat.name || '', mesh.name || '')) continue;
      const m = mat as THREE.Material & {
        shadeColorFactor?: THREE.Color;
        shadeColor?: THREE.Color;
      };
      const shade = m.shadeColorFactor ?? m.shadeColor;
      if (!shade || typeof shade.r !== 'number') continue;
      const lum = Math.max(shade.r, shade.g, shade.b);
      if (lum >= 0.2) continue;
      if (lum < 1e-4) shade.setRGB(0.45, 0.43, 0.42);
      else shade.multiplyScalar(0.2 / lum);
      m.needsUpdate = true;
      n += 1;
    }
  });
  return n;
}

function editTexture(
  tex: THREE.Texture | null | undefined,
  fn: (data: Uint8ClampedArray, w: number, h: number) => void,
): boolean {
  if (!tex || typeof document === 'undefined') return false;
  const image = tex.image as (CanvasImageSource & { width?: number; height?: number }) | null;
  const w = image?.width ?? 0;
  const h = image?.height ?? 0;
  if (!image || w < 2 || h < 2) return false;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;
  ctx.drawImage(image, 0, 0);
  const img = ctx.getImageData(0, 0, w, h);
  fn(img.data, w, h);
  ctx.putImageData(img, 0, 0);
  tex.image = canvas;
  tex.needsUpdate = true;
  return true;
}

function mapsOf(mat: THREE.Material): THREE.Texture[] {
  const m = mat as THREE.MeshStandardMaterial;
  return [m.map, m.emissiveMap].filter((t): t is THREE.Texture => !!t);
}

/** Texture-only wardrobe fixes. No mesh edits. */
export function patchCastTextures(root: THREE.Object3D, characterId: string): void {
  const pants = characterId === 'a75-sorano';
  const clothBlack = characterId === 'a94-rita';
  const hair = characterId === 'a103-rockredgradientjk';
  const eye = characterId === 'a105-serizawa-aoi';
  if (!pants && !clothBlack && !hair && !eye) return;
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      const role = roleOf(mat.name || '', mesh.name || '');
      const name = `${mat.name || ''} ${mesh.name || ''}`.toLowerCase();
      if (pants && (/bottom|pants|trouser/.test(name) || /body/.test(name))) {
        for (const tex of mapsOf(mat)) {
          editTexture(tex, (data, w, h) => { fillEnclosedHoles(data, w, h); });
        }
      }
      if (clothBlack && role === 'cloth') {
        for (const tex of mapsOf(mat)) editTexture(tex, (data) => { paintSolidBlack(data); });
      }
      if (hair && role === 'hair') {
        for (const tex of mapsOf(mat)) editTexture(tex, (data) => { recolorRedToBrown(data); });
      }
      if (eye && role === 'eye' && /iris|highlight|瞳|ハイライト/.test(name)) {
        for (const tex of mapsOf(mat)) {
          editTexture(tex, (data, w, h) => { addMissingEyeHighlight(data, w, h); });
        }
      }
    }
  });
}

/**
 * Char 13: iris/highlight missing, a red socket shows through, then the pupil
 * pops in and out. Keep the eye meshes drawn in front from the first frame
 * and stop a red untextured iris from reading as the socket.
 */
export function stabilizeCastEyes(root: THREE.Object3D, characterId: string): void {
  if (characterId !== 'a63-hinoame-satuki-mei-sirayuki') return;
  // Char 13: red untextured iris reads as an empty socket until textures land.
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (eyeMaterialKind(mat.name || '', mesh.name || '') !== 'iris') continue;
      const m = mat as THREE.MeshStandardMaterial;
      const col = m.color;
      if (col && col.r > col.g + 0.18 && col.r > 0.35 && !m.map) {
        col.setRGB(0.12, 0.07, 0.06);
        m.needsUpdate = true;
      }
    }
  });
}

/**
 * J-129 — badge 124 (`a289-mobstudentglasses`) wears glasses whose lenses must
 * be fully see-through so his eyes read. Keyed by CHARACTER ID and the exact
 * lens material authored in that rig, never by a name substring: the frame
 * material (`Accessory_GlassesHiFrame_01_MATCAP`) sits on the same mesh
 * primitive set and must keep catching light, and another character's glasses
 * must not change. Only the lens is cleared.
 */
const CLEAR_GLASSES_LENSES: Readonly<Record<string, readonly string[]>> = {
  'a289-mobstudentglasses': ['accessory_glasseshilens_01_matcap'],
};

/** glTF exporters append " (Instance)"; the authored name is the stable key. */
function normalizeMaterialName(name: string): string {
  return name.replace(/\s*\(instance\)\s*$/i, '').trim().toLowerCase();
}

/** Returns how many lens materials were made clear (0 when not badge 124). */
export function clearCastGlassesLenses(root: THREE.Object3D, characterId?: string): number {
  if (!characterId) return 0;
  const lenses = CLEAR_GLASSES_LENSES[characterId];
  if (!lenses) return 0;
  const wanted = new Set(lenses);
  let cleared = 0;
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!wanted.has(normalizeMaterialName(mat.name || ''))) continue;
      // Fully clear: alpha 0, no depth write (so it cannot hide the eyes or
      // z-fight them), and no cutout test. The frame material is untouched.
      if (!mat.transparent) mat.transparent = true;
      if (mat.opacity !== 0) mat.opacity = 0;
      if (mat.depthWrite) mat.depthWrite = false;
      if (mat.alphaTest !== 0) mat.alphaTest = 0;
      mat.needsUpdate = true;
      cleared += 1;
    }
  });
  return cleared;
}

/**
 * Shared post-load path: shade floor, MToon unify, matcap/rim dampen, eyes.
 * Wardrobe texture patches run when characterId is set (chat / preview / thumbs / bake).
 */
export function applyCastShaderLook(root: THREE.Object3D, characterId?: string): void {
  floorCastShadeColors(root);
  unifyCastMToon(root, characterId);
  dampenCastMatcap(root, characterId);
  stabilizeEyeMaterials(root);
  if (characterId) {
    clearCastGlassesLenses(root, characterId);
    patchCastTextures(root, characterId);
    stabilizeCastEyes(root, characterId);
  }
}
