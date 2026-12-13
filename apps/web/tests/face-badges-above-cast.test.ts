/**
 * The two hand-maintained 2D faces must never collide with a generated badge.
 *
 * `castNo.ts` is generated from `want-roster.json`; Pixel (robot face) and Mira
 * (soft face) are NOT in that roster, so their badges are constants in
 * `lib/robot-character.ts` / `lib/soft-character.ts`. Twice now a roster batch
 * has grown past them — 47/48 collided with a158/a156, then 88/89 collided with
 * a439/a438, and on 2026-12-13 (J-108) the owner's batch reached 188 while the
 * faces still sat at 99/100. Each time the fix was to move the two constants,
 * and each time the collision was found by reading the numbers by hand.
 *
 * This file is the guard: it fails as soon as the generated cast reaches or
 * passes either face badge, so the next batch has to bump the faces instead of
 * shipping two cards with one number.
 */
import { describe, expect, it } from 'vitest';
import { ALL_CHARACTERS, CHARACTERS } from '../lib/prefs';
import { castNo } from '../lib/castNo';
import { selectionBadge } from '../lib/cast-adjust';
import { ROBOT_FACE_BADGE, ROBOT_FACE_ID } from '../lib/robot-character';
import { SOFT_FACE_BADGE, SOFT_FACE_ID } from '../lib/soft-character';

const castBadges = CHARACTERS.map((c) => castNo(c.id));
const maxCastBadge = Math.max(...castBadges);

describe('hand-maintained face badges stay above the generated cast', () => {
  it('every generated cast badge resolves to a real number', () => {
    // Guards the guard: a 0 here would make the comparison below meaningless.
    expect(castBadges.every((n) => n >= 1)).toBe(true);
    expect(maxCastBadge).toBeGreaterThan(0);
  });

  it('Pixel and Mira are strictly above the highest cast badge', () => {
    expect(ROBOT_FACE_BADGE, `max cast badge is ${maxCastBadge}`).toBeGreaterThan(maxCastBadge);
    expect(SOFT_FACE_BADGE, `max cast badge is ${maxCastBadge}`).toBeGreaterThan(maxCastBadge);
    // …and past each other, so the two faces never share a number either.
    expect(SOFT_FACE_BADGE).toBeGreaterThan(ROBOT_FACE_BADGE);
  });

  it('no badge is used twice across the playable roster', () => {
    const badges = ALL_CHARACTERS.map((c) => selectionBadge(c.id));
    expect(new Set(badges).size).toBe(badges.length);
    expect(badges).not.toContain(0);
  });

  it('selectionBadge reads the hand-maintained constants, not a copy', () => {
    // If a future edit hardcodes 190/191 somewhere else, this fails.
    expect(selectionBadge(ROBOT_FACE_ID)).toBe(ROBOT_FACE_BADGE);
    expect(selectionBadge(SOFT_FACE_ID)).toBe(SOFT_FACE_BADGE);
  });
});
