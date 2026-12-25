// Shared helpers for owner MV### Mixkit stream vault rows.
export type MixkitSeed = { title: string; mixNum: number; durationMs: number; mixSlug?: string };
export type VaultStreamStyle = 'jpop' | 'uspop' | 'world';
export interface VaultStreamRow {
  id: string; ownerCode: string; style: VaultStreamStyle; title: string; url: string;
  durationMs: number; license: 'Mixkit-Free'; credit: string; source: string;
}
export function slugify(title: string): string {
  return title.toLowerCase().replace(/[!?.']/g, '').replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-').replace(/-+/g, '-');
}
export function mixPreview(seed: MixkitSeed): string {
  // Mixkit moved previews to /music/<id>/<id>.mp3; the old
  // /music/preview/mixkit-<slug>-<id>.mp3 paths now answer HTTP 403.
  return `https://assets.mixkit.co/music/${seed.mixNum}/${seed.mixNum}.mp3`;
}
export function ownerCode(n: number): string { return `MV${String(n).padStart(3, '0')}`; }
export function buildVaultStreamTracks(seeds: readonly MixkitSeed[], firstMv: number, style: VaultStreamStyle) {
  return seeds.map((seed, i) => {
    const code = ownerCode(firstMv + i);
    return { id: code, ownerCode: code, style, title: seed.title, url: mixPreview(seed), durationMs: seed.durationMs, license: 'Mixkit-Free' as const, credit: 'Mixkit', source: 'https://mixkit.co/free-stock-music/' };
  });
}
