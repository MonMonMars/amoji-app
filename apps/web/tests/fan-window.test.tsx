/**
 * Perf guard: the rail is long (J-108 roster), but ArcFan culls to the cards
 * near the painted centre (~11 nodes), so paint cost does not scale with
 * roster length. Kept after J-158 restored discrete stepping (J-117 momentum
 * removed); the window cull itself predates momentum.
 *
 * Measured 2026-12-13: 11 cards mounted for a 189-item roster at rest.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ArcFan from '../components/ArcFan';

function mount(count: number, selectedIndex: number): string {
  const items = Array.from({ length: count }, (_, i) => ({ id: `c${i}` }));
  return renderToStaticMarkup(
    <ArcFan
      size="portrait"
      ariaLabel="perf"
      items={items}
      selectedId={`c${selectedIndex}`}
      onSelect={() => {}}
      label={(c) => c.id}
    >
      {() => null}
    </ArcFan>,
  );
}

const mounted = (html: string) => (html.match(/data-row-item=/g) ?? []).length;

describe('the fan paints a window, not the whole roster', () => {
  it('keeps ~11 cards mounted however long the roster is', () => {
    expect(mounted(mount(96, 40))).toBe(11);
    expect(mounted(mount(189, 94))).toBe(11);
  });

  it('never mounts the roster, so scrolling cannot scale with card count', () => {
    expect(mounted(mount(189, 0))).toBeLessThanOrEqual(11);
    expect(mounted(mount(189, 188))).toBeLessThanOrEqual(11);
  });
});
