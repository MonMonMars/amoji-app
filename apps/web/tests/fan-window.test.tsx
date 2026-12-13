/**
 * J-117 perf guard: the rail is ~96 characters today and ~189 after J-108, but
 * a glide must never pay for the whole roster. ArcFan culls to the cards near
 * the painted centre, so a coast repaints ~11 nodes — not 189. That is the
 * reason the momentum is cheap enough to run per frame.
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

describe('the fan paints a window, not the whole roster (J-117)', () => {
  it('keeps ~11 cards mounted however long the roster is', () => {
    expect(mounted(mount(96, 40))).toBe(11);
    expect(mounted(mount(189, 94))).toBe(11);
  });

  it('never mounts the roster, so gliding cannot scale with card count', () => {
    expect(mounted(mount(189, 0))).toBeLessThanOrEqual(11);
    expect(mounted(mount(189, 188))).toBeLessThanOrEqual(11);
  });
});
