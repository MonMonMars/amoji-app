// Free the GPU/CPU resources of a character that is leaving the stage.
//
// `clearAvatar()` used to be `avatar?.root.removeFromParent()` only. three.js
// does not free anything on remove: the VRM's geometries, its textures (MToon
// base/pbr/shade/rim/matcap atlases, usually 2K each) and its skeleton bone
// texture stay referenced by nothing — or, worse, stay alive inside the old
// GLTF parse result — while a new model allocates its own. A couple of
// character switches on a phone is therefore several hundred MB of VRM
// textures, which is exactly the tab budget iOS enforces by killing the
// context. This walks the tree once and disposes each distinct object once.

import * as THREE from 'three';

function isTexture(value: unknown): value is THREE.Texture {
  return !!value && (value as THREE.Texture).isTexture === true;
}

function addFromValue(value: unknown, out: Set<THREE.Texture>): void {
  if (isTexture(value)) {
    out.add(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const entry of value) if (isTexture(entry)) out.add(entry);
  }
}

/**
 * Collect every texture a material can hold: standard slots (`map`,
 * `normalMap`, …), MToon slots (`shadeMultiplyTexture`, `matcapTexture`, …)
 * and `ShaderMaterial.uniforms`. Own enumerable keys cover all three without
 * a hard-coded slot list that would silently miss the next material type.
 */
export function collectMaterialTextures(
  material: THREE.Material,
  out: Set<THREE.Texture> = new Set(),
): Set<THREE.Texture> {
  const record = material as unknown as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (key === 'uniforms') continue;
    addFromValue(record[key], out);
  }
  const uniforms = record.uniforms as Record<string, { value?: unknown }> | undefined;
  if (uniforms && typeof uniforms === 'object') {
    for (const uniform of Object.values(uniforms)) {
      if (uniform && typeof uniform === 'object') addFromValue(uniform.value, out);
    }
  }
  return out;
}

/**
 * Dispose everything `root` owns. Returns how many distinct objects were
 * disposed (geometries + materials + textures + skeletons), which is what the
 * guard test asserts against.
 */
export function disposeAvatarTree(root: THREE.Object3D | null | undefined): number {
  if (!root) return 0;
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const skeletons = new Set<THREE.Skeleton>();

  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if ((mesh as unknown as { isMesh?: boolean }).isMesh === true) {
      if (mesh.geometry) geometries.add(mesh.geometry);
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of mats) {
        if (!material) continue;
        materials.add(material);
        collectMaterialTextures(material, textures);
      }
    }
    const skinned = node as THREE.SkinnedMesh;
    if (
      (skinned as unknown as { isSkinnedMesh?: boolean }).isSkinnedMesh === true
      && skinned.skeleton
    ) {
      skeletons.add(skinned.skeleton);
    }
  });

  // Textures first: a material may still be bound while its map is released,
  // and three re-uploads a texture only if it is asked to draw with it again.
  for (const texture of textures) texture.dispose();
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const skeleton of skeletons) {
    (skeleton as unknown as { dispose?: () => void }).dispose?.();
  }

  return textures.size + geometries.size + materials.size + skeletons.size;
}
