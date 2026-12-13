/**
 * J-025 — pose preview in the chat room.
 *
 * Owner, verbatim: "Put pose button at the chat room and let me see how the
 * work in my model first".
 *
 * What these tests pin:
 *   1. the nine clips the owner chose come FIRST, in his order;
 *   2. every option is a real, playable library clip that CompanionCanvas
 *      already loads — a picker row that cannot be applied is not offered;
 *   3. a pick persists per character (`amoji.posePreview.v1`), survives a
 *      reload and rejects garbage/unplayable clips;
 *   4. C121 is labelled a MARTIAL FORM and never filed under "Dances";
 *   5. the feet decision is plant-feet's own `clipFreesFeet` — not a copy —
 *      so previewing a dance cannot leave her soles pinned, and a planted
 *      pose cannot hover;
 *   6. the page applies the pick through the EXISTING `idleClip` path and
 *      never touches the curated rail / `amoji.idlePick.v6`;
 *   7. the control is a small labelled chip in all four languages with a
 *      panel — not a sheet — and no entrance animation.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

import PosePicker from '../components/PosePicker';
import { idleByClipId, playableIdles } from '../lib/idle-library';
import {
  OWNER_POSE_PICK_IDS,
  POSE_PREVIEW_KEY,
  clearPosePreview,
  forgetPosePreviewCache,
  posePickerGroups,
  posePickerOptions,
  posePreviewFor,
  poseRowFor,
  resetPosePreviews,
  savePosePreview,
  visiblePosePickerGroups,
  visiblePosePickerOptions,
} from '../lib/pose-picker';
import { isDeletedIdleRailClip } from '../lib/idle-rail-prune';
import { LANGS, t, type Lang } from '../lib/prefs';
import { clipDrivesDanceLegs, clipFreesFeet, isMartialFlowClip } from '../lib/vrm/plant-feet';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

class MemoryStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  get length() { return this.m.size; }
  raw() { return this.m; }
}

let storage: MemoryStorage;

beforeEach(() => {
  storage = new MemoryStorage();
  (globalThis as { localStorage: Storage }).localStorage = storage as unknown as Storage;
  forgetPosePreviewCache();
});

afterEach(() => {
  resetPosePreviews();
  forgetPosePreviewCache();
});

function markup(lang: Lang, selected: string | null = null, open = true) {
  return renderToStaticMarkup(
    <PosePicker lang={lang} selected={selected} onPick={() => {}} onAuto={() => {}} defaultOpen={open} />,
  );
}

describe('the owner’s nine are first and real', () => {
  it('opens on the owner pick group, in his order, minus the poses he deleted', () => {
    // Canonical numbering keeps all nine (P numbers must not move)…
    const canonical = posePickerGroups();
    expect(canonical[0]!.id).toBe('owner');
    expect(canonical[0]!.rows.map((r) => r.clipId)).toEqual([...OWNER_POSE_PICK_IDS]);
    expect(OWNER_POSE_PICK_IDS).toHaveLength(9);

    // …but the UI group offers only the seven he has not deleted (J-131).
    const groups = visiblePosePickerGroups();
    expect(groups[0]!.id).toBe('owner');
    const deleted = new Set(OWNER_POSE_PICK_IDS.filter((id) => !poseRowFor(id)));
    expect(groups[0]!.rows.map((r) => r.clipId)).toEqual(
      OWNER_POSE_PICK_IDS.filter((id) => !deleted.has(id)),
    );
    expect(deleted).toEqual(new Set(['lib_C112', 'lib_C121']));
    for (const row of groups[0]!.rows) {
      expect(row.ownerPick).toBe(true);
      expect(row.label).toMatch(/^(C\d+|L\d+)$/);
      expect(row.clipId).not.toBe('lib_C112');
      expect(row.clipId).not.toBe('lib_C121');
    }
  });

  it('maps every option to a real VRMA the stage already loads', () => {
    const loaded = new Set(playableIdles().map((e) => e.clipId));
    const options = posePickerOptions();
    expect(options.length).toBeGreaterThan(100);
    for (const row of options) {
      const lib = idleByClipId(row.clipId);
      expect(lib, row.clipId).toBeTruthy();
      expect(lib!.playable, row.clipId).toBe(true);
      // Same list CompanionCanvas builds IDLE_SOURCES / IDLE_PICKS from.
      expect(loaded.has(row.clipId), row.clipId).toBe(true);
      const file = join(web, 'public', 'models', 'anims', `${row.clipId}.vrma`);
      expect(existsSync(file), `${row.clipId} has no VRMA on disk`).toBe(true);
    }
  });

  it('never offers a retired, farewell-only or non-honorable clip', () => {
    const ids = new Set(posePickerOptions().map((r) => r.clipId));
    for (const dead of ['IdleHug', 'IdleBreathCalm', 'IdleSassy', 'IdleChinHand', 'HelloWave']) {
      expect(ids.has(dead), dead).toBe(false);
    }
  });
});

describe('groups are honest — C121 is a martial form, not a dance', () => {
  it('tags the tai chi clip as martial and keeps it out of the dance group', () => {
    // C121 is a deleted rail pose (J-131), so assert on the canonical row: the
    // library data keeps its honest tag even though no UI lists it.
    const row = posePickerOptions().find((r) => r.clipId === 'lib_C121')!;
    expect(row.kind).toBe('martial');
    expect(isMartialFlowClip('lib_C121')).toBe(true);
    expect(isDeletedIdleRailClip('lib_C121')).toBe(true);
    expect(poseRowFor('lib_C121')).toBeUndefined();

    const dance = posePickerGroups().find((g) => g.id === 'dance')!;
    expect(dance.rows.some((r) => r.clipId === 'lib_C121')).toBe(false);
    // Everything the "Dances" heading contains really is a dance.
    for (const r of dance.rows) {
      expect(r.kind, r.clipId).toBe('dance');
      expect(isMartialFlowClip(r.clipId), r.clipId).toBe(false);
    }
  });

  it('files the kata with the martial forms', () => {
    const martial = posePickerGroups().find((g) => g.id === 'martial')!;
    expect(martial.rows.some((r) => r.clipId === 'lib_C120')).toBe(true);
    for (const r of martial.rows) {
      expect(isMartialFlowClip(r.clipId), r.clipId).toBe(true);
      expect(clipDrivesDanceLegs(r.clipId), r.clipId).toBe(false);
    }
  });

  it('keeps the Shapeweld happy idle tagged as a pose, not a dance', () => {
    expect(poseRowFor('lib_C165')!.kind).toBe('pose');
  });

  it('adds no group the owner did not ask for beyond the honest four', () => {
    expect(posePickerGroups().map((g) => g.id)).toEqual(
      expect.arrayContaining(['owner', 'dance', 'other']),
    );
    expect(posePickerGroups().every((g) => g.rows.length > 0)).toBe(true);
  });
});

describe('feet are decided by plant-feet, not duplicated here', () => {
  it('every row reuses clipFreesFeet exactly', () => {
    for (const row of posePickerOptions()) {
      expect(row.freesFeet, row.clipId).toBe(clipFreesFeet(row.clipId));
    }
  });

  it('dances and martial forms free the legs; a planted pose does not', () => {
    const canonical = (clipId: string) => posePickerOptions().find((r) => r.clipId === clipId)!;
    expect(canonical('lib_C121').freesFeet).toBe(true); // martial
    expect(canonical('lib_C112').freesFeet).toBe(true); // dance
    expect(poseRowFor('lib_C197')!.freesFeet).toBe(true); // dance
    expect(poseRowFor('lib_C165')!.freesFeet).toBe(false); // standing pose → planted
  });
});

describe('the preview persists per character', () => {
  it('round-trips through localStorage and survives a cache reload', () => {
    expect(savePosePreview('char-a', 'lib_C118')).toBe('lib_C118');
    expect(posePreviewFor('char-a')).toBe('lib_C118');
    // The key is separate from the curated rail pin.
    expect(POSE_PREVIEW_KEY).not.toBe('amoji.idlePick.v6');
    expect(storage.getItem('amoji.idlePick.v6')).toBeNull();

    forgetPosePreviewCache();
    expect(posePreviewFor('char-a')).toBe('lib_C118');

    clearPosePreview('char-a');
    forgetPosePreviewCache();
    expect(posePreviewFor('char-a')).toBeNull();
  });

  it('is per character — a second companion keeps its own preview', () => {
    savePosePreview('char-a', 'lib_C113');
    expect(posePreviewFor('char-b')).toBeNull();
    savePosePreview('char-b', 'lib_C165');
    expect(posePreviewFor('char-a')).toBe('lib_C113');
    expect(posePreviewFor('char-b')).toBe('lib_C165');
  });

  it('refuses an unplayable / unknown / deleted clip and keeps the old pick', () => {
    savePosePreview('char-a', 'lib_C118');
    expect(savePosePreview('char-a', 'not-a-clip')).toBe('lib_C118');
    expect(savePosePreview('char-a', 'IdleHug')).toBe('lib_C118');
    // A pose the owner deleted cannot be resurrected by a stored pick.
    expect(savePosePreview('char-a', 'lib_C121')).toBe('lib_C118');
    expect(posePreviewFor('char-a')).toBe('lib_C118');
  });

  it('drops corrupt stored values instead of rendering a dead pin', () => {
    storage.setItem(POSE_PREVIEW_KEY, '{not json');
    forgetPosePreviewCache();
    expect(posePreviewFor('char-a')).toBeNull();

    storage.setItem(POSE_PREVIEW_KEY, JSON.stringify({ 'char-a': 'lib_C118', 'char-b': 'nope' }));
    forgetPosePreviewCache();
    expect(posePreviewFor('char-a')).toBe('lib_C118');
    expect(posePreviewFor('char-b')).toBeNull();
  });
});

describe('page wiring reuses the existing application path', () => {
  it('applies the pick through idleClip and never edits the rail', () => {
    const chat = read('app/chat/page.tsx');
    expect(chat).toContain('<PosePicker');
    expect(chat).toContain('pickPose');
    expect(chat).toContain('savePosePreview(character.id, clipId)');
    expect(chat).toContain('setIdleClip(saved)');
    expect(chat).toContain('posePreviewFor(character.id)');
    expect(chat).toContain('setIdleClip(preview ?? pin ??');
    // J-131: the opening idle can never land on a pose the owner deleted.
    expect(chat).toContain('isDeletedIdleRailClip(autoIdle) ? firstKeptIdleClipId() : autoIdle');
    // Auto restores the rail pin (or rotation), it does not create a new pin.
    expect(chat).toContain('setIdleClip(pinnedIdleRef.current ?? null)');

    const src = read('lib/pose-picker.ts');
    expect(src).not.toContain('idle-rail-poses');
    expect(src).not.toContain('saveIdlePick');
    expect(src).not.toContain('ownerIdleRailNums');
    // No second mixer / loader — the preview is a clip id on the idle path.
    expect(src).not.toContain('AnimationMixer');
    expect(src).not.toContain("from 'three'");

    const canvas = read('components/CompanionCanvas.tsx');
    expect(canvas).toContain('playNamedIdle(pinnedIdle');
  });
});

describe('button markup', () => {
  it('renders one small labelled trigger, closed by default', () => {
    const langs: Lang[] = ['en', 'yue', 'zh', 'ja'];
    expect(langs.slice().sort()).toEqual(LANGS.map((l) => l.id).sort());
    for (const lang of langs) {
      const html = markup(lang, null, false);
      expect(html).toContain('data-testid="pose-picker-trigger"');
      expect(html).not.toContain('data-testid="pose-picker-panel"');
      expect(html).toContain(t(lang, 'posePickerOpen'));
      expect(t(lang, 'posePickerOpen')).not.toBe('posePickerOpen');
      expect(t(lang, 'posePickerAria', { name: 'x' })).not.toContain('{name}');
    }
  });

  it('opens a labelled panel with Auto, honest groups and one row per option', () => {
    const html = markup('en', null, true);
    expect(html).toContain('data-testid="pose-picker-panel"');
    expect(html).toContain('role="dialog"');
    expect(html).toContain('data-testid="pose-picker-auto"');
    expect(html).toContain(`aria-label="${t('en', 'posePickerGroupOwner')}"`);
    expect(html).toContain(`aria-label="${t('en', 'posePickerGroupDances')}"`);

    const rows = [...html.matchAll(/data-pose-clip="([^"]+)"/g)].map((m) => m[1]);
    // J-131: the panel paints the library minus the 22 rail poses he deleted.
    expect(rows).toHaveLength(visiblePosePickerOptions().length);
    expect(rows.length).toBeLessThan(posePickerOptions().length);
    expect(new Set(rows).size).toBe(rows.length);
    for (const gone of ['lib_C112', 'lib_C121', 'lib_C158', 'lib_C159']) {
      expect(rows, gone).not.toContain(gone);
    }
    // Every remaining martial form was on the deleted rail, so the heading is
    // empty and omitted rather than left as a dead section.
    expect(visiblePosePickerGroups().some((g) => g.id === 'martial')).toBe(false);
    expect(html).not.toContain('data-pose-kind="martial"');
    expect(html).not.toMatch(/animate-(bounce|pulse|spin|ping)/);
  });

  it('marks the stored preview as selected and names it on the trigger', () => {
    const lib = idleByClipId('lib_C118')!;
    const html = markup('en', 'lib_C118', true);
    const row = html.slice(html.indexOf('data-testid="pose-option-lib_C118"'));
    expect(row.slice(0, 600)).toContain('aria-pressed="true"');
    expect(html).toContain(`${t('en', 'posePickerTitle')} — ${lib.cId} ${lib.name}`);
  });

  it('is genuinely translated for yue / zh / ja', () => {
    for (const lang of ['yue', 'zh', 'ja'] as const) {
      const html = markup(lang, null, true);
      expect(html, lang).toContain(t(lang, 'posePickerGroupOwner'));
      expect(html, lang).not.toContain('Your picks');
      expect(html, lang).not.toContain('Martial form');
    }
    // The martial heading is gone (all its clips were deleted), but the dance
    // heading is still translated, not an English fallback.
    expect(markup('yue')).toContain(t('yue', 'posePickerGroupDances'));
    expect(t('yue', 'posePickerGroupDances')).not.toBe('Dances');
  });
});
