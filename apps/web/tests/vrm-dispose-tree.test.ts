import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { collectMaterialTextures, disposeAvatarTree } from '../lib/vrm/dispose-tree';

// `clearAvatar()` used to be removeFromParent() only: a VRM's MToon atlases,
// geometries and skeleton bone texture survived every character switch. These
// tests assert the disposals actually happen, once per distinct object, and
// that nothing NEW is disposed (the stage props/room are not ours here).

function texture(): THREE.Texture {
  const t = new THREE.Texture();
  t.dispose = vi.fn();
  return t;
}

function meshWith(
  material: THREE.Material,
  geometry: THREE.BufferGeometry = new THREE.BufferGeometry(),
): THREE.Mesh {
  return new THREE.Mesh(geometry, material);
}

describe('collectMaterialTextures', () => {
  it('finds standard map slots', () => {
    const map = texture();
    const normal = texture();
    const material = new THREE.MeshStandardMaterial({ map, normalMap: normal });
    const found = collectMaterialTextures(material);
    expect(found.has(map)).toBe(true);
    expect(found.has(normal)).toBe(true);
    expect(found.size).toBe(2);
  });

  it('finds MToon-style slots that are not in the standard list', () => {
    const shade = texture();
    const matcap = texture();
    const material = new THREE.MeshStandardMaterial();
    (material as unknown as Record<string, unknown>).shadeMultiplyTexture = shade;
    (material as unknown as Record<string, unknown>).matcapTexture = matcap;
    const found = collectMaterialTextures(material);
    expect(found.has(shade)).toBe(true);
    expect(found.has(matcap)).toBe(true);
  });

  it('finds textures that live inside ShaderMaterial uniforms', () => {
    const uniformMap = texture();
    const material = new THREE.ShaderMaterial({
      uniforms: { someMap: { value: uniformMap }, amount: { value: 0.5 } },
    });
    expect(collectMaterialTextures(material).has(uniformMap)).toBe(true);
  });

  it('ignores non-texture values', () => {
    const material = new THREE.MeshStandardMaterial();
    (material as unknown as Record<string, unknown>).someNumber = 42;
    (material as unknown as Record<string, unknown>).someVector = new THREE.Vector3();
    expect(collectMaterialTextures(material).size).toBe(0);
  });
});

describe('disposeAvatarTree', () => {
  it('disposes every texture, geometry and material of the leaving avatar', () => {
    const map = texture();
    const material = new THREE.MeshStandardMaterial({ map });
    const geometry = new THREE.BufferGeometry();
    const geometryDispose = vi.spyOn(geometry, 'dispose');
    const materialDispose = vi.spyOn(material, 'dispose');
    const root = new THREE.Group();
    root.add(meshWith(material, geometry));

    const disposed = disposeAvatarTree(root);

    expect(map.dispose).toHaveBeenCalledTimes(1);
    expect(geometryDispose).toHaveBeenCalledTimes(1);
    expect(materialDispose).toHaveBeenCalledTimes(1);
    expect(disposed).toBe(3); // one texture + one geometry + one material
  });

  it('disposes a texture shared by several meshes exactly once', () => {
    const shared = texture();
    const materialA = new THREE.MeshStandardMaterial({ map: shared });
    const materialB = new THREE.MeshStandardMaterial({ map: shared });
    const root = new THREE.Group();
    root.add(meshWith(materialA), meshWith(materialB));

    disposeAvatarTree(root);

    expect(shared.dispose).toHaveBeenCalledTimes(1);
  });

  it('handles a multi-material mesh and material arrays', () => {
    const a = texture();
    const b = texture();
    const materialA = new THREE.MeshStandardMaterial({ map: a });
    const materialB = new THREE.MeshBasicMaterial({ map: b });
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), [materialA, materialB]);
    const root = new THREE.Group();
    root.add(mesh);

    disposeAvatarTree(root);

    expect(a.dispose).toHaveBeenCalledTimes(1);
    expect(b.dispose).toHaveBeenCalledTimes(1);
  });

  it('disposes the skeleton of a skinned mesh (the bone texture)', () => {
    const mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
    const skeletonDispose = vi.fn();
    (mesh as unknown as { skeleton: unknown }).skeleton = { dispose: skeletonDispose };
    const root = new THREE.Group();
    root.add(mesh);

    disposeAvatarTree(root);

    expect(skeletonDispose).toHaveBeenCalledTimes(1);
  });

  it('walks nested groups', () => {
    const map = texture();
    const inner = new THREE.Group();
    inner.add(meshWith(new THREE.MeshStandardMaterial({ map })));
    const root = new THREE.Group();
    root.add(inner);

    expect(disposeAvatarTree(root)).toBeGreaterThan(0);
    expect(map.dispose).toHaveBeenCalledTimes(1);
  });

  it('is a no-op for null/undefined', () => {
    expect(disposeAvatarTree(null)).toBe(0);
    expect(disposeAvatarTree(undefined)).toBe(0);
  });
});
