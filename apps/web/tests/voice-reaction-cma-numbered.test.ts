import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import {
  CMA_REACTION_ARCHIVE_CODES,
  CMA_REACTION_DROPPED_CODES,
  CMA_REACTION_GALLERY,
  CMA_REACTION_KEEP_CODES,
  CMA_REACTION_OWNER_DELETE_CODES,
  CMA_REACTION_RANGE,
  expectedCmaReactionCodes,
} from '../lib/cma-reaction-gallery';

const row = readFileSync(join(__dirname, '../components/EmotionClipRow.tsx'), 'utf8');

describe('select reaction row = numbered CMA newer set only', () => {
  it('ships owner #1–23 keepers and Want/Skip select row', () => {
    expect(CMA_REACTION_RANGE.from).toBe(304);
    expect(CMA_REACTION_RANGE.to).toBe(366);
    expect(CMA_REACTION_KEEP_CODES).toHaveLength(13);
    expect(CMA_REACTION_ARCHIVE_CODES).toHaveLength(3);
    expect(CMA_REACTION_OWNER_DELETE_CODES).toHaveLength(10);
    expect(CMA_REACTION_DROPPED_CODES.length).toBeGreaterThanOrEqual(50);
    // 13 owner #1–23 keepers + 108 New-poke batch clips (CMA00448–CMA00555)
    // + 9 hand-picked 2026-12-02 pm clips (CMA00557–CMA00645; CMA00624 was
    // removed on 2026-12-06 with rail chip 9).
    expect(CMA_REACTION_GALLERY).toHaveLength(130);
    expect(CMA_REACTION_GALLERY.map((c) => c.code)).toEqual(expectedCmaReactionCodes());
    expect(row).toContain('CMA_REACTION_GALLERY');
    expect(row).toContain('data-reaction-n={n}');
    expect(row).toContain('data-cma-code={clip.code}');
    expect(row).toContain('setCmaReactionVerdict');
    expect(row).not.toContain('CLIP_LIBRARY[');
    expect(row).not.toMatch(/previewLibraryClip|CLIP_LIBRARY\[/);
  });
});
