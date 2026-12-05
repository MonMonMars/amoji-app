/**
 * Where a roster entry's VRM comes from.
 *
 * `modelUrl` is the URL the app actually loads at runtime:
 *  - a relative `want/<file>.vrm` is same-origin — it must be downloaded into
 *    `apps/web/public/models/want/` at build time from the GitHub release;
 *  - an absolute `https://…` URL streams straight from a CDN that sends
 *    `Access-Control-Allow-Origin` (GitHub *release* downloads redirect to
 *    release-assets.githubusercontent.com without CORS, so they cannot be used
 *    at runtime — only as a build-time download source).
 *
 * Kept in its own module so the fetcher and the tests share one predicate
 * instead of re-deriving the rule.
 */
export function isRemoteModelUrl(modelUrl) {
  return typeof modelUrl === 'string' && /^https?:\/\//i.test(modelUrl);
}

/** Build-time download URL for a release-hosted, relative roster entry. */
export function releaseAssetUrl(releaseTag, modelFile) {
  return `https://github.com/MonMonMars/amoji-app/releases/download/${releaseTag}/${modelFile}`;
}
