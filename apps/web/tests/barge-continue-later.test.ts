import { describe, expect, it } from 'vitest';
import { continueLaterLine } from '../lib/barge-continue-later';

describe('barge continue-later (J-175)', () => {
  it('returns a short deferral in each selected language', () => {
    expect(continueLaterLine('en')).toMatch(/continue|later|listening/i);
    expect(continueLaterLine('yue')).toMatch(/之後|繼續|聽/);
    expect(continueLaterLine('zh')).toMatch(/之后|之後|继续|繼續|听|聽/);
    expect(continueLaterLine('ja')).toMatch(/あとで|続け/);
  });

  it('falls back to English for unknown lang', () => {
    expect(continueLaterLine('xx')).toBe(continueLaterLine('en'));
  });
});
