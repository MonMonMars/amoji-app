// Reduced-motion preference, kept in one place so both the face and its tests
// read the exact same signal. Node/SSR (no matchMedia) is "not reduced"; the
// face starts moving only after a real browser confirms the preference.

type MediaQueryListLike = {
  matches: boolean;
  addEventListener?: (type: 'change', listener: (e: { matches: boolean }) => void) => void;
  removeEventListener?: (type: 'change', listener: (e: { matches: boolean }) => void) => void;
  addListener?: (listener: (e: { matches: boolean }) => void) => void;
  removeListener?: (listener: (e: { matches: boolean }) => void) => void;
};

function media(): ((query: string) => MediaQueryListLike) | null {
  const g = globalThis as { matchMedia?: (query: string) => MediaQueryListLike };
  if (typeof g.matchMedia === 'function') return g.matchMedia.bind(globalThis);
  const w = globalThis as { window?: { matchMedia?: (query: string) => MediaQueryListLike } };
  if (w.window && typeof w.window.matchMedia === 'function') return w.window.matchMedia.bind(w.window);
  return null;
}

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export function prefersReducedMotion(): boolean {
  const mm = media();
  if (!mm) return false;
  try {
    return mm(REDUCED_MOTION_QUERY).matches === true;
  } catch {
    return false;
  }
}

/** Subscribe to changes. Returns a no-op unsubscribe when unsupported. */
export function watchReducedMotion(onChange: (reduced: boolean) => void): () => void {
  const mm = media();
  if (!mm) return () => {};
  let mql: MediaQueryListLike;
  try {
    mql = mm(REDUCED_MOTION_QUERY);
  } catch {
    return () => {};
  }
  const handler = (e: { matches: boolean }) => onChange(e.matches === true);
  if (typeof mql.addEventListener === 'function') {
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener?.('change', handler);
  }
  if (typeof mql.addListener === 'function') {
    mql.addListener(handler);
    return () => mql.removeListener?.(handler);
  }
  return () => {};
}
