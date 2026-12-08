// Bounded fan-out for asset loads.
//
// CompanionCanvas used to start EVERY clip request at once (153 playable
// idles + the performance pack). On a phone that is a burst of parallel
// fetches, parses and retained AnimationClips inside a tab iOS is already
// trying to evict. This hands out a fixed number of slots and starts the next
// item the moment one settles. Desktop passes `Infinity`, which reproduces
// the old "start everything" behaviour exactly.
//
// `run` MUST call its `settle` callback exactly once — on success, on error,
// or when its own retry chain gives up. A pool that never hears back simply
// stops handing out slots, which is the safe failure.

export interface LoadPool {
  /** Stop handing out new slots. In-flight `run` calls finish on their own. */
  cancel(): void;
}

export function createLoadPool<T>(
  items: readonly T[],
  slots: number,
  run: (item: T, settle: () => void) => void,
): LoadPool {
  const limit = Number.isFinite(slots)
    ? Math.max(1, Math.floor(slots))
    : Math.max(1, items.length);
  let next = 0;
  let active = 0;
  let stopped = false;

  const pump = (): void => {
    if (stopped) return;
    while (active < limit && next < items.length) {
      const item = items[next]!;
      next += 1;
      active += 1;
      run(item, () => {
        active -= 1;
        pump();
      });
    }
  };

  pump();
  return {
    cancel() {
      stopped = true;
    },
  };
}
