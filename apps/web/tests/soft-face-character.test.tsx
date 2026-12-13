// Two 2D faces, one dispatcher, zero regressions.
//
// These are behavioural assertions on the real components and the real cast
// registry, not source greps: the existing robot face must still select its
// original renderer, the new face must select the soft renderer, and the LED
// frame bytes produced by @amoji/robot-face must be identical to before this
// work (the package itself was not touched).
import { renderToStaticMarkup } from 'react-dom/server';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import FaceCompanion from '../components/FaceCompanion';
import { ALL_CHARACTERS, CHARACTERS, characterById } from '../lib/prefs';
import {
  ROBOT_FACE_CHARACTER,
  ROBOT_FACE_ID,
  characterRender,
  faceStyleOf,
  vrmCandidatesForCharacter,
} from '../lib/robot-character';
import { SOFT_FACE_CHARACTER, SOFT_FACE_BADGE, SOFT_FACE_ID } from '../lib/soft-character';
import { displayNameFor } from '../lib/cast-japanese-names';
import { selectionBadge } from '../lib/cast-adjust';
import { ledFrame, paramsForEmotion } from '../lib/robot-face';

const renderFace = (seedKey: string) =>
  renderToStaticMarkup(<FaceCompanion seedKey={seedKey} status="idle" />);

describe('face renderer selection', () => {
  it('the original robot face keeps its original renderer', () => {
    expect(characterRender(ROBOT_FACE_CHARACTER)).toBe('face2d');
    expect(faceStyleOf(ROBOT_FACE_CHARACTER)).toBe('led');
    expect(faceStyleOf(undefined)).toBe('led');
    expect(faceStyleOf({ render: 'face2d' })).toBe('led');
    // No `faceStyle` on the robot character, so a future field rename cannot
    // silently restyle it.
    expect(ROBOT_FACE_CHARACTER.faceStyle).toBeUndefined();

    const html = renderFace(ROBOT_FACE_ID);
    expect(html).toContain('data-render="face2d"');
    expect(html).toContain('role="img"');
    // J-110: the accessible name is the display accessor (a Japanese name now),
    // never the archived app nickname.
    expect(html).toContain(`aria-label="${displayNameFor(ROBOT_FACE_CHARACTER)}"`);
    expect(html).not.toContain('aria-label="Pixel"');
    expect(html).not.toContain('data-render="soft-face"');
  });

  it('the new face selects the soft renderer and a real accessible name', () => {
    expect(characterRender(SOFT_FACE_CHARACTER)).toBe('face2d');
    expect(faceStyleOf(SOFT_FACE_CHARACTER)).toBe('soft');
    const html = renderFace(SOFT_FACE_ID);
    expect(html).toContain('data-render="soft-face"');
    expect(html).toContain('role="img"');
    expect(html).toContain(`aria-label="${displayNameFor(SOFT_FACE_CHARACTER)}"`);
    expect(html).not.toContain('aria-label="Mira"');
    expect(html).not.toContain('data-render="face2d"');
  });

  it('every VRM cast member still resolves to the VRM renderer', () => {
    for (const c of CHARACTERS) {
      expect(characterRender(c), c.id).toBe('vrm');
      expect(faceStyleOf(c), c.id).toBe('led');
    }
  });

  it('both faces are pickable, numbered and never enter the VRM fallback', () => {
    expect(ALL_CHARACTERS.length).toBe(CHARACTERS.length + 2);
    expect(ALL_CHARACTERS.slice(0, CHARACTERS.length)).toEqual(CHARACTERS);
    expect(ALL_CHARACTERS[ALL_CHARACTERS.length - 2]!.id).toBe(ROBOT_FACE_ID);
    expect(ALL_CHARACTERS[ALL_CHARACTERS.length - 1]!.id).toBe(SOFT_FACE_ID);
    expect(characterById(SOFT_FACE_ID).id).toBe(SOFT_FACE_ID);
    expect(characterById(SOFT_FACE_ID).render).toBe('face2d');
    expect(selectionBadge(SOFT_FACE_ID)).toBe(SOFT_FACE_BADGE);
    expect(SOFT_FACE_BADGE).toBe(191);
    const numbers = ALL_CHARACTERS.map((c) => selectionBadge(c.id));
    expect(new Set(numbers).size).toBe(ALL_CHARACTERS.length);
    expect(vrmCandidatesForCharacter(SOFT_FACE_CHARACTER)).toEqual([]);
    expect(vrmCandidatesForCharacter(ROBOT_FACE_CHARACTER)).toEqual([]);
  });

  it('the new face does not become the default', () => {
    const p = characterById('nobody-at-all');
    expect(p.id).toBe(CHARACTERS[0]!.id);
    expect(p.id).not.toBe(SOFT_FACE_ID);
    expect(p.id).not.toBe(ROBOT_FACE_ID);
  });

  it('the new character has no hotlinked art and keeps its identity fields', () => {
    expect(SOFT_FACE_CHARACTER.image).toBeUndefined();
    expect(SOFT_FACE_CHARACTER.accent).toMatch(/^#[0-9a-f]{6}$/i);
    expect(SOFT_FACE_CHARACTER.model).toBeUndefined();
    for (const l of ['en', 'yue', 'zh', 'ja'] as const) {
      expect(SOFT_FACE_CHARACTER.tagline[l].length).toBeGreaterThan(0);
    }
  });
});

describe('@amoji/robot-face output is byte-identical', () => {
  // If this hash changes, the existing robot face rendering changed. That is
  // not allowed on this branch; a deliberate future change must update it.
  const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

  it('keeps the LED frame for joy unchanged', () => {
    expect(hash(ledFrame(paramsForEmotion('joy'), 1.25))).toBe(
      '4ea23c1efb25c72379a3a7e446e8d577b0c0bb1ebcd6f9c534de2655a993a925',
    );
  });
});
