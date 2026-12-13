/**
 * The dense numbered strip that puts the `姿` contents OUTSIDE — and the proof
 * that the `V…` poke-voice strip beside it is GONE.
 *
 * Owner 2026-12-08 03:10: "Keep them but show all the buttons outside on the
 * chat room. And show them with number. So I can select which one to stay."
 *
 * Owner 2026-12-13 (J-135), verbatim: 「all the VXX are the same voices, please
 * delete all VXX」. The pose strip stays (`P1…PN`); the voice strip is not
 * mounted, so no `V…` row can be painted at all.
 *
 * These tests pin the count (every pose row, no silently dropped rows), the
 * numbering, the tap wiring, the shared wheel policy, the placement guards
 * against her body, her 2D face and the composer, and the retirement of the
 * voice strip.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

import ChatRailDenseColumns from '../components/ChatRailDenseColumns';
import {
  DENSE_RAIL_MAX_PX,
  DENSE_RAIL_MIN_PX,
  chatDenseRailLayout,
  chatRailLayout,
  rectsIntersect,
} from '../lib/chat-rails-geometry';
import { posePickerGroups, posePickerOptions, visiblePosePickerGroups, visiblePosePickerOptions } from '../lib/pose-picker';
import {
  poseLibraryNumbering,
  visiblePoseLibraryNumbering,
} from '../lib/rail-numbering';
import { t } from '../lib/prefs';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

function markup(gender: 'female' | 'male' = 'female', selectedPose: string | null = null) {
  return renderToStaticMarkup(
    <ChatRailDenseColumns
      lang="en"
      gender={gender}
      selectedPose={selectedPose}
      onPickPose={() => {}}
    />,
  );
}

describe('every library row is outside, once, with its number', () => {
  it('renders one chip per visible pose-library row — the real count, none dropped', () => {
    const html = markup();
    const chips = [...html.matchAll(/data-pose-lib-key="(P\d+)"/g)].map((m) => m[1]);
    // J-131: the 22 rail clips the owner deleted are absent from every pose
    // surface, while their P-number slots stay reserved (gaps, never renumber).
    expect(chips).toHaveLength(visiblePosePickerOptions().length);
    expect(chips.length).toBe(visiblePoseLibraryNumbering().length);
    expect(chips.length).toBeLessThan(posePickerOptions().length);
    expect(new Set(chips).size).toBe(chips.length);
    // Order = the numbering order, so the first visible key is first on screen.
    expect(chips).toEqual(visiblePoseLibraryNumbering().map((r) => r.key));
    for (const deleted of ['P1', 'P6']) {
      expect(chips, `${deleted} is a deleted rail pose`).not.toContain(deleted);
    }
  });

  it('renders NO poke-voice strip and no V-numbered chip (owner, 2026-12-13)', () => {
    for (const gender of ['female', 'male'] as const) {
      const html = markup(gender);
      expect(html, gender).not.toContain('chat-dense-voice');
      expect(html, gender).not.toContain('data-voice-code');
      expect(html, gender).not.toContain('data-voice-lib-key');
      // No painted chip face may be a `V` number.
      expect(html, gender).not.toMatch(/>V\d+</);
    }
  });

  it('carries the number, the accessible name and the clip for every visible chip', () => {
    const html = markup();
    for (const row of visiblePoseLibraryNumbering()) {
      expect(html, row.key).toContain(`data-pose-lib-number="${row.n}"`);
      expect(html, row.key).toContain(`data-pose-clip="${row.clipId}"`);
      const name = `${row.key} ${row.label} ${row.name}`;
      expect(html, row.key).toContain(t('en', 'posePickerAria', { name }));
    }
    // A deleted rail pose is absent — not hidden, not greyed.
    expect(html).not.toContain('data-pose-clip="lib_C112"');
    expect(html).not.toContain('data-pose-clip="lib_C121"');
  });

  it('separates the visible groups with a hairline instead of a label row', () => {
    const html = markup();
    // J-131: both martial clips (C120, C121) are among the 22 deleted rail
    // poses, so the visible picker has no martial group left to separate.
    expect(posePickerGroups().map((g) => g.id)).toEqual(['owner', 'dance', 'martial', 'other']);
    const groups = visiblePosePickerGroups().map((g) => g.id);
    expect(groups).toEqual(['owner', 'dance', 'other']);
    for (const id of ['dance', 'other']) {
      expect(html).toContain(`data-pose-lib-separator="${id}"`);
    }
    expect(html).not.toContain('data-pose-lib-separator="martial"');
    // No group heading text: labels would eat the density.
    expect(html).not.toContain(t('en', 'posePickerGroupDances'));
    // No animate-* class on the strips (reduced motion has nothing to disable).
    expect(html).not.toMatch(/animate-(bounce|pulse|spin|ping)/);
  });

  it('is always visible — no gate, no expand/collapse, same as the rails', () => {
    const html = markup();
    // One strip since J-135: the pose library. The voice strip is retired.
    expect((html.match(/data-dense-gate="none"/g) ?? [])).toHaveLength(1);
    const src = read('components/ChatRailDenseColumns.tsx');
    expect(src).not.toContain('setOpen');
    expect(src).not.toContain('aria-expanded');
    expect(src).not.toContain('aria-controls');
  });

  it('keeps the 姿 / 声 triggers mounted — he said keep them', () => {
    const page = read('app/chat/page.tsx');
    expect(page).toContain('<PosePicker');
    expect(page).toContain('<PokeVoicePicker');
    expect(page).toContain('<ChatRailDenseColumns');
    // The pickers must not be removed to make room for the strips.
    expect(page).not.toContain('POKE_VOICE_IN_CHAT_ENABLED = false');
  });
});

describe('a tap applies that numbered clip on the existing path', () => {
  it('wires the chip to onPickPose(clipId), not a second playback path', () => {
    const src = read('components/ChatRailDenseColumns.tsx');
    expect(src).toContain('onClick={() => onPick(row.clipId)}');
    // J-135: the voice strip is retired, so this component no longer owns any
    // voice write. Picking a poke voice stays in `ChatIdlePokeRails` / the `声`
    // panel — reused, not re-implemented here.
    expect(src).not.toContain('savePokeVoiceCode');
    expect(src).not.toContain('playVoiceClipOverlay');
    expect(src).not.toContain('chat-dense-voice');
    // Reused, not re-implemented: the preview/voice application lives elsewhere.
    expect(src).toContain("from '../lib/rail-numbering'");
    expect(src).not.toMatch(/savePosePreview\(/);
    expect(src).not.toContain('AnimationMixer');
  });

  it('the page hands the strip the page’s own pickPose', () => {
    const page = read('app/chat/page.tsx');
    expect(page).toContain('onPickPose={pickPose}');
    expect(page).toContain('savePosePreview(character.id, clipId)');
    expect(page).toContain('setIdleClip(saved)');
  });

  it('the chip clip id is the real clip the picker would apply', () => {
    const html = markup();
    const row = visiblePoseLibraryNumbering()[11]!;
    expect(html).toContain(`data-testid="chat-dense-pose-${row.key}"`);
    expect(html).toContain(`data-pose-clip="${row.clipId}"`);
    expect(posePickerOptions().some((o) => o.clipId === row.clipId)).toBe(true);
  });
});

describe('density and scrolling reuse the shipped policy', () => {
  it('scrolls with the shared handleColumnWheel — no second implementation', () => {
    const src = read('components/ChatRailDenseColumns.tsx');
    expect(src).toContain("from '../lib/wheel-nav'");
    expect(src).toContain('handleColumnWheel');
    expect(src).toContain('{ passive: false }');
    expect(src).toContain("removeEventListener('wheel'");
    // Exactly one listener effect for both strips.
    expect((src.match(/addEventListener\('wheel'/g) ?? [])).toHaveLength(1);
    // Touch: the shipped class already declares pan-y.
    expect(read('app/globals.css')).toMatch(/\.chat-rail-scroll\s*{[\s\S]*touch-action:\s*pan-y;/);
    expect(src).toContain('chat-rail-scroll');
  });

  it('packs two chips per row and fits dozens on one screen at phone width', () => {
    const layout = chatDenseRailLayout({ width: 390, height: 844 });
    expect(layout.widthPx).toBe(DENSE_RAIL_MAX_PX);
    const chip = (layout.widthPx - 1) / 2; // 2 columns, 1 px gap
    const rows = Math.floor(layout.columnHeight / (chip + 1));
    expect(rows).toBeGreaterThanOrEqual(25);
    expect(rows * 2).toBeGreaterThanOrEqual(50);
  });

  it('declares the narrow-phone collapse honestly and keeps the trigger', () => {
    const css = read('app/globals.css');
    // Below ~0.44 width/height there is no room beside her body.
    expect(css).toMatch(/\.chat-dense-rail\s*{[\s\S]*display:\s*none/);
    expect(css).toMatch(/min-aspect-ratio:\s*11\/25[\s\S]*\.chat-dense-rail\s*{[\s\S]*display:\s*flex/);
    // And the strip is mounted behind the same `!faceOnly` gate as PosePicker,
    // so a 2D face card keeps only the trigger (one tap).
    const page = read('app/chat/page.tsx');
    expect(page).toMatch(/!faceOnly && \(\s*<ChatRailDenseColumns/);
  });
});

describe('the strips never cover her body or the composer', () => {
  for (const [width, height] of [
    [320, 568],
    [360, 800],
    [375, 667],
    [390, 844],
    [412, 915],
    [430, 932],
    [768, 1024],
    [1440, 900],
  ] as const) {
    it(`stays between the rail and her torso at ${width}×${height}`, () => {
      const layout = chatDenseRailLayout({ width, height });
      const rails = chatRailLayout({ width, height });

      // Outside the projected torso — the part of her a strip must never cross.
      expect(layout.widthPx).toBeGreaterThanOrEqual(DENSE_RAIL_MIN_PX);
      expect(rectsIntersect(layout.leftDense, layout.torsoColumn), 'left strip on her body')
        .toBe(false);
      expect(rectsIntersect(layout.rightDense, layout.torsoColumn), 'right strip on her body')
        .toBe(false);

      // Inboard of the rail, never wider than the cap.
      expect(layout.leftDense.left).toBeGreaterThanOrEqual(rails.leftHit.left + rails.hitPx);
      expect(layout.rightDense.left + layout.rightDense.width)
        .toBeLessThanOrEqual(rails.rightHit.left);
      expect(layout.widthPx).toBeLessThanOrEqual(DENSE_RAIL_MAX_PX);

      // Ends above the composer clear zone.
      const bottom = layout.columnTop + layout.columnHeight;
      expect(height - bottom).toBeGreaterThanOrEqual(72);
    });
  }
});

describe('a 2D face card keeps the trigger instead of a strip', () => {
  it('would sit on the face card, which is why the page never mounts it there', () => {
    // Honest note, not a silent assumption: at 390 px the face card starts 48 px
    // from the edge, exactly where the strip starts. The `!faceOnly` gate in the
    // page is therefore load-bearing, and `姿` / `声` keep every row one tap away.
    const layout = chatDenseRailLayout({ width: 390, height: 844 });
    expect(rectsIntersect(layout.leftDense, layout.faceColumn)).toBe(true);
    expect(read('app/chat/page.tsx')).toMatch(/!faceOnly && \(\s*<ChatRailDenseColumns/);
  });
});
