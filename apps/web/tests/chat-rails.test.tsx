/**
 * Owner 2026-11-30: "while I select the button, you have blocked the view of the
 * character … make the button one by one showing at the chat room, using very
 * small number buttons, at the chat room left side or right side empty space."
 *
 * The r282 idle picker was a `fixed inset-0 z-40` bottom sheet with a dark scrim,
 * which is exactly what covered her. These tests pin the replacement contract:
 *   1. two narrow numbered rails live in the side margin and never intersect the
 *      projected character column at 375×667 / 390×844 / 430×932 / desktop;
 *   2. the visible chip is tiny while the tap target stays ≥ 44×44;
 *   3. every chip has a real, localized accessible name; left group precedes
 *      right group in DOM order (keyboard order);
 *   4. nothing animates (so `prefers-reduced-motion` cannot be ignored).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ChatIdlePokeRails from '../components/ChatIdlePokeRails';
import {
  CHAT_RAIL_METRICS,
  characterColumnWidthPx,
  chatRailLayout,
  faceColumnRect,
  railChipPx,
  railHitPx,
  rectsIntersect,
} from '../lib/chat-rails-geometry';
import { listIdlePickerRows } from '../lib/idle-chat-picker';
import { chatPoseColumnRailNumbers, listChatPoseColumnRows } from '../lib/chat-pose-column';
import {
  deletedIdleRailClipIds,
  isIdleRailNumberVisible,
} from '../lib/idle-rail-prune';
import { visiblePoseLibraryNumbering } from '../lib/rail-numbering';
import {
  IDLE_RAIL_MAX,
  IDLE_RAIL_MIN,
  resolveIdleRail,
} from '../lib/idle-rail-poses';
import { POKE_REACTION_SFX } from '../lib/cma-reaction-gallery';
import {
  POKE_LINES,
  POKE_VOICE_CHIPS,
  POKE_VOICE_DEFAULT_FAMILY,
  POKE_VOICE_POOL,
  pokeVoiceChipsFor,
} from '../lib/poke-speech';
import { LANGS, t } from '../lib/prefs';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

const VIEWPORTS = [
  { name: '375×667', width: 375, height: 667 },
  { name: '390×844', width: 390, height: 844 },
  { name: '430×932', width: 430, height: 932 },
  { name: '1440×900 desktop', width: 1440, height: 900 },
];

const noop = () => undefined;

function markup(
  lang: 'en' | 'yue' | 'zh' | 'ja',
  pinnedClipId: string | null = null,
  gender: 'female' | 'male' = 'female',
) {
  return renderToStaticMarkup(
    <ChatIdlePokeRails
      lang={lang}
      gender={gender}
      pinnedClipId={pinnedClipId}
      onPick={noop}
      onAuto={noop}
      onPokeVoice={noop}
    />,
  );
}

describe('chat rails never cover the character', () => {
  for (const vp of VIEWPORTS) {
    it(`keeps both rails outside the projected character column at ${vp.name}`, () => {
      const l = chatRailLayout({ width: vp.width, height: vp.height });
      // Quote the actual rects in the failure message so a regression says which
      // edge moved, not just "true !== false".
      const detail = JSON.stringify({
        character: l.characterColumn,
        leftChip: l.leftChip,
        rightChip: l.rightChip,
        leftHit: l.leftHit,
        rightHit: l.rightHit,
      });
      expect(rectsIntersect(l.characterColumn, l.leftChip), detail).toBe(false);
      expect(rectsIntersect(l.characterColumn, l.rightChip), detail).toBe(false);
      expect(rectsIntersect(l.characterColumn, l.leftHit), detail).toBe(false);
      expect(rectsIntersect(l.characterColumn, l.rightHit), detail).toBe(false);
      // The projected column is the camera-derived one, not an arbitrary guess.
      expect(l.characterColumn.width).toBeCloseTo(characterColumnWidthPx(vp.height), 6);
    });

    it(`keeps both chips fully on screen at ${vp.name}`, () => {
      const l = chatRailLayout({ width: vp.width, height: vp.height });
      expect(l.leftChip.left).toBeGreaterThanOrEqual(0);
      expect(l.rightChip.left + l.rightChip.width).toBeLessThanOrEqual(vp.width);
      expect(l.columnHeight).toBeGreaterThan(0);
    });
  }

  it('has a genuine margin for the 44px tap column at phone width', () => {
    const l = chatRailLayout({ width: 375, height: 667 });
    expect(l.hitPx).toBe(44);
    // 44px tap column vs the character's left edge — this is the real clearance.
    expect(l.characterColumn.left).toBeGreaterThan(l.leftHit.left + l.leftHit.width);
    expect(l.rightHit.left).toBeGreaterThan(l.characterColumn.left + l.characterColumn.width);
  });

  it('shrinks the chip instead of the tap target on very narrow phones', () => {
    expect(railHitPx(375)).toBe(44);
    expect(railChipPx(375)).toBe(22);
    expect(railHitPx(390)).toBe(44);
    expect(railHitPx(1440)).toBe(44);
    // 320px: the visible chip shrinks first, the tap target stays ~40px.
    expect(railChipPx(320)).toBe(20);
    expect(railHitPx(320)).toBeGreaterThanOrEqual(40);
    const l = chatRailLayout({ width: 320, height: 568 });
    expect(rectsIntersect(l.characterColumn, l.leftHit), JSON.stringify(l)).toBe(false);
    expect(rectsIntersect(l.characterColumn, l.rightHit), JSON.stringify(l)).toBe(false);
  });

  it('respects safe-area insets: the rail band never leaves the viewport', () => {
    // iPhone 14 Pro portrait-ish insets.
    const l = chatRailLayout({ width: 390, height: 844, safeTop: 47, safeBottom: 34, safeLeft: 0, safeRight: 0 });
    expect(l.columnTop).toBe(47 + CHAT_RAIL_METRICS.topClearPx);
    expect(l.columnTop + l.columnHeight).toBeLessThanOrEqual(844 - 34);
  });
});

describe('2D faces (Pixel / Mira) get the rails without covering the face', () => {
  for (const vp of VIEWPORTS) {
    it(`keeps both rails off the face box at ${vp.name}`, () => {
      const l = chatRailLayout({ width: vp.width, height: vp.height });
      const face = faceColumnRect(vp.width, vp.height);
      const detail = JSON.stringify({ face, leftHit: l.leftHit, rightHit: l.rightHit });
      for (const rect of [l.leftHit, l.rightHit, l.leftChip, l.rightChip]) {
        expect(rectsIntersect(face, rect), detail).toBe(false);
      }
      // The face leaves a gutter at least as wide as the tap column.
      expect(face.left, detail).toBeGreaterThanOrEqual(l.hitPx);
      expect(vp.width - (face.left + face.width), detail).toBeGreaterThanOrEqual(l.hitPx);
    });
  }

  it('the face wrappers use the same 48 px gutter the geometry derives', () => {
    for (const file of ['components/FaceCompanion.tsx', 'components/SoftFaceCompanion.tsx']) {
      const src = read(file);
      // 100vw - 6rem = 48 px gutter on each side, wider than the 44 px hit.
      expect(src, file).toContain('w-[min(calc(100vw-6rem),26rem)]');
      expect(src, file).not.toContain('w-[min(86vw,26rem)]');
    }
  });

  it('the chat page no longer excludes face2d from the rails', () => {
    const chat = read('app/chat/page.tsx');
    // Quote the whole gate so a future edit cannot silently re-add faceOnly.
    // r2026-12-01.347: the mini-game-only `!gameChromeHidden` became the shared
    // `!chromeHidden` (mini-game chrome OR the star screen), so the rails ride
    // the same one switch and are still hidden for a whole game session.
    expect(chat).toContain('{bootReady && !chromeHidden && !inStory && !leaving && (');
    expect(chat).toContain('const chromeHidden = gameChromeHidden || starScene;');
    // Scope the no-faceOnly guard to the rails block: the pose preview (J-025)
    // is a separate control and is intentionally hidden on a 2D face, which has
    // no body to pose. The RAILS must still render for face2d.
    const railsStart = chat.indexOf('<ChatIdlePokeRails');
    const rails = chat.slice(railsStart, chat.indexOf('/>', railsStart));
    expect(rails).not.toContain('faceOnly');
    expect(rails.length).toBeGreaterThan(0);
    // A pinned pose still does something visible on a face-only companion.
    expect(chat).toContain('poseExpression');
  });
});

describe('numbered chips: idle left, poke voice right', () => {
  it('prints his five keeps as 1/2/7/10/19, then the full C/L library, nothing else', () => {
    // Owner, final spec (2026-12-13): "The five, plus the full C/L library in the
    // same scroll". The five keep the numbers he speaks; every other chip is gone.
    const html = markup('en');
    for (const n of [1, 2, 7, 10, 19]) {
      expect(html, `kept chip ${n}`).toContain(`data-testid="chat-rail-idle-${n}"`);
      expect(html, `chip face ${n}`).toContain(`>${n}</span>`);
    }
    // Every other old chip number is absent, including the dropped pins 8/9.
    for (const n of [3, 4, 5, 6, 8, 9, 11, 12, 17, 20, 24, 27]) {
      expect(html, `deleted chip ${n}`).not.toContain(`data-testid="chat-rail-idle-${n}"`);
    }
    expect(html).toContain('data-testid="chat-rail-idle-auto"');
    // The same column carries every remaining library row, prefixed P, never bare.
    // P1/P2 (`lib_C112`, `lib_C113`) are a deleted rail pose and a kept chip, so
    // the first surviving library row is P4 `lib_C118`.
    expect(html).toContain('data-testid="chat-rail-pose-P4"');
    expect(html).toContain('data-pose-lib="P4"');
  });

  it('paints the 2026-12-13 keep list, contiguous 1…11 (J-135)', () => {
    // Owner 2026-12-13 (verbatim): 「keep 2, delete 3, keep 4, keep 5, delete 6,
    // keep 7, delete 8, keep 9, delete 10, keep 11, keep 12」 + 「no need gap.
    // add new ones follow the biggest number」. The survivors are identified by
    // take (not by index), so the numbers below follow the seed list.
    expect(POKE_VOICE_CHIPS.map((c) => c.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(POKE_VOICE_CHIPS.map((c) => c.variant)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(POKE_VOICE_CHIPS.map((c) => c.family)).toEqual([
      'oh', 'gasp', 'ah', 'ow', 'giggle', 'um', 'wow', 'gasp', 'giggle', 'what', 'hey',
    ]);
    // Deleted in earlier rounds AND on 2026-12-13: `huh` (#3), `argh` (#6),
    // `ouch` (#8), `ha` (#10), plus `grunt` / `smile` / `arrr` / `yelp`.
    for (const gone of ['huh', 'argh', 'ouch', 'ha', 'yelp', 'arrr', 'grunt', 'smile']) {
      expect(POKE_VOICE_CHIPS.map((c) => c.family), gone).not.toContain(gone);
    }
    // A repeated family must be a DIFFERENT recording with a take label.
    const secondGasp = POKE_VOICE_CHIPS.find((c) => c.family === 'gasp' && c.take);
    expect(secondGasp?.takes.female?.code).toBe('CMA00360');
    expect(secondGasp?.take).toBe('Woven');
    // The default "poke voice" is still `oh`, same clip as before; only its
    // number moved (2 → 1) because the column compressed.
    expect(POKE_VOICE_DEFAULT_FAMILY).toBe('oh');
    // Owner 2026-12-01: the same sounds answer a poke anywhere, so a chip must
    // not carry a body zone at all.
    expect(POKE_VOICE_CHIPS.some((c) => 'zone' in c)).toBe(false);
    expect(POKE_VOICE_CHIPS.find((c) => c.family === POKE_VOICE_DEFAULT_FAMILY)?.n).toBe(1);
    expect(POKE_VOICE_CHIPS.find((c) => c.family === POKE_VOICE_DEFAULT_FAMILY)?.takes.female?.code).toBe(
      'CMA00480',
    );

    // The owner tests on a female character: all ten female chips must render,
    // each with its number on the chip face and in the accessible name.
    const female = markup('en', null, 'female');
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      expect(female, `female poke chip ${n}`).toContain(`data-testid="chat-rail-poke-${n}"`);
      expect(female, `female chip ${n} number badge`).toContain(`data-poke-number-badge="${n}"`);
      expect(female, `female chip ${n} aria`).toContain(`>${n}</span>`);
    }
    for (const n of [11, 12, 13]) {
      expect(female, `poke chip ${n} must not paint`).not.toContain(
        `data-testid="chat-rail-poke-${n}"`,
      );
    }

    // A male character renders only chips with a male take — never a silent
    // chip, and never another gender's recording. `hey` is male-only.
    const male = markup('en', null, 'male');
    for (const n of [1, 4, 10, 11]) {
      expect(male, `male poke chip ${n}`).toContain(`data-testid="chat-rail-poke-${n}"`);
    }
    for (const n of [2, 3, 5, 6, 7, 8, 9]) {
      expect(male, `male must not render silent chip ${n}`).not.toContain(
        `data-testid="chat-rail-poke-${n}"`,
      );
    }
    expect(male).toContain('data-poke-rail-gender="male"');
  });

  it('one chip = one distinct recorded performance, never one sound twice', () => {
    // Bible rule 3: no enabled button may share a RECORDING with another one.
    // A family may repeat since J-135 (Gasp / Gasp · Woven), but only with a
    // different take and a take label.
    const takes = POKE_VOICE_CHIPS.flatMap((c) =>
      [c.takes.female, c.takes.male].filter((x): x is NonNullable<typeof x> => Boolean(x)),
    );
    expect(new Set(takes.map((x) => x.code)).size).toBe(takes.length);
    expect(new Set(takes.map((x) => x.file)).size).toBe(takes.length);
    const byFamily = new Map<string, string[]>();
    for (const chip of POKE_VOICE_CHIPS) {
      const list = byFamily.get(chip.family) ?? [];
      list.push(chip.take ?? '');
      byFamily.set(chip.family, list);
    }
    for (const [family, labels] of byFamily) {
      if (labels.length === 1) continue;
      expect(new Set(labels).size, `${family} repeats without a take label`).toBe(labels.length);
      expect(labels.filter(Boolean)).toHaveLength(labels.length - 1);
    }
  });

  it('scrolls the female poke chips without dropping or shrinking a target', () => {
    // The right rail was a non-scrolling 7-chip grid. The owner's keep list plus
    // the appended library voices make it ten for a female character, which
    // cannot fit the 360 px band on a 320×568 phone (10 × 40 px = 400 px), so
    // it scrolls with the same 44 px targets and the same bottom fade as the
    // 27-chip left rail.
    const src = read('components/ChatIdlePokeRails.tsx');
    const pokeGroup = src.slice(src.indexOf('data-testid="chat-rails-poke"'));
    expect(pokeGroup.length).toBeGreaterThan(0);
    expect(pokeGroup).toContain('overflow-y-auto');
    expect(pokeGroup).toContain('chat-rail-scroll');
    // The rendered list is the gender-filtered one, so a chip with no take for
    // the character on stage is never in the DOM.
    expect(src).toContain('const pokeChips = pokeVoiceChipsFor(gender);');
    expect(pokeGroup).toContain('pokeChips.map');
    // Ten female chips, eleven chips in the catalogue (J-135).
    expect(pokeVoiceChipsFor('female')).toHaveLength(10);
    expect(POKE_VOICE_CHIPS).toHaveLength(11);
    for (const [width, height] of [
      [320, 568],
      [375, 667],
      [390, 844],
      [430, 932],
    ] as const) {
      const layout = chatRailLayout({ width, height });
      // A single tap target always fits and is never shrunk below the 40 px
      // floor. On a 320×568 phone the ten-chip stack (10 × 40 px = 400 px)
      // overflows the 360 px band, which is exactly why the rail scrolls.
      expect(layout.columnHeight, `${width}×${height}: one chip fits`).toBeGreaterThanOrEqual(
        layout.hitPx,
      );
      expect(layout.hitPx).toBeGreaterThanOrEqual(40);
      if (width === 320) {
        expect(
          layout.columnHeight,
          `${height}: the 400px stack must overflow the ${layout.columnHeight}px band`,
        ).toBeLessThan(10 * layout.hitPx);
      }
    }
  });

  it('deletes 8 and 9 entirely, and keeps 10 as one of the five chips', () => {
    // The ship set is untouched, so the old numbers still resolve as data — but
    // 8/9 are absent from every pose surface (the owner dropped the J-031 pin).
    const rows = listIdlePickerRows();
    expect(rows[7]!.railNum).toBe(8);
    expect(rows[7]!.clipId).toBe('lib_C158');
    expect(rows[8]!.railNum).toBe(9);
    expect(rows[8]!.clipId).toBe('lib_C159');
    expect(rows[9]!.railNum).toBe(10);
    expect(rows[9]!.clipId).toBe('IdleRpmFStanding001');

    const html = markup('en');
    for (const n of [8, 9, 11]) {
      expect(html, `old chip ${n} must not render`).not.toContain(
        `data-testid="chat-rail-idle-${n}"`,
      );
    }
    // Deleted, not hidden: 8/9 have no library row either.
    for (const clipId of ['lib_C158', 'lib_C159']) {
      expect(html, `${clipId} is absent`).not.toContain(`data-c-id="${clipId}"`);
      expect(listChatPoseColumnRows().some((row) => row.clipId === clipId)).toBe(false);
    }
    // Old 10 is still a chip, printed on the number he speaks, and names the pose.
    const label10 = t('en', 'chatRailsIdleAria', {
      n: '10',
      name: t('en', 'idlePoseRelaxed'),
      purpose: t('en', 'idlePurposeRelaxed'),
    });
    expect(html).toContain(label10);
    // The chip names the pose, not the raw clip id.
    expect(html).not.toContain('IdleRpmFStanding001</span>');
    expect(html).not.toContain('IdleInnersceneSam</span>');
  });

  it('scrolls the whole pose list at 44px instead of shrinking or clipping it', () => {
    const src = read('components/ChatIdlePokeRails.tsx');
    const idleGroup = src.slice(
      src.indexOf('data-testid="chat-rails-idle"'),
      src.indexOf('data-testid="chat-rails-poke"'),
    );
    // Vertical touch scroll inside the column, hidden scrollbar, safe-area set
    // by the inline style — never a shrunken hit target.
    expect(idleGroup).toContain('overflow-y-auto');
    expect(idleGroup).toContain('chat-rail-scroll');
    expect(idleGroup).toContain('overscroll-contain');
    // The rail resolution is still the full 27 rows (nothing was deleted from
    // the rail contract), but the column draws the survivors + the library.
    expect(listIdlePickerRows()).toHaveLength(27);
    const columnRows = listChatPoseColumnRows();
    // 5 kept chips + the 119 C/L rows he did not delete.
    expect(columnRows.length).toBeGreaterThan(100);

    for (const [width, height] of [
      [375, 667],
      [390, 844],
      [430, 932],
      [1440, 900],
    ] as const) {
      const layout = chatRailLayout({ width, height });
      // The pose column stops one tap target + 8 px short of the poke band for
      // the pose-picker trigger. The list is far taller than that band, which is
      // exactly why the column scrolls instead of shrinking each chip.
      const idleBand = layout.columnHeight - layout.hitPx - 8;
      expect(idleBand, `${width}×${height}`).toBeLessThan(columnRows.length * layout.hitPx);
      expect(layout.columnHeight, `${width}×${height}`).toBeLessThan(columnRows.length * layout.hitPx);
      expect(layout.hitPx, `${width}×${height}`).toBeGreaterThanOrEqual(44);
      // The two columns are on opposite edges; the left never reaches the right.
      expect(layout.leftHit.left + layout.leftHit.width, `${width}×${height}`)
        .toBeLessThan(layout.rightHit.left);
    }
  });

  it('every rail clip is a real file on disk', () => {
    for (const sfx of POKE_REACTION_SFX) {
      for (const gender of ['female', 'male'] as const) {
        const take = sfx.takes[gender];
        if (!take) continue;
        const file = join(web, 'public', 'voice-clips', 'cma-reaction', take.file);
        expect(existsSync(file), `${sfx.family}/${gender} → ${take.file}`).toBe(true);
      }
    }
  });

  it('plays nothing for a gender with no recorded take (never the other gender)', () => {
    const player = read('lib/poke-rail-sfx.ts');
    // J-135: the chip OWNS its takes (`chip.takes[gender]`), so two chips of one
    // family can never both resolve to the first recording, and a missing
    // gender resolves to null rather than borrowing the other take.
    expect(player).toContain('chip.takes[gender]');
    expect(player).not.toContain('pokeReactionTake(');
    expect(player).toContain('if (path) playPokeSfxPriority(path)');
  });

  it('keeps the spoken body-poke bank (POKE_LINES) separate from the rail', () => {
    for (const lang of LANGS.map((l) => l.id)) {
      expect(POKE_LINES[lang].length, lang).toBe(7);
      for (const line of POKE_LINES[lang]) expect(line.trim().length).toBeGreaterThan(0);
    }
    // The rail reads recorded SFX files, never POKE_LINES.
    const src = read('components/ChatIdlePokeRails.tsx');
    expect(src).not.toContain('POKE_LINES');
    const player = read('lib/poke-rail-sfx.ts');
    expect(player).toContain('playPokeSfxPriority');
    // Strip comments first: the header explains *why* the rail never calls
    // speak(), and that prose must not be read as a call.
    const playerCode = player
      .split(/\r?\n/)
      .filter((line) => !line.trim().startsWith('//'))
      .join('\n');
    expect(playerCode).not.toMatch(/\bspeak\s*\(/);
    expect(playerCode).not.toContain('lineQueue');
    expect(playerCode).not.toContain('POKE_LINES');
  });

  it('tapping a poke chip plays one-shot and replaces instead of stacking', () => {
    const player = read('lib/poke-rail-sfx.ts');
    // The priority helper cuts the line, starts the single-slot overlay clip
    // (a second tap replaces the first), and resumes once when it ends.
    expect(player).toContain('playPokeSfxPriority(path)');
    const clips = read('lib/play-voice-clip.ts');
    const overlay = clips.slice(clips.indexOf('export function playVoiceClipOverlay'));
    const stopAt = overlay.indexOf('stopVoiceClipOverlay()');
    const newAudioAt = overlay.indexOf('new Audio');
    expect(stopAt).toBeGreaterThan(-1);
    expect(newAudioAt).toBeGreaterThan(stopAt);
  });

  it('resolves 27 rows from the owner pick but draws only the survivors', () => {
    // J-131: the RESOLUTION is still the committed 27 (that is what keeps every
    // number stable and every clip in the library), while the column draws the
    // five keeps + the pinned 8/9 and lists the rest as library rows.
    const rows = listIdlePickerRows();
    const resolution = resolveIdleRail();
    expect(rows.length).toBeGreaterThanOrEqual(IDLE_RAIL_MIN);
    expect(rows.length).toBeLessThanOrEqual(IDLE_RAIL_MAX);
    expect(rows.length).toBe(resolution.poses.length);

    // Every rendered chip is either an owner pick or a declared top-up; nothing
    // appears from an undocumented static list.
    const toppedUp = new Set(resolution.toppedUp);
    for (const entry of resolution.entries) {
      expect(
        entry.source === 'owner' || entry.source === 'substitute' || toppedUp.has(entry.pose.clipId),
        `${entry.pose.clipId} has no owner/top-up provenance`,
      ).toBe(true);
    }

    // The synthesized situations are unchanged, one per resolved row.
    const purposes = rows.map((r) => r.purposeKey);
    expect(new Set(purposes).size).toBe(purposes.length);

    const html = markup('en');
    const visible = chatPoseColumnRailNumbers();
    expect(visible).toEqual([1, 2, 7, 10, 19]);
    for (const n of visible) {
      expect(html, `kept chip ${n}`).toContain(`data-testid="chat-rail-idle-${n}"`);
    }
    // The rebuilt five-chip rail: every other number must not exist.
    for (const n of [3, 4, 5, 6, 8, 9, 28]) {
      expect(html, `deleted chip ${n}`).not.toContain(`data-testid="chat-rail-idle-${n}"`);
    }
    // The column reports the rail numbers it drew.
    expect(html).toContain('data-pose-rail-numbers="1,2,7,10,19"');
    // The column's library section is the full remaining pose library minus the
    // five clips already drawn as chips. The 22 deleted clips are absent.
    expect(listChatPoseColumnRows().filter((row) => row.kind === 'library')).toHaveLength(
      visiblePoseLibraryNumbering().length - 5,
    );
    expect(deletedIdleRailClipIds().length).toBe(22);
  });

  it('the resolver actually reads its owner input (not a fixed array)', () => {
    // C160 is in the situation catalog but NOT in the committed owner pick, so
    // the default rail excludes it. Feeding it as an owner pick must put it on
    // the rail — that is the regression guard for PR #648.
    expect(resolveIdleRail().poses.some((p) => p.clipId === 'lib_C160')).toBe(false);

    const injected = resolveIdleRail({ ownerClipIds: ['lib_C160'], ownerRailNums: [] });
    const c160 = injected.entries.find((e) => e.pose.clipId === 'lib_C160');
    expect(c160?.source).toBe('owner');
    expect(injected.poses.length).toBeGreaterThanOrEqual(IDLE_RAIL_MIN);
    expect(injected.poses.length).toBeLessThanOrEqual(IDLE_RAIL_MAX);
  });

  it('keeps the extra poke candidates in an unwired pool (not selectable yet)', () => {
    for (const lang of LANGS.map((l) => l.id)) {
      expect(POKE_VOICE_POOL[lang].length, lang).toBeGreaterThan(0);
    }
    const src = read('components/ChatIdlePokeRails.tsx');
    expect(src).not.toContain('POKE_VOICE_POOL');
    const html = markup('en');
    for (const line of POKE_VOICE_POOL.en) expect(html).not.toContain(line);
  });
});

describe('rail accessibility and localisation', () => {
  it('labels both groups and every chip, in the active language', () => {
    const en = markup('en');
    for (const label of [t('en', 'chatRailsGroupIdle'), t('en', 'chatRailsGroupPoke')]) {
      expect(en).toContain(`aria-label="${label}"`);
    }
    const labels = [...en.matchAll(/aria-label="([^"]*)"/g)].map((m) => m[1]);
    // 2 group labels + auto + every row in the pose column + every poke chip.
    // All non-empty, so no chip is a mystery to a screen reader.
    expect(labels.length).toBeGreaterThanOrEqual(
      2 + 1 + listChatPoseColumnRows().length + pokeVoiceChipsFor('female').length,
    );
    for (const label of labels) expect(label?.trim().length).toBeGreaterThan(0);
    // Each kept chip names its rail number, its pose and its situation; each
    // library row names its C/L code, its P number and the clip.
    for (const row of listIdlePickerRows()) {
      if (!isIdleRailNumberVisible(row.railNum)) continue;
      expect(en).toContain(t('en', 'chatRailsIdleAria', {
        n: String(row.railNum),
        name: t('en', row.nameKey),
        purpose: t('en', row.purposeKey),
      }));
    }
    for (const row of listChatPoseColumnRows()) {
      if (row.kind !== 'library') continue;
      expect(en, row.clipId).toContain(t('en', 'chatRailsPoseLibAria', {
        n: row.libKey,
        code: row.code,
        name: row.name,
      }));
    }
  });

  it('is genuinely translated for yue / zh / ja (no English aria labels)', () => {
    for (const lang of ['yue', 'zh', 'ja'] as const) {
      const html = markup(lang);
      expect(html, lang).toContain(t(lang, 'chatRailsGroupIdle'));
      expect(html, lang).toContain(t(lang, 'chatRailsGroupPoke'));
      expect(html, lang).not.toContain('Idle pose 1:');
      expect(html, lang).not.toContain('Poke voice 1:');
    }
    expect(markup('yue')).toContain('閒置姿勢 1：');
  });

  it('marks the pinned chip and the auto state for assistive tech', () => {
    // J-131: rail 1 (`lib_C113`) is one of his five keeps and is drawn, so it can
    // carry the pressed state. Chip 3 is hidden, so it can no longer be pinned.
    const pinned = markup('en', 'lib_C113');
    const chip1 = pinned.slice(pinned.indexOf('data-testid="chat-rail-idle-1"'));
    expect(chip1.slice(0, 400)).toContain('aria-pressed="true"');
    const auto = pinned.slice(pinned.indexOf('data-testid="chat-rail-idle-auto"'));
    expect(auto.slice(0, 400)).toContain('aria-pressed="false"');
    expect(markup('en', null)).toMatch(/data-testid="chat-rail-idle-auto"[\s\S]{0,200}aria-pressed="true"/);
    // A library row is pressable too, so a pinned library pose shows selected.
    const libPinned = markup('en', 'lib_C118');
    const lib = libPinned.slice(libPinned.indexOf('data-testid="chat-rail-pose-P4"'));
    expect(lib.slice(0, 400)).toContain('aria-pressed="true"');
  });

  it('keeps a visible focus ring inside the button (never clipped)', () => {
    const src = read('components/ChatIdlePokeRails.tsx');
    // Negative outline offset draws the ring inside the 44px box, so an
    // `overflow` container cannot clip it.
    expect(src).toContain('focus-visible:outline-offset-[-4px]');
    expect(src).toContain('focus-visible:outline-2');
    expect(src).toContain('focus-visible:outline-white');
  });

  it('orders the DOM left group before the right group (keyboard order)', () => {
    const html = markup('en');
    expect(html.indexOf('data-testid="chat-rails-idle"')).toBeLessThan(
      html.indexOf('data-testid="chat-rails-poke"'),
    );
  });
});

describe('rails are passive overlay-free chips', () => {
  const src = read('components/ChatIdlePokeRails.tsx');

  it('does not mount an overlay, sheet, scrim or full-screen dialog', () => {
    expect(src).not.toContain('fixed inset-0');
    expect(src).not.toContain('backdrop-blur');
    expect(src).not.toContain('role="dialog"');
    expect(src).not.toContain('bg-black/45');
  });

  it('passes empty rail space through to the stage (pointer-events)', () => {
    expect(src).toContain('pointer-events-none absolute inset-0');
    expect(src).toContain('pointer-events-auto');
  });

  it('has no entrance animation, so prefers-reduced-motion has nothing to disable', () => {
    expect(src).not.toMatch(/\banimate-/);
    expect(src).not.toMatch(/\btransition-/);
    expect(src).not.toContain('fx-fade-in');
    expect(src).not.toContain('fx-sheet-in');
  });

  it('positions itself from the shared geometry module', () => {
    expect(src).toContain('CHAT_RAIL_METRICS');
    expect(src).toContain('hitMax');
    expect(src).toContain('chipMax');
    expect(src).toContain('env(safe-area-inset-top');
    expect(src).toContain('env(safe-area-inset-left');
    expect(src).toContain('env(safe-area-inset-right');
    // J-082: the bottom edge is no longer a bare inset — it is the shared
    // `max(fixed clearance + safe-area, measured dock)` constant.
    expect(src).toContain('CHAT_RAIL_BAND_BOTTOM_CSS');
    expect(read('lib/chat-rails-geometry.ts')).toContain('env(safe-area-inset-bottom');
  });

  it('the chat room mounts the rails and plays the right-rail SFX', () => {
    const chat = read('app/chat/page.tsx');
    expect(chat).toContain('<ChatIdlePokeRails');
    expect(chat).not.toContain('idlePickerOpen');
    expect(chat).not.toContain('<IdlePickerSheet');
    // The right rail is the one-shot SFX player, not the spoken poke path.
    // The character's gender selects the take (rosterGender), so a family with
    // no take for that gender is silent rather than borrowing the other one.
    expect(chat).toContain('playPokeRailSfx(variant, rosterGender(character.id))');
    expect(chat).not.toContain("playPokeBurst(character.id, prefs.lang, 'torso', variant)");
    // Body-hit pokes still use playPokeBurst inside the chat panel.
    expect(read('components/ChatPanel.tsx')).toContain('playPokeBurst');
  });
});
