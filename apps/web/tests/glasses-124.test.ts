import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { applyCastShaderLook, clearCastGlassesLenses } from '../lib/vrm/cast-materials';

// J-129 — owner: 「please make the glasses of character 124 into transparent,
// totally transparent, so we can see his eyes.」 Badge 124 is
// a289-mobstudentglasses; its lens material is authored separately from the
// frame. The lens must read clear, the frame must keep catching light, and no
// other character may change.

const BADGE_124 = 'a289-mobstudentglasses';
const LENS = 'Accessory_GlassesHiLens_01_MATCAP (Instance)';
const FRAME = 'Accessory_GlassesHiFrame_01_MATCAP (Instance)';

function glassesRig(opts?: { lensOpacity?: number }) {
  const root = new THREE.Group();
  const lens = new THREE.MeshStandardMaterial({
    name: LENS,
    transparent: true,
    opacity: opts?.lensOpacity ?? 0.35,
    depthWrite: false,
  });
  const frame = new THREE.MeshStandardMaterial({
    name: FRAME,
    transparent: false,
    opacity: 1,
    depthWrite: true,
  });
  const lensMesh = new THREE.Mesh(new THREE.BufferGeometry(), lens);
  lensMesh.name = 'Body';
  const frameMesh = new THREE.Mesh(new THREE.BufferGeometry(), frame);
  frameMesh.name = 'Body';
  root.add(lensMesh, frameMesh);
  return { root, lens, frame };
}

describe('J-129 — badge 124 glasses lenses are fully transparent', () => {
  it('clears the lens through the shared post-load path', () => {
    const { root, lens, frame } = glassesRig();
    applyCastShaderLook(root, BADGE_124);

    expect(lens.opacity).toBe(0);
    expect(lens.transparent).toBe(true);
    expect(lens.depthWrite).toBe(false);
    expect(lens.alphaTest).toBe(0);
    // Not blanked: the object still exists and its alpha blending stays on.
    expect(lens.visible).not.toBe(false);

    // Frames are a different material and keep their shading.
    expect(frame.opacity).toBe(1);
    expect(frame.transparent).toBe(false);
    expect(frame.depthWrite).toBe(true);
  });

  it('leaves another character’s identical glasses material alone', () => {
    const { root, lens, frame } = glassesRig();
    applyCastShaderLook(root, 'a290-draymale');

    expect(lens.opacity).toBe(0.35);
    expect(lens.depthWrite).toBe(false);
    expect(frame.opacity).toBe(1);
    expect(frame.transparent).toBe(false);
  });

  it('is keyed by character id, not by material name alone', () => {
    const { root, lens } = glassesRig();
    expect(clearCastGlassesLenses(root)).toBe(0);
    expect(lens.opacity).toBe(0.35);
    expect(clearCastGlassesLenses(root, 'a289-mobstudentglasses')).toBe(1);
    expect(lens.opacity).toBe(0);
  });

  it('matches the authored name with or without the exporter suffix', () => {
    const root = new THREE.Group();
    const bare = new THREE.MeshStandardMaterial({
      name: 'Accessory_GlassesHiLens_01_MATCAP',
      transparent: true,
      opacity: 0.5,
    });
    root.add(new THREE.Mesh(new THREE.BufferGeometry(), bare));
    expect(clearCastGlassesLenses(root, BADGE_124)).toBe(1);
    expect(bare.opacity).toBe(0);
  });
});
